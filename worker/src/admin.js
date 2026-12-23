const json = (body, status=200, extra={}) => Response.json(body,{status,headers:{"Cache-Control":"no-store",...extra}});
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");
const tokenHash = async t => hex(await crypto.subtle.digest("SHA-256",enc.encode(t)));
const randomToken = () => {
  const b=crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
};
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const fromB64url = value => {
  const padded=value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4);
  return Uint8Array.from(atob(padded),c=>c.charCodeAt(0));
};
async function accessCodeKey(env){
  if(!env.ACCESS_CODE_SECRET) throw new Error("SERVER_SECRET_NOT_CONFIGURED");
  const material=await crypto.subtle.digest("SHA-256",enc.encode(env.ACCESS_CODE_SECRET+"|cfinder-access-code-encryption-v1"));
  return crypto.subtle.importKey("raw",material,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function encryptAccessCode(code,env){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},await accessCodeKey(env),enc.encode(code));
  return `${b64url(iv)}.${b64url(ciphertext)}`;
}
async function decryptAccessCode(value,env){
  const [ivPart,cipherPart]=String(value||"").split(".");
  if(!ivPart||!cipherPart) throw new Error("CODE_NOT_REVEALABLE");
  const plaintext=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromB64url(ivPart)},await accessCodeKey(env),fromB64url(cipherPart));
  return new TextDecoder().decode(plaintext);
}
function cookie(request,name){
  for(const p of (request.headers.get("Cookie")||"").split(";")){
    const s=p.trim(); if(s.startsWith(name+"=")) return s.slice(name.length+1);
  } return null;
}
function cookieHeader(value,maxAge,request){
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `cfinder_admin=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
async function hmacDigest(secret, message) {
  const secretBytes = enc.encode(secret);
  if (secretBytes.length < 32) {
    throw new Error("ADMIN_PASSWORD_PEPPER_INVALID");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  return new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
}

async function verifyPassword(password, stored, loginId, env) {
  try {
    const parts = String(stored || "").split("$");
    if (
      parts.length !== 4 ||
      parts[0] !== "hmac-sha256" ||
      parts[1] !== "v1" ||
      !parts[2] ||
      !parts[3]
    ) {
      return false;
    }

    const salt = fromB64url(parts[2]);
    const expected = fromB64url(parts[3]);

    if (salt.length !== 16 || expected.length !== 32) {
      return false;
    }

    const prefix = enc.encode("cfinder-admin-password-v1\u0000");
    const account = enc.encode(loginId);
    const passwordBytes = enc.encode(password);
    const separator = new Uint8Array([0]);

    const message = new Uint8Array(
      prefix.length + account.length + separator.length +
      salt.length + separator.length + passwordBytes.length
    );

    let offset = 0;
    message.set(prefix, offset);
    offset += prefix.length;
    message.set(account, offset);
    offset += account.length;
    message.set(separator, offset);
    offset += separator.length;
    message.set(salt, offset);
    offset += salt.length;
    message.set(separator, offset);
    offset += separator.length;
    message.set(passwordBytes, offset);

    const actual = await hmacDigest(env.ADMIN_PASSWORD_PEPPER, message);

    let diff = expected.length ^ actual.length;
    for (let i = 0; i < 32; i += 1) {
      diff |= expected[i] ^ actual[i];
    }

    return diff === 0;
  } catch {
    return false;
  }
}

async function takeAdminLoginAttempt(request, env) {
  const pepper = env.ADMIN_PASSWORD_PEPPER;
  if (!pepper || enc.encode(pepper).length < 32) {
    return { configured: false, allowed: false, ipHash: null };
  }

  const ip = request.headers.get("CF-Connecting-IP") || "local-development";
  const ipMessage = enc.encode(`cfinder-admin-login-ip-v1\u0000${ip}`);
  const ipHash = hex(await hmacDigest(pepper, ipMessage));
  const nowMs = Date.now();
  const resetBefore = nowMs - 15 * 60 * 1000;

  // 오래된 IP 버킷만 정리합니다. 로그인 시도 기록 외의 데이터는 건드리지 않습니다.
  await env.DB.prepare(
    "DELETE FROM admin_login_rate_limits WHERE window_started_at < ?"
  ).bind(nowMs - 24 * 60 * 60 * 1000).run();

  const row = await env.DB.prepare(`
    INSERT INTO admin_login_rate_limits(ip_hash, window_started_at, attempt_count)
    VALUES(?, ?, 1)
    ON CONFLICT(ip_hash) DO UPDATE SET
      window_started_at = CASE
        WHEN admin_login_rate_limits.window_started_at <= ?
        THEN excluded.window_started_at
        ELSE admin_login_rate_limits.window_started_at
      END,
      attempt_count = CASE
        WHEN admin_login_rate_limits.window_started_at <= ?
        THEN 1
        ELSE admin_login_rate_limits.attempt_count + 1
      END
    RETURNING attempt_count
  `).bind(ipHash, nowMs, resetBefore, resetBefore).first();

  return {
    configured: true,
    allowed: Number(row?.attempt_count || 0) <= 10,
    ipHash
  };
}
async function admin(request,env){
  const token=cookie(request,"cfinder_admin"); if(!token) return null;
  const hash=await tokenHash(token);
  return await env.DB.prepare(`SELECT u.id,u.login_id,u.name,u.role,s.id AS session_id
    FROM user_sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=?1 AND s.revoked_at IS NULL AND s.expires_at>?2
      AND u.role='ADMIN' AND u.status='ACTIVE' LIMIT 1`)
    .bind(hash,new Date().toISOString()).first();
}
const fail=(e,status=400)=>json({ok:false,error:e},status);
const now=()=>new Date().toISOString();
const id=()=>crypto.randomUUID();
async function audit(env,user,action,type,entity,detail={}){
  await env.DB.prepare(`INSERT INTO audit_logs(id,actor_user_id,action,entity_type,entity_id,detail_json,created_at)
    VALUES(?,?,?,?,?,?,?)`).bind(id(),user.id,action,type,entity,JSON.stringify(detail),now()).run();
}
async function login(request,env){
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("INVALID_JSON");
  }

  const loginId = String(body.loginId || "").trim();
  const password = String(body.password || "");

  if (!loginId || Array.from(password).length < 10 || loginId.length > 100 || password.length > 200) {
    return fail("INVALID_INPUT", 400);
  }

  if (!env.ADMIN_PASSWORD_PEPPER || enc.encode(env.ADMIN_PASSWORD_PEPPER).length < 32) {
    return fail("ADMIN_AUTH_NOT_CONFIGURED", 503);
  }

  let rate;
  try {
    rate = await takeAdminLoginAttempt(request, env);
  } catch (error) {
    console.log("[ADMIN_LOGIN_RATE_LIMIT_ERROR]", {
      errorName: error instanceof Error ? error.name : "UNKNOWN"
    });
    return fail("ADMIN_AUTH_TEMPORARILY_UNAVAILABLE", 503);
  }

  if (!rate.configured) {
    return fail("ADMIN_AUTH_NOT_CONFIGURED", 503);
  }

  if (!rate.allowed) {
    return fail("TOO_MANY_LOGIN_ATTEMPTS", 429);
  }

  const user = await env.DB.prepare(
    "SELECT id,login_id,password_hash,name,role,status FROM users WHERE login_id=?"
  ).bind(loginId).first();

  // 사용자 존재 여부에 따른 응답 시간 차이를 줄이기 위해 더미 해시도 동일한 HMAC 연산을 수행합니다.
  const dummyHash = `hmac-sha256$v1$${b64url(new Uint8Array(16))}$${b64url(new Uint8Array(32))}`;
  const passwordOk = await verifyPassword(
    password,
    user?.password_hash || dummyHash,
    loginId,
    env
  );

  const roleOk = !!user && user.role === "ADMIN";
  const statusOk = !!user && user.status === "ACTIVE";
  const hashParts = String(user?.password_hash || dummyHash).split("$");

  console.log("[ADMIN_LOGIN_DIAG]", {
    userFound: !!user,
    roleOk,
    statusOk,
    passwordOk,
    hashScheme: hashParts[0],
    hashVersion: hashParts[1],
    saltLength: (hashParts[2] || "").length,
    digestLength: (hashParts[3] || "").length
  });

  if (!user || !roleOk || !statusOk || !passwordOk) {
    return fail("LOGIN_FAILED", 401);
  }

  const token = randomToken();
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

  await env.DB.prepare(
    "INSERT INTO user_sessions(id,user_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)"
  ).bind(id(), user.id, await tokenHash(token), expires, now()).run();

  await env.DB.prepare(
    "DELETE FROM admin_login_rate_limits WHERE ip_hash=?"
  ).bind(rate.ipHash).run();

  return json(
    { ok: true, user: { name: user.name, role: user.role } },
    200,
    { "Set-Cookie": cookieHeader(token, 8 * 60 * 60, request) }
  );
}
async function dashboard(env){
 const [summary,monthly,schoolTypes,topSchools]=await Promise.all([
  env.DB.prepare(`SELECT
   (SELECT COUNT(*) FROM schools WHERE status='ACTIVE') AS active_schools,
   (SELECT COUNT(DISTINCT school_id) FROM contracts) AS contracted_schools,
   (SELECT COALESCE(SUM(e.quantity_limit),0) FROM contract_entitlements e JOIN contracts c ON c.id=e.contract_id WHERE c.status='ACTIVE') AS contract_quantity,
   (SELECT COALESCE(SUM(e.used_quantity),0) FROM contract_entitlements e JOIN contracts c ON c.id=e.contract_id WHERE c.status='ACTIVE') AS used_quantity,
   (SELECT COUNT(*) FROM assessments) AS started_count,
   (SELECT COUNT(*) FROM assessments WHERE status='COMPLETED') AS completed_count,
   (SELECT COUNT(*) FROM assessments WHERE status='IN_PROGRESS') AS in_progress_count`).first(),
  env.DB.prepare(`SELECT substr(completed_at,1,7) AS month,COUNT(*) AS count FROM assessments WHERE status='COMPLETED' AND completed_at IS NOT NULL GROUP BY substr(completed_at,1,7) ORDER BY month DESC LIMIT 12`).all(),
  env.DB.prepare(`SELECT s.school_type,COUNT(*) AS count FROM assessments a JOIN student_enrollments se ON se.id=a.student_enrollment_id JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id WHERE a.status='COMPLETED' GROUP BY s.school_type`).all(),
  env.DB.prepare(`SELECT s.id,s.school_name,s.school_type,COUNT(a.id) AS completed_count FROM schools s LEFT JOIN classes cl ON cl.school_id=s.id LEFT JOIN student_enrollments se ON se.class_id=cl.id LEFT JOIN assessments a ON a.student_enrollment_id=se.id AND a.status='COMPLETED' GROUP BY s.id ORDER BY completed_count DESC LIMIT 10`).all()
 ]);
 return {summary,monthly:monthly.results,schoolTypes:schoolTypes.results,topSchools:topSchools.results};
}
async function neisSchools(request,env){
 const q=(new URL(request.url).searchParams.get("q")||"").trim();
 if(q.length<2||q.length>60)return fail("INVALID_SEARCH_TERM");
 if(!env.NEIS_API_KEY)return fail("NEIS_API_KEY_NOT_CONFIGURED",503);
 const endpoint=new URL("https://open.neis.go.kr/hub/schoolInfo");
 endpoint.searchParams.set("KEY",env.NEIS_API_KEY);
 endpoint.searchParams.set("Type","json");
 endpoint.searchParams.set("pIndex","1");
 endpoint.searchParams.set("pSize","30");
 endpoint.searchParams.set("SCHUL_NM",q);
 try{
  const response=await fetch(endpoint.toString(),{headers:{"Accept":"application/json"}});
  if(!response.ok)return fail("NEIS_SERVICE_UNAVAILABLE",502);
  const payload=await response.json();
  const rows=payload.schoolInfo?.find(x=>Array.isArray(x.row))?.row||[];
  return json({ok:true,items:rows.map(r=>({
   schoolName:r.SCHUL_NM,
   schoolType:String(r.SCHUL_KND_SC_NM||"").includes("중학교")?"MIDDLE":String(r.SCHUL_KND_SC_NM||"").includes("고등학교")?"HIGH":"OTHER",
   neisSchoolCode:r.SD_SCHUL_CODE,
   educationOfficeCode:r.ATPT_OFCDC_SC_CODE,
   educationOfficeName:r.ATPT_OFCDC_SC_NM,
   regionSidoCode:r.LCTN_SC_NM,
   regionSigunguCode:r.JU_ORG_NM,
   address:r.ORG_RDNMA
  }))});
 }catch{return fail("NEIS_LOOKUP_FAILED",502)}
}
async function schools(request,env,user){
 const path=new URL(request.url).pathname;
 const deleteMatch=path.match(/^\/api\/v1\/admin\/schools\/([^/]+)\/delete$/);
 if(deleteMatch&&request.method==="POST"){
  const schoolId=deleteMatch[1];
  const school=await env.DB.prepare("SELECT id,school_name,status FROM schools WHERE id=?").bind(schoolId).first();
  if(!school)return fail("SCHOOL_NOT_FOUND",404);
  if(school.status!=="INACTIVE")return fail("SCHOOL_MUST_BE_INACTIVE",409);
  const refs=await env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM contracts WHERE school_id=?1) AS contract_count,
    (SELECT COUNT(*) FROM classes WHERE school_id=?1) AS class_count,
    (SELECT COUNT(*) FROM school_memberships WHERE school_id=?1) AS membership_count`)
    .bind(schoolId).first();
  if(Number(refs.contract_count)>0||Number(refs.class_count)>0||Number(refs.membership_count)>0){
   return json({ok:false,error:"SCHOOL_HAS_LINKED_DATA",details:refs},409);
  }
  try{
    const deletable=`SELECT s.id FROM schools s WHERE s.id=? AND s.status='INACTIVE'
      AND NOT EXISTS(SELECT 1 FROM contracts WHERE school_id=s.id)
      AND NOT EXISTS(SELECT 1 FROM classes WHERE school_id=s.id)
      AND NOT EXISTS(SELECT 1 FROM school_memberships WHERE school_id=s.id)`;
    const results=await env.DB.batch([
     env.DB.prepare(`UPDATE audit_logs SET school_id=NULL WHERE school_id IN (${deletable})`).bind(schoolId),
     env.DB.prepare(`DELETE FROM schools WHERE id IN (${deletable})`).bind(schoolId)
    ]);
    if(!results[1]?.meta?.changes)return fail("SCHOOL_DELETE_BLOCKED",409);
   }catch{return fail("SCHOOL_DELETE_BLOCKED",409)}
  await audit(env,user,"SCHOOL_DELETE","SCHOOL",schoolId,{schoolName:school.school_name});
  return json({ok:true});
 }
 const statusMatch=path.match(/^\/api\/v1\/admin\/schools\/([^/]+)\/status$/);
 if(statusMatch&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const status=String(b.status||"");
  if(!["ACTIVE","INACTIVE"].includes(status))return fail("INVALID_STATUS");
  const result=await env.DB.prepare("UPDATE schools SET status=?,updated_at=? WHERE id=?")
   .bind(status,now(),statusMatch[1]).run();
  if(!result.meta?.changes)return fail("SCHOOL_NOT_FOUND",404);
  await audit(env,user,status==="ACTIVE"?"SCHOOL_REACTIVATE":"SCHOOL_DEACTIVATE","SCHOOL",statusMatch[1],{status});
  return json({ok:true,status});
 }
 const updateMatch=path.match(/^\/api\/v1\/admin\/schools\/([^/]+)\/update$/);
 if(updateMatch&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const schoolId=updateMatch[1];
  const current=await env.DB.prepare("SELECT * FROM schools WHERE id=?").bind(schoolId).first();
  if(!current)return fail("SCHOOL_NOT_FOUND",404);
  const name=String(b.schoolName??current.school_name).trim();
  const schoolType=String(b.schoolType??current.school_type);
  const neis=String(b.neisSchoolCode??current.neis_school_code).trim();
  const office=String(b.educationOfficeCode??current.education_office_code).trim();
  const sido=String(b.regionSidoCode??current.region_sido_code??"").trim();
  const sigungu=String(b.regionSigunguCode??current.region_sigungu_code??"").trim();
  if(!name||name.length>100||!neis||neis.length>50||!office||office.length>50||
     !["MIDDLE","HIGH","OTHER"].includes(schoolType))return fail("INVALID_INPUT");
  if(schoolType!==current.school_type){
   const usage=await env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM contracts WHERE school_id=?1) AS contract_count,
    (SELECT COUNT(*) FROM classes WHERE school_id=?1) AS class_count`)
    .bind(schoolId).first();
   if(Number(usage.contract_count)>0||Number(usage.class_count)>0)return fail("SCHOOL_TYPE_LOCKED_AFTER_DATA",409);
  }
  try{
   await env.DB.prepare(`UPDATE schools SET school_name=?,school_type=?,neis_school_code=?,education_office_code=?,
    region_sido_code=?,region_sigungu_code=?,updated_at=? WHERE id=?`)
    .bind(name,schoolType,neis,office,sido||null,sigungu||null,now(),schoolId).run();
  }catch{return fail("SCHOOL_DUPLICATE_OR_INVALID",409)}
  await audit(env,user,"SCHOOL_UPDATE","SCHOOL",schoolId,{schoolName:name,schoolType,neisSchoolCode:neis,educationOfficeCode:office});
  return json({ok:true});
 }
 if(request.method==="GET"){
  const q=new URL(request.url).searchParams.get("q")||"";
  const r=await env.DB.prepare(`SELECT s.*,
    (SELECT COUNT(*) FROM contracts c WHERE c.school_id=s.id) AS contract_count,
    (SELECT COUNT(*) FROM classes cl WHERE cl.school_id=s.id) AS class_count,
    (SELECT COUNT(*) FROM school_memberships sm WHERE sm.school_id=s.id) AS membership_count,
    (SELECT COUNT(*) FROM student_enrollments se JOIN classes cl ON cl.id=se.class_id WHERE cl.school_id=s.id) AS student_count,
    (SELECT COUNT(*) FROM assessments a JOIN student_enrollments se ON se.id=a.student_enrollment_id
      JOIN classes cl ON cl.id=se.class_id WHERE cl.school_id=s.id) AS assessment_count
   FROM schools s WHERE (?1='' OR s.school_name LIKE '%'||?1||'%' OR s.neis_school_code LIKE '%'||?1||'%')
   ORDER BY s.created_at DESC LIMIT 200`).bind(q).all();
  const items=(r.results||[]).map(s=>({...s,can_delete:
    s.status==="INACTIVE"&&Number(s.contract_count)===0&&Number(s.class_count)===0&&Number(s.membership_count)===0}));
  return json({ok:true,items});
 }
 if(request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const schoolName=String(b.schoolName||"").trim(),schoolType=b.schoolType;
  if(!schoolName||schoolName.length>100||!["MIDDLE","HIGH","OTHER"].includes(schoolType))return fail("INVALID_INPUT");
  const sid=id(),t=now();
  const neis=String(b.neisSchoolCode||"").trim()||`MANUAL-${sid.slice(0,8)}`;
  const office=String(b.educationOfficeCode||"").trim()||"MANUAL";
  try{await env.DB.prepare(`INSERT INTO schools(id,neis_school_code,education_office_code,school_name,school_type,region_sido_code,region_sigungu_code,status,created_at,updated_at)
   VALUES(?,?,?,?,?,?,?,'ACTIVE',?,?)`).bind(sid,neis,office,schoolName,schoolType,b.regionSidoCode||null,b.regionSigunguCode||null,t,t).run();}
  catch(e){return fail("SCHOOL_DUPLICATE_OR_INVALID",409)}
  await audit(env,user,"SCHOOL_CREATE","SCHOOL",sid,{schoolName});
  return json({ok:true,id:sid},201);
 }
 return fail("METHOD_NOT_ALLOWED",405);
}
async function contracts(request,env,user){
 const path=new URL(request.url).pathname;
 const policyMatch=path.match(/^\/api\/v1\/admin\/contracts\/([^/]+)\/registration-policy$/);
 if(policyMatch&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const entitlementId=String(b.entitlementId||"");
  const enabled=b.enabled===false?0:1;
  const minGrade=Number(b.minGrade??1),maxGrade=Number(b.maxGrade??3);
  const maxClass=Number(b.maxClassNumber??99),maxStudent=Number(b.maxStudentNumber??60);
  if(!entitlementId||![minGrade,maxGrade].every(Number.isInteger)||minGrade<1||maxGrade>3||minGrade>maxGrade||
     !Number.isInteger(maxClass)||maxClass<1||maxClass>999||!Number.isInteger(maxStudent)||maxStudent<1||maxStudent>999)return fail("INVALID_POLICY");
  const result=await env.DB.prepare(`INSERT INTO contract_self_registration_policies
   (entitlement_id,enabled,min_grade,max_grade,max_class_number,max_student_number,created_at,updated_at)
   SELECT e.id,?,?,?,?,?,?,? FROM contract_entitlements e
   WHERE e.id=? AND e.contract_id=? AND e.allocation_mode='SCHOOL_POOL'
   ON CONFLICT(entitlement_id) DO UPDATE SET enabled=excluded.enabled,min_grade=excluded.min_grade,
    max_grade=excluded.max_grade,max_class_number=excluded.max_class_number,
    max_student_number=excluded.max_student_number,updated_at=excluded.updated_at`)
   .bind(enabled,minGrade,maxGrade,maxClass,maxStudent,now(),now(),entitlementId,policyMatch[1]).run();
  if(!result.meta?.changes)return fail("ENTITLEMENT_NOT_FOUND_OR_NOT_SCHOOL_POOL",404);
  await audit(env,user,"SELF_REGISTRATION_POLICY_UPDATE","CONTRACT",policyMatch[1],{enabled,minGrade,maxGrade,maxClass,maxStudent});
  return json({ok:true});
 }
 const updateMatch=path.match(/^\/api\/v1\/admin\/contracts\/([^/]+)\/update$/);
 if(updateMatch&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const contractId=updateMatch[1],number=String(b.contractNumber||"").trim(),year=Number(b.applicationYear);
  const start=String(b.startsAt||""),end=String(b.endsAt||""),status=String(b.status||"ACTIVE");
  const entitlementId=String(b.entitlementId||""),quantity=Number(b.quantity);
  const startAt=start.length===10?`${start}T00:00:00.000Z`:start;
  const endAt=end.length===10?`${end}T23:59:59.999Z`:end;
  if(!number||!Number.isInteger(year)||year<2000||year>2200||!["ACTIVE","CLOSED","CANCELLED","DRAFT"].includes(status)||
     !start||!end||!(endAt>startAt)||!entitlementId||!Number.isInteger(quantity)||quantity<0)return fail("INVALID_INPUT");
  const current=await env.DB.prepare(`SELECT e.used_quantity,c.ends_at AS previous_ends_at,s.status AS school_status,
    (SELECT COUNT(*) FROM assessments a WHERE a.entitlement_id=e.id) AS assessment_count
    FROM contract_entitlements e JOIN contracts c ON c.id=e.contract_id
    JOIN schools s ON s.id=c.school_id
    WHERE e.id=? AND e.contract_id=?`).bind(entitlementId,contractId).first();
  if(!current)return fail("ENTITLEMENT_NOT_FOUND",404);
  if(quantity<current.used_quantity)return fail("QUANTITY_BELOW_USED",409);
  if(year!==Number(b.originalApplicationYear)&&current.assessment_count>0)return fail("YEAR_LOCKED_AFTER_ASSESSMENTS",409);
  if(status==="ACTIVE"&&current.school_status!=="ACTIVE")return fail("SCHOOL_INACTIVE",409);
  const syncActiveCodeExpiry=b.syncActiveCodeExpiry===true;
  try{
   const statements=[
    env.DB.prepare(`UPDATE contracts SET contract_number=?,application_year=?,starts_at=?,ends_at=?,status=? WHERE id=?`)
      .bind(number,year,startAt,endAt,status,contractId),
    env.DB.prepare(`UPDATE contract_entitlements SET quantity_limit=?,starts_at=?,ends_at=? WHERE id=?`)
      .bind(quantity,startAt,endAt,entitlementId)
   ];
   if(syncActiveCodeExpiry){
    statements.push(env.DB.prepare(`UPDATE contract_access_codes SET valid_until=?
      WHERE contract_id=? AND status='ACTIVE' AND valid_until=? AND valid_from<?`)
      .bind(endAt,contractId,current.previous_ends_at,endAt));
   }
   await env.DB.batch(statements);
  }catch{return fail("CONTRACT_UPDATE_FAILED",409)}
  await audit(env,user,"CONTRACT_UPDATE","CONTRACT",contractId,{number,year,status,quantity,startAt,endAt,syncActiveCodeExpiry});
  return json({ok:true});

 }
 const quantityMatch=path.match(/^\/api\/v1\/admin\/contracts\/([^/]+)\/quantity$/);
 if(quantityMatch&&request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const quantity=Number(b.quantity),entitlementId=String(b.entitlementId||"");
  if(!Number.isInteger(quantity)||quantity<0||!entitlementId)return fail("INVALID_INPUT");
  const result=await env.DB.prepare("UPDATE contract_entitlements SET quantity_limit=? WHERE id=? AND contract_id=? AND used_quantity<=?")
   .bind(quantity,entitlementId,quantityMatch[1],quantity).run();
  if(!result.meta?.changes)return fail("QUANTITY_BELOW_USED_OR_NOT_FOUND",409);
  await audit(env,user,"CONTRACT_QUANTITY_UPDATE","CONTRACT",quantityMatch[1],{quantity});
  return json({ok:true});
 }
 if(request.method==="GET"){
  const r=await env.DB.prepare(`SELECT c.*,s.school_name,s.status AS school_status,s.school_type AS actual_school_type,
   e.id AS entitlement_id,e.assessment_form_id,e.line_number,e.quantity_limit,e.used_quantity,e.allocation_mode,
   f.school_type,e.quantity_limit-e.used_quantity AS remaining,
   p.enabled AS auto_registration_enabled,p.min_grade,p.max_grade,p.max_class_number,p.max_student_number
   FROM contracts c JOIN schools s ON s.id=c.school_id
   LEFT JOIN contract_entitlements e ON e.contract_id=c.id
   LEFT JOIN assessment_forms f ON f.id=e.assessment_form_id
   LEFT JOIN contract_self_registration_policies p ON p.entitlement_id=e.id
   ORDER BY c.contract_date DESC LIMIT 300`).all();
  return json({ok:true,items:r.results});
 }
 if(request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const school=String(b.schoolId||""),number=String(b.contractNumber||"").trim(),requestedForm=String(b.assessmentFormId||"");
  const quantity=Number(b.quantity),year=Number(b.applicationYear),start=String(b.startsAt||""),end=String(b.endsAt||"");
  const mode=b.allocationMode||"SCHOOL_POOL";
  const startAt=start.length===10?`${start}T00:00:00.000Z`:start;
  const endAt=end.length===10?`${end}T23:59:59.999Z`:end;
  if(!school||!number||!Number.isInteger(quantity)||quantity<0||!Number.isInteger(year)||!start||!end||!(endAt>startAt)||mode!=="SCHOOL_POOL")return fail("INVALID_INPUT");
  const autoEnabled=b.autoRegistrationEnabled===false?0:1;
  const minGrade=Number(b.minGrade??1),maxGrade=Number(b.maxGrade??3);
  const maxClass=Number(b.maxClassNumber??99),maxStudent=Number(b.maxStudentNumber??60);
  if(!Number.isInteger(minGrade)||!Number.isInteger(maxGrade)||minGrade<1||maxGrade>3||minGrade>maxGrade||
     !Number.isInteger(maxClass)||maxClass<1||maxClass>999||!Number.isInteger(maxStudent)||maxStudent<1||maxStudent>999)return fail("INVALID_POLICY");
  const schoolRow=await env.DB.prepare("SELECT status,school_type FROM schools WHERE id=?").bind(school).first();
   if(!schoolRow)return fail("SCHOOL_NOT_FOUND",404);
   if(schoolRow.status!=="ACTIVE")return fail("SCHOOL_INACTIVE",409);
   if(!["MIDDLE","HIGH"].includes(schoolRow.school_type))return fail("SCHOOL_TYPE_NOT_SUPPORTED",409);
   const {results:availableForms}=await env.DB.prepare(`SELECT f.id FROM assessment_forms f
     WHERE f.school_type=? AND
       (SELECT COUNT(*) FROM assessment_versions v WHERE v.form_id=f.id AND v.status='PUBLISHED')=1
     ORDER BY f.id`).bind(schoolRow.school_type).all();
   if(!availableForms.length)return fail("ASSESSMENT_FORM_NOT_AVAILABLE",409);
   if(requestedForm&&!availableForms.some(f=>f.id===requestedForm))
     return fail("ASSESSMENT_FORM_MISMATCH_OR_UNAVAILABLE",409);
   if(!requestedForm&&availableForms.length!==1)return fail("ASSESSMENT_FORM_SELECTION_REQUIRED",409);
   const form=requestedForm||availableForms[0].id;
   const t=now(),cid=id(),eid=id();
  try{
   await env.DB.batch([
    env.DB.prepare(`INSERT INTO contracts(id,school_id,contract_number,application_year,contract_date,starts_at,ends_at,status)
       SELECT ?,s.id,?,?,?,?,?,'ACTIVE' FROM schools s JOIN assessment_forms f ON f.id=? AND f.school_type=s.school_type
       WHERE s.id=? AND s.status='ACTIVE' AND
       (SELECT COUNT(*) FROM assessment_versions v WHERE v.form_id=f.id AND v.status='PUBLISHED')=1`)
       .bind(cid,number,year,t.slice(0,10),startAt,endAt,form,school),
    env.DB.prepare(`INSERT INTO contract_entitlements(id,contract_id,assessment_form_id,line_number,quantity_limit,used_quantity,allocation_mode,starts_at,ends_at) VALUES(?,?,?,1,?,0,?,?,?)`).bind(eid,cid,form,quantity,mode,startAt,endAt),
    env.DB.prepare(`INSERT INTO contract_self_registration_policies
     (entitlement_id,enabled,min_grade,max_grade,max_class_number,max_student_number,created_at,updated_at)
     VALUES(?,?,?,?,?,?,?,?)`).bind(eid,autoEnabled,minGrade,maxGrade,maxClass,maxStudent,t,t)
   ]);
  }catch(e){return fail("CONTRACT_CREATE_FAILED",409)}
  await audit(env,user,"CONTRACT_CREATE","CONTRACT",cid,{quantity,mode,autoEnabled,minGrade,maxGrade,maxClass,maxStudent});
  return json({ok:true,id:cid,entitlementId:eid},201);
 }
 return fail("METHOD_NOT_ALLOWED",405);
}
async function assessments(request,env,url){
 const p=url.searchParams,school=p.get("schoolId")||"",status=p.get("status")||"",from=p.get("from")||"",to=p.get("to")||"";
 const r=await env.DB.prepare(`SELECT a.id,a.status,a.started_at,a.completed_at,a.version_id,
  s.school_name,s.school_type,cl.academic_year,cl.grade,cl.class_number,se.student_number,st.student_name,
  ar.final_riasec_code
  FROM assessments a JOIN student_enrollments se ON se.id=a.student_enrollment_id
  JOIN students st ON st.id=se.student_id JOIN classes cl ON cl.id=se.class_id
  JOIN schools s ON s.id=cl.school_id LEFT JOIN assessment_results ar ON ar.assessment_id=a.id
  WHERE (?1='' OR s.id=?1) AND (?2='' OR a.status=?2)
   AND (?3='' OR substr(a.started_at,1,10)>=?3) AND (?4='' OR substr(a.started_at,1,10)<=?4)
  ORDER BY a.started_at DESC LIMIT 500`).bind(school,status,from,to).all();
 return json({ok:true,items:r.results});
}
async function analytics(env,url){
 const p=url.searchParams,from=p.get("from")||"",to=p.get("to")||"";
 const where=`a.status='COMPLETED' AND (?1='' OR substr(a.completed_at,1,10)>=?1) AND (?2='' OR substr(a.completed_at,1,10)<=?2)`;
 const [riasec,factors,regions,grades]=await Promise.all([
  env.DB.prepare(`SELECT ar.final_riasec_code,COUNT(*) AS count FROM assessment_results ar JOIN assessments a ON a.id=ar.assessment_id WHERE ${where} GROUP BY ar.final_riasec_code ORDER BY count DESC`).bind(from,to).all(),
  env.DB.prepare(`SELECT json_extract(j.value,'$.domain') AS domain,
   json_extract(j.value,'$.subFactor') AS sub_factor,
   ROUND(AVG(CAST(json_extract(j.value,'$.avg') AS REAL)),2) AS average_score,
   COUNT(*) AS sample_count
   FROM assessment_results ar JOIN assessments a ON a.id=ar.assessment_id,
   json_each(ar.factor_scores_json) j
   WHERE ${where}
   GROUP BY domain,sub_factor ORDER BY domain,sub_factor`).bind(from,to).all(),
  env.DB.prepare(`SELECT s.region_sido_code,s.region_sigungu_code,COUNT(*) AS completed_count
   FROM assessment_results ar JOIN assessments a ON a.id=ar.assessment_id
   JOIN student_enrollments se ON se.id=a.student_enrollment_id
   JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id
   WHERE ${where} GROUP BY s.region_sido_code,s.region_sigungu_code
   ORDER BY completed_count DESC LIMIT 200`).bind(from,to).all(),
  env.DB.prepare(`SELECT s.school_type,cl.grade,COUNT(*) AS completed_count FROM assessments a JOIN student_enrollments se ON se.id=a.student_enrollment_id JOIN classes cl ON cl.id=se.class_id JOIN schools s ON s.id=cl.school_id WHERE ${where} GROUP BY s.school_type,cl.grade ORDER BY s.school_type,cl.grade`).bind(from,to).all()
 ]);
 return json({ok:true,riasec:riasec.results,factors:factors.results,regions:regions.results,grades:grades.results});
}
async function accessCodes(request,env,user){
 if(request.method==="GET"){
  const r=await env.DB.prepare(`SELECT ac.id,ac.contract_id,ac.code_hint,ac.valid_from,ac.valid_until,ac.status,ac.revoked_at,c.contract_number,s.school_name
   FROM contract_access_codes ac JOIN contracts c ON c.id=ac.contract_id JOIN schools s ON s.id=c.school_id ORDER BY ac.valid_from DESC LIMIT 300`).all();
  return json({ok:true,items:r.results});
 }
 if(request.method==="POST"){
  let b;try{b=await request.json()}catch{return fail("INVALID_JSON")}
  const contractId=String(b.contractId||""),fromRaw=String(b.validFrom||""),untilRaw=String(b.validUntil||"");
  const validFrom=fromRaw.length===10?`${fromRaw}T00:00:00.000Z`:fromRaw;
  const validUntil=untilRaw.length===10?`${untilRaw}T23:59:59.999Z`:untilRaw;
  if(!contractId||!validFrom||!validUntil||!(validUntil>validFrom))return fail("INVALID_INPUT");
  const eligible=await env.DB.prepare(`SELECT c.status AS contract_status,s.status AS school_status,
     EXISTS(SELECT 1 FROM contract_entitlements e JOIN assessment_forms f
       ON f.id=e.assessment_form_id AND f.school_type=s.school_type
       WHERE e.contract_id=c.id AND
       (SELECT COUNT(*) FROM assessment_versions v WHERE v.form_id=f.id AND v.status='PUBLISHED')=1) AS has_matching_form
     FROM contracts c JOIN schools s ON s.id=c.school_id WHERE c.id=?`).bind(contractId).first();
  if(!eligible)return fail("CONTRACT_NOT_FOUND",404);
  if(eligible.contract_status!=="ACTIVE")return fail("CONTRACT_NOT_ACTIVE",409);
  if(eligible.school_status!=="ACTIVE")return fail("SCHOOL_INACTIVE",409);
   if(!eligible.has_matching_form)return fail("ASSESSMENT_FORM_MISMATCH_OR_UNAVAILABLE",409);
   const secret=env.ACCESS_CODE_SECRET;if(!secret)return fail("SERVER_SECRET_NOT_CONFIGURED",500);
  const code="CF-"+Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,"0")).join("").toUpperCase();
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=await crypto.subtle.sign("HMAC",key,enc.encode(code));
  const codeHash=hex(digest),codeId=id();
  const encryptedCode=await encryptAccessCode(code,env);
  await env.DB.prepare(`INSERT INTO contract_access_codes(id,contract_id,code_hash,code_hint,valid_from,valid_until,status,encrypted_code)
   VALUES(?,?,?,?,?,?,'ACTIVE',?)`).bind(codeId,contractId,codeHash,code.slice(-4),validFrom,validUntil,encryptedCode).run();
  await audit(env,user,"ACCESS_CODE_CREATE","ACCESS_CODE",codeId,{contractId});
  return json({ok:true,id:codeId,code},201);
 }
 return fail("METHOD_NOT_ALLOWED",405);
}
export async function handleAdminRequest(request,env,url){
 const path=url.pathname;
 if(path==="/api/v1/admin/login"&&request.method==="POST")return login(request,env);
 if(path==="/api/v1/admin/logout"&&request.method==="POST"){
  const token=cookie(request,"cfinder_admin");if(token)await env.DB.prepare("UPDATE user_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL").bind(now(),await tokenHash(token)).run();
  return json({ok:true},200,{"Set-Cookie":cookieHeader("",0,request)});
 }
 const user=await admin(request,env);if(!user)return fail("ADMIN_AUTH_REQUIRED",401);
 if(path==="/api/v1/admin/me")return json({ok:true,user:{id:user.id,loginId:user.login_id,name:user.name,role:user.role}});
 if(path==="/api/v1/admin/dashboard")return json({ok:true,...await dashboard(env)});
 if(path==="/api/v1/admin/neis-schools"&&request.method==="GET")return neisSchools(request,env);
 if(path==="/api/v1/admin/forms"&&request.method==="GET"){
  const r=await env.DB.prepare(`SELECT f.id,f.code,f.name,f.school_type FROM assessment_forms f
     WHERE (SELECT COUNT(*) FROM assessment_versions v WHERE v.form_id=f.id AND v.status='PUBLISHED')=1
     ORDER BY f.school_type,f.id`).all();
  return json({ok:true,items:r.results});
 }
 if(path==="/api/v1/admin/schools"||path.startsWith("/api/v1/admin/schools/"))return schools(request,env,user);
 if(path==="/api/v1/admin/contracts"||path.startsWith("/api/v1/admin/contracts/"))return contracts(request,env,user);
 if(path==="/api/v1/admin/assessments")return assessments(request,env,url);
 if(path==="/api/v1/admin/analytics")return analytics(env,url);
 if(path==="/api/v1/admin/access-codes")return accessCodes(request,env,user);
 const revealMatch=path.match(/^\/api\/v1\/admin\/access-codes\/([^/]+)\/reveal$/);
 if(revealMatch&&request.method==="POST"){
  const row=await env.DB.prepare("SELECT encrypted_code,status FROM contract_access_codes WHERE id=?").bind(revealMatch[1]).first();
  if(!row)return fail("ACCESS_CODE_NOT_FOUND",404);
  if(!row.encrypted_code)return fail("LEGACY_CODE_CANNOT_BE_REVEALED",409);
  try{
   const code=await decryptAccessCode(row.encrypted_code,env);
   await audit(env,user,"ACCESS_CODE_REVEAL","ACCESS_CODE",revealMatch[1],{status:row.status});
   return json({ok:true,code,status:row.status});
  }catch{return fail("ACCESS_CODE_DECRYPT_FAILED",500)}
 }
 const revokeMatch=path.match(/^\/api\/v1\/admin\/access-codes\/([^/]+)\/revoke$/);
 if(revokeMatch&&request.method==="POST"){
  const codeId=revokeMatch[1],t=now();
  const result=await env.DB.prepare("UPDATE contract_access_codes SET status='REVOKED',revoked_at=? WHERE id=? AND status='ACTIVE'").bind(t,codeId).run();
  if(!result.meta?.changes)return fail("ACCESS_CODE_NOT_ACTIVE",404);
  await audit(env,user,"ACCESS_CODE_REVOKE","ACCESS_CODE",codeId,{});
  return json({ok:true});
 }
 return fail("NOT_FOUND",404);
}

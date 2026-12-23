// Node 22.13+; isolated SQLite memory DB, no Wrangler or remote access.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../worker/src/index.js';
const db=new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
const migrations=new URL('../worker/migrations/',import.meta.url);
for(const f of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()) db.exec(readFileSync(new URL(f,migrations),'utf8'));
// Minimal D1 adapter: positional/numbered binds and transactional batch.
function prepare(sql){return {bind(...args){return statement(sql,args)},...statement(sql,[])}}
function statement(sql,args){
 const indexed=/\?\d+/.test(sql);let params=args;
 if(indexed){params=[];sql=sql.replace(/\?(\d+)/g,(_,n)=>{params.push(args[Number(n)-1]);return '?'})}
 const exec=()=>{const q=db.prepare(sql);if(q.columns().length)return {results:q.all(...params),meta:{changes:0}};return {results:[],meta:{changes:Number(q.run(...params).changes)}}};
 return {all:async()=>exec(),first:async()=>exec().results[0]??null,run:async()=>exec(),exec};
}
const env={LOCAL_MVP:'true',ACCESS_CODE_SECRET:'test-only-in-memory-key',DB:{prepare,async batch(stmts){db.exec('BEGIN');try{const r=stmts.map(s=>s.exec());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}};
const token='test-admin-session';const digest=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('hex');
const now=new Date().toISOString(),future=new Date(Date.now()+3600000).toISOString();
db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?,?)').run('admin','admin','unused','Admin','ADMIN','ACTIVE',now);
db.prepare('INSERT INTO user_sessions VALUES(?,?,?,?,?,?)').run('session','admin',digest,future,null,now);
const adminCookie='cfinder_admin='+token;
async function call(path,body,expected=200,cookie=adminCookie){
 const response=await worker.fetch(new Request('https://test.invalid/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);
 const data=await response.json();assert.equal(response.status,expected,`${path}: ${JSON.stringify(data)}`);return {data,response};
}
const start=new Date(Date.now()-86400000).toISOString(),end=new Date(Date.now()+86400000*30).toISOString();
const school=async(name,schoolType)=>(await call('admin/schools',{schoolName:name,schoolType},201)).data.id;
const high=await school('Synthetic high','HIGH'),middle=await school('Synthetic middle','MIDDLE'),other=await school('Synthetic other','OTHER'),empty=await school('Synthetic empty','HIGH');
const input=(schoolId,contractNumber,assessmentFormId)=>({schoolId,contractNumber,assessmentFormId,applicationYear:2026,quantity:100,startsAt:start,endsAt:end});
const forms=(await call('admin/forms')).data.items;assert.equal(forms.length,2);
const highForm=forms.find(f=>f.school_type==='HIGH').id,middleForm=forms.find(f=>f.school_type==='MIDDLE').id;
assert.equal((await call('admin/contracts',input(high,'wrong',middleForm),409)).data.error,'ASSESSMENT_FORM_MISMATCH_OR_UNAVAILABLE');
assert.equal(db.prepare('SELECT COUNT(*) n FROM contracts').get().n,0);
assert.equal((await call('admin/contracts',input(other,'unsupported'),409)).data.error,'SCHOOL_TYPE_NOT_SUPPORTED');
const hc=(await call('admin/contracts',input(high,'high'),201)).data;
const mc=(await call('admin/contracts',input(middle,'middle',middleForm),201)).data;
assert.equal(db.prepare('SELECT assessment_form_id FROM contract_entitlements WHERE id=?').get(hc.entitlementId).assessment_form_id,highForm);
assert.equal(db.prepare('SELECT assessment_form_id FROM contract_entitlements WHERE id=?').get(mc.entitlementId).assessment_form_id,middleForm);
console.log('PASS: auto high, explicit middle, mismatch/OTHER rejected without insert');
// Simulate the legacy bad record using original schema (never update a form key).
db.prepare("INSERT INTO contracts VALUES(?,?,?,?,?,?,?,'ACTIVE')").run('legacy',high,'legacy',2026,now.slice(0,10),start,end);
db.prepare("INSERT INTO contract_entitlements VALUES(?,?,?,1,100,0,'SCHOOL_POOL',?,?)").run('legacy-ent','legacy',middleForm,start,end);
assert.equal((await call('admin/access-codes',{contractId:'legacy',validFrom:start,validUntil:end},409)).data.error,'ASSESSMENT_FORM_MISMATCH_OR_UNAVAILABLE');
const contractList=(await call('admin/contracts')).data.items;assert.equal(contractList.find(c=>c.id==='legacy').actual_school_type,'HIGH');assert.equal(contractList.find(c=>c.id==='legacy').school_type,'MIDDLE');
// Same situation as the affected school: a contract exists, but no classes or students yet.
await call(`admin/schools/${high}/status`,{status:'INACTIVE'});
const blocked=await call(`admin/schools/${high}/delete`,{},409);
assert.equal(blocked.data.error,'SCHOOL_HAS_LINKED_DATA');assert.equal(blocked.data.details.class_count,0);
await call(`admin/schools/${high}/status`,{status:'ACTIVE'});
const code=(await call('admin/access-codes',{contractId:hc.id,validFrom:start,validUntil:end},201)).data;
const enter=async(n,expected=200)=>call('student/enter',{accessCode:code.code,studentName:'Synthetic Student',grade:1,classNumber:1,studentNumber:n},expected,'');
const student=await enter(1);const studentCookie=student.response.headers.get('set-cookie').split(';')[0];
assert.equal(db.prepare('SELECT academic_year FROM classes WHERE school_id=?').get(high).academic_year,2026);
console.log('PASS: legacy mismatch issuance blocked, valid code and automatic class registration');
assert.equal((await call(`admin/schools/${empty}/delete`,{},409)).data.error,'SCHOOL_MUST_BE_INACTIVE');
await call(`admin/schools/${empty}/status`,{status:'INACTIVE'});
// Test retaining audit record while unlinking its nullable school FK.
db.prepare('INSERT INTO audit_logs(id,school_id,action,entity_type,created_at) VALUES(?,?,?,?,?)').run('old-audit',empty,'TEST','SCHOOL',now);
await call(`admin/schools/${empty}/delete`,{});assert.equal(db.prepare('SELECT COUNT(*) n FROM schools WHERE id=?').get(empty).n,0);assert.equal(db.prepare('SELECT school_id FROM audit_logs WHERE id=?').get('old-audit').school_id,null);
await call(`admin/schools/${high}/status`,{status:'INACTIVE'});
assert.equal((await enter(2,403)).data.error,'ENTRY_NOT_ALLOWED');
assert.equal((await call(`admin/schools/${high}/delete`,{},409)).data.error,'SCHOOL_HAS_LINKED_DATA');
assert.equal((await call('student/session',undefined,200,studentCookie)).data.status,'IN_PROGRESS');
const assessmentId=student.data.assessmentId;
const answers=db.prepare('SELECT question_number,min_value FROM assessment_questions WHERE version_id=? ORDER BY question_number').all('h-v1').map(q=>q.min_value);answers[0]=1;answers[3]=1;answers[4]=2;answers[5]=3;
const submit=await call('assessment/submit',{assessmentId,answers,expectedRevision:0},200,studentCookie);
assert.equal(submit.data.ok,true);assert.equal(db.prepare('SELECT used_quantity FROM contract_entitlements WHERE id=?').get(hc.entitlementId).used_quantity,1);
await call(`admin/schools/${high}/status`,{status:'ACTIVE'});await enter(2);
await call(`admin/access-codes/${code.id}/revoke`,{});assert.equal((await enter(3,403)).data.error,'ENTRY_NOT_ALLOWED');
console.log('PASS: active delete blocked; inactive unlinked delete; linked delete blocked; deactivation blocks entry but existing session submits; reactivation and revocation');
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
console.log('PASS: foreign key integrity');

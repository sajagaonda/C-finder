import { trySelfRegister } from "./self-registration.js";
// LOCAL MVP only. Shared school code is NOT proof of student identity.
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
const fail = (error, status) => Response.json({ ok: false, error }, { status });

async function codeHash(code, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(code)));
}
async function tokenHash(token) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

// Contract application_year is the class year for the current MVP.
const candidate = `
SELECT se.id AS enrollment_id, se.student_id, st.student_name,
       e.id AS entitlement_id, ac.id AS access_code_id,
       v.id AS version_id, ca.id AS allocation_id, e.allocation_mode,
       e.quantity_limit-e.used_quantity AS remaining,
       ca.allocated_quantity-ca.used_quantity AS class_remaining,
       s.school_name, s.school_type, s.region_sido_code,
       cl.academic_year, cl.grade, cl.class_number, se.student_number,
       v.question_count, a.id AS existing_id, a.status AS existing_status,
       a.version_id AS existing_version, a.access_code_id AS existing_code,
       a.class_allocation_id AS existing_allocation
FROM contract_access_codes ac
JOIN contracts c ON c.id=ac.contract_id
JOIN schools s ON s.id=c.school_id
JOIN classes cl ON cl.school_id=s.id AND cl.academic_year=c.application_year
JOIN student_enrollments se ON se.class_id=cl.id
JOIN students st ON st.id=se.student_id
JOIN contract_entitlements e ON e.contract_id=c.id
JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
LEFT JOIN contract_class_allocations ca ON ca.entitlement_id=e.id AND ca.class_id=cl.id AND e.allocation_mode='CLASS_ALLOCATED'
LEFT JOIN assessments a ON a.student_enrollment_id=se.id AND a.entitlement_id=e.id AND a.attempt_number=1
WHERE ac.code_hash=?1 AND cl.grade=?2 AND cl.class_number=?3 AND se.student_number=?4
  AND ac.status='ACTIVE' AND ac.revoked_at IS NULL AND ac.valid_from<=?5 AND ?5<ac.valid_until
  AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
  AND e.starts_at<=?5 AND ?5<e.ends_at
  AND s.status='ACTIVE' AND cl.status='ACTIVE'
  AND se.enrolled_at<=?5 AND se.withdrawn_at IS NULL
  AND (se.self_registered=0 OR EXISTS (
    SELECT 1 FROM contract_self_registration_policies p
    WHERE p.entitlement_id=e.id
      AND cl.grade BETWEEN p.min_grade AND p.max_grade
      AND cl.class_number<=p.max_class_number
      AND se.student_number<=p.max_student_number
  ) OR EXISTS (
    SELECT 1 FROM contract_self_registration_rules r
    WHERE r.entitlement_id=e.id AND r.class_id=cl.id
      AND se.student_number<=r.max_student_number
  ))
`;
const eligible = `remaining>0
  AND (allocation_mode='SCHOOL_POOL' OR (allocation_mode='CLASS_ALLOCATED' AND class_remaining>0))
  AND (existing_id IS NULL OR
    (existing_status='IN_PROGRESS' AND existing_version=version_id
      AND existing_code=access_code_id AND existing_allocation IS allocation_id))`;

export async function enterStudent(request, env) {
  if (env.LOCAL_MVP !== "true" || !env.ACCESS_CODE_SECRET) return fail("LOCAL_MVP_DISABLED", 503);
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json"))
    return fail("INVALID_CONTENT_TYPE", 415);
  let input;
  try {
    const raw = await request.text();
    if (raw.length > 2048) return fail("INVALID_INPUT", 400);
    input = JSON.parse(raw);
  } catch { return fail("INVALID_INPUT", 400); }
  if (!input || typeof input !== "object") return fail("INVALID_INPUT", 400);
  const accessCode = typeof input.accessCode === "string" ? input.accessCode.trim() : "";
  const studentName = typeof input.studentName === "string" ? input.studentName.normalize("NFC").trim() : "";
  const { grade, classNumber, studentNumber } = input;
  if (!accessCode || accessCode.length > 128 ||
      !studentName || [...studentName].length > 50 || /[\u0000-\u001F\u007F]/u.test(studentName) ||
      !Number.isInteger(grade) || grade < 1 || grade > 3 ||
      !Number.isInteger(classNumber) || classNumber < 1 || classNumber > 999 ||
      !Number.isInteger(studentNumber) || studentNumber < 1 || studentNumber > 999)
    return fail("INVALID_INPUT", 400);

  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const hash = await codeHash(accessCode, env.ACCESS_CODE_SECRET);
  const args = [hash, grade, classNumber, studentNumber, nowIso];
  let { results: rows } = await env.DB.prepare(candidate + " LIMIT 2").bind(...args).all();
  if (rows.length === 0) {
    await trySelfRegister(env.DB, args);
    ({ results: rows } = await env.DB.prepare(candidate + " LIMIT 2").bind(...args).all());
  }
  if (rows.length === 0) return fail("ENTRY_NOT_ALLOWED", 403);
  if (rows.length !== 1) return fail("AMBIGUOUS_CONFIGURATION", 409);
  const row = rows[0];
  const storedStudentName = typeof row.student_name === "string" ? row.student_name.normalize("NFC").trim() : "";
  if (storedStudentName && storedStudentName !== studentName &&
      row.existing_status !== "IN_PROGRESS") return fail("STUDENT_NAME_MISMATCH", 409);
  if (row.existing_status === "COMPLETED") return fail("ALREADY_COMPLETED", 409);
  if (row.existing_id && (row.existing_status !== "IN_PROGRESS" ||
      row.existing_code !== row.access_code_id || row.existing_version !== row.version_id ||
      row.existing_allocation !== row.allocation_id))
    return fail("RESTART_REQUIRES_ADMIN", 409);
  if (row.remaining <= 0 || (row.allocation_mode === "CLASS_ALLOCATED" &&
      (row.class_remaining == null || row.class_remaining <= 0)))
    return fail("QUOTA_EXHAUSTED", 409);

  const assessmentId = crypto.randomUUID();
  const sessionId = crypto.randomUUID();
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenDigest = await tokenHash(token);
  // Recheck the full eligibility query inside the atomic batch. No quota is consumed here.
  const scope = `WITH candidates AS (${candidate}), selected AS
    (SELECT * FROM candidates WHERE (SELECT count(*) FROM candidates)=1 AND ${eligible}) `;
  const insertAssessment = scope + `
    INSERT INTO assessments(id,student_enrollment_id,entitlement_id,access_code_id,version_id,
        class_allocation_id,attempt_number,status,started_at)
    SELECT ?6,enrollment_id,entitlement_id,access_code_id,version_id,allocation_id,1,'IN_PROGRESS',?5
    FROM selected WHERE existing_id IS NULL
    ON CONFLICT(student_enrollment_id,entitlement_id,attempt_number) DO NOTHING`;
  const insertSession = scope + `
    INSERT INTO assessment_sessions(id,assessment_id,token_hash,expires_at,created_at)
    SELECT ?6,existing_id,?7,?8,?5 FROM selected WHERE existing_id IS NOT NULL`;
  const revoke = `UPDATE assessment_sessions SET revoked_at=?2
    WHERE assessment_id=(SELECT assessment_id FROM assessment_sessions WHERE id=?1)
      AND id<>?1 AND revoked_at IS NULL`;
  const details = `SELECT a.id AS assessment_id,s.school_name,st.student_name,s.school_type,s.region_sido_code,
      cl.academic_year,cl.grade,cl.class_number,se.student_number,a.version_id,v.question_count
    FROM assessment_sessions ss JOIN assessments a ON a.id=ss.assessment_id
    JOIN student_enrollments se ON se.id=a.student_enrollment_id JOIN students st ON st.id=se.student_id
    JOIN classes cl ON cl.id=se.class_id
    JOIN schools s ON s.id=cl.school_id JOIN assessment_versions v ON v.id=a.version_id
    WHERE ss.id=?1`;
  const statements = [];
  if (storedStudentName !== studentName) {
    statements.push(env.DB.prepare(
      "UPDATE students SET student_name=?1 WHERE id=?2"
    ).bind(studentName, row.student_id));
  }
  statements.push(
    env.DB.prepare(insertAssessment).bind(...args, assessmentId),
    env.DB.prepare(insertSession).bind(...args, sessionId, tokenDigest, expiresAt),
    env.DB.prepare(revoke).bind(sessionId, nowIso),
    env.DB.prepare(details).bind(sessionId)
  );
  const batch = await env.DB.batch(statements);
  const detail = batch[batch.length - 1].results[0];
  if (!detail) return fail("ENTRY_CHANGED_RETRY", 409);
  const cookieParts = [
    `cfinder_student=${token}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/api/v1",
    "Max-Age=7200"
  ];
  // Secure is required on HTTPS deployments, but would prevent localhost HTTP testing.
  if (new URL(request.url).protocol === "https:") cookieParts.push("Secure");

  return Response.json({
    ok: true, assessmentId: detail.assessment_id, schoolName: detail.school_name,
    studentName: detail.student_name || studentName,
    schoolType: detail.school_type, regionSidoCode: detail.region_sido_code,
    academicYear: detail.academic_year, grade: detail.grade,
    classNumber: detail.class_number, studentNumber: detail.student_number,
    versionId: detail.version_id, questionCount: detail.question_count, expiresAt
  }, {
    headers: {
      "Set-Cookie": cookieParts.join("; "),
      "Cache-Control": "no-store"
    }
  });
}

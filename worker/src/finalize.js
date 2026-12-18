import { resolveStudentSession } from "./session.js";

const headers = { "Cache-Control": "no-store" };
const fail = (error, status = 400) => Response.json({ ok: false, error }, { status, headers });
const ok = body => Response.json({ ok: true, ...body }, { headers });
const order = ["R", "I", "A", "S", "E", "C"];
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
  new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");

const metadataSQL = `
SELECT q.question_number, q.min_value, q.max_value, q.is_scored,
       f.id AS factor_id, f.name AS factor_name, d.name AS domain_name,
       m.riasec_code, m.position, m.weight
FROM assessment_questions q
JOIN assessment_factors f ON f.id=q.factor_id AND f.version_id=q.version_id
JOIN assessment_domains d ON d.id=f.domain_id AND d.version_id=q.version_id
LEFT JOIN question_riasec_mappings m ON m.question_id=q.id
WHERE q.version_id=?1 ORDER BY q.question_number,m.position`;

// Mirrors the legacy scoring rule: totals, >=5 counts, then RIASEC order.
// All metadata is read from the published DB version, not from the browser.
export function scoreAnswers(rows, answers) {
  const questions = new Map();
  for (const row of rows) {
    if (!questions.has(row.question_number)) questions.set(row.question_number, { ...row, mappings: [] });
    if (row.riasec_code) questions.get(row.question_number).mappings.push(row);
  }
  if (questions.size !== 64) throw new Error("QUESTION_VERSION_NOT_READY");
  const factors = new Map();
  const totals = Object.fromEntries(order.map(code => [code,0]));
  const high = Object.fromEntries(order.map(code => [code,0]));
  for (let n=1;n<=64;n++) {
    const q=questions.get(n), value=answers[n-1];
    if (!q) throw new Error("QUESTION_VERSION_NOT_READY");
    if (!Number.isInteger(value) || value<q.min_value || value>q.max_value) throw new Error("INVALID_ANSWER_VALUE");
    if (n<7) continue;
    if (!q.is_scored) throw new Error("QUESTION_VERSION_NOT_READY");
    const factor=factors.get(q.factor_id) || { factorId:q.factor_id, domain:q.domain_name, subFactor:q.factor_name, total:0,count:0,avg:0 };
    factor.total+=value; factor.count++; factor.avg=factor.total/factor.count;
    factors.set(q.factor_id,factor);
    for (const m of q.mappings) {
      if (!order.includes(m.riasec_code) || m.weight!==1) throw new Error("QUESTION_VERSION_NOT_READY");
      totals[m.riasec_code]+=value;
      if (value>=5) high[m.riasec_code]++;
    }
  }
  if (new Set(answers.slice(3,6)).size!==3) throw new Error("DUPLICATE_SUBJECT");
  const riasecScores=order.map(code=>({code,total:totals[code],high:high[code]}))
    .sort((a,b)=>b.total-a.total || b.high-a.high || order.indexOf(a.code)-order.indexOf(b.code));
  return { factorScores:[...factors.values()], riasecScores, finalCode:riasecScores.slice(0,2).map(r=>r.code).join("") };
}

const resultSQL = `
SELECT ar.final_riasec_code, ar.factor_scores_json, ar.riasec_scores_json,
       ar.calculated_at, ar.answers_hash, r.answers_json, ar.response_revision
FROM assessment_results ar JOIN assessment_responses r ON r.assessment_id=ar.assessment_id
WHERE ar.assessment_id=?1 AND r.revision=ar.response_revision AND r.answers_hash=ar.answers_hash`;
async function readResult(env, session) {
  const row=await env.DB.prepare(resultSQL).bind(session.assessment_id).first();
  if (!row) return null;
  return { assessmentId:session.assessment_id, schoolType:session.school_type, versionId:session.version_id,
    schoolName:session.school_name, studentName:session.student_name || "", grade:session.grade, classNumber:session.class_number, studentNumber:session.student_number,
    completedAt:row.calculated_at, finalCode:row.final_riasec_code,
    factorScores:JSON.parse(row.factor_scores_json), riasecScores:JSON.parse(row.riasec_scores_json),
    answers:JSON.parse(row.answers_json), revision:row.response_revision, answersHash:row.answers_hash };
}
function publicResult(result) {
  const { answersHash, ...rest }=result; return rest;
}
function supported(session) {
  return session.question_count===64 && ((session.school_type==="MIDDLE" && session.version_id==="m-v1") ||
    (session.school_type==="HIGH" && session.version_id==="h-v1"));
}
export async function getAssessmentResult(request, env) {
  const session=await resolveStudentSession(request,env,true);
  if (!session) return fail("SESSION_INVALID",401);
  if (!supported(session)) return fail("QUESTION_VERSION_NOT_SUPPORTED",409);
  if (session.assessment_status!=="COMPLETED") return fail("RESULT_NOT_READY",409);
  const result=await readResult(env,session);
  return result ? ok({result:publicResult(result)}) : fail("RESULT_NOT_READY",409);
}

// The existing schema's result_guard/result_finalize triggers enforce answer,
// revision, scope and quota checks and atomically record completion + usage.
export async function submitAssessment(request, env) {
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) return fail("INVALID_CONTENT_TYPE",415);
  let input;
  try {
    const text=await request.text();
    if (text.length>8192) return fail("INVALID_INPUT");
    input=JSON.parse(text);
  } catch { return fail("INVALID_INPUT"); }
  const session=await resolveStudentSession(request,env,true);
  if (!session) return fail("SESSION_INVALID",401);
  if (!supported(session)) return fail("QUESTION_VERSION_NOT_SUPPORTED",409);
  if (!input || input.assessmentId!==session.assessment_id || !Array.isArray(input.answers) ||
      input.answers.length!==64 || !input.answers.every(Number.isInteger) ||
      !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision<0) return fail("INVALID_INPUT");
  const answersJson=JSON.stringify(input.answers);
  const digest=await hash(answersJson);
  if (session.assessment_status==="COMPLETED") {
    const result=await readResult(env,session);
    return result?.answersHash===digest ? ok({result:publicResult(result)}) : fail("ALREADY_COMPLETED",409);
  }
  // Q1 must match the grade already verified during student entry.
  if (input.answers[0] !== session.grade) {
    return fail("GRADE_MISMATCH", 409);
  }
  const [metadata, previous] = await env.DB.batch([
    env.DB.prepare(metadataSQL).bind(session.version_id),
    env.DB.prepare("SELECT revision,answers_hash FROM assessment_responses WHERE assessment_id=?1").bind(session.assessment_id)
  ]);
  const old=previous.results?.[0];
  if ((old?.revision ?? 0)!==input.expectedRevision) return fail("RESPONSE_REVISION_CONFLICT",409);
  let scores;
  try { scores=scoreAnswers(metadata.results||[],input.answers); }
  catch(e) { return fail(e.message, e.message==="QUESTION_VERSION_NOT_READY"?503:400); }

  const same=old?.answers_hash===digest;
  const revision=same ? old.revision : input.expectedRevision+1;
  const now=new Date().toISOString();
  const statements=[];
  if (!same) statements.push(env.DB.prepare(`
    INSERT INTO assessment_responses(assessment_id,revision,answers_json,answers_hash,current_page,updated_at)
    VALUES (?1,1,?2,?3,10,?4)
    ON CONFLICT(assessment_id) DO UPDATE SET revision=assessment_responses.revision+1,
      answers_json=excluded.answers_json,answers_hash=excluded.answers_hash,current_page=10,updated_at=excluded.updated_at
    WHERE assessment_responses.revision=?5
  `).bind(session.assessment_id,answersJson,digest,now,input.expectedRevision));
  // Scalar subquery yields NULL (NOT NULL violation / rollback) if the session
  // was revoked or registration permission was removed during scoring.
  statements.push(env.DB.prepare(`
    INSERT INTO assessment_results(id,assessment_id,response_revision,answers_hash,final_riasec_code,
      factor_scores_json,riasec_scores_json,summary_json,calculated_at)
    VALUES (?1,(SELECT a.id FROM assessments a
      JOIN assessment_sessions ss ON ss.assessment_id=a.id
      JOIN student_enrollments se ON se.id=a.student_enrollment_id
      WHERE a.id=?2 AND ss.id=?3 AND ss.revoked_at IS NULL AND ss.expires_at>?4
      AND (
    se.self_registered=0

    OR EXISTS (
        SELECT 1
        FROM contract_self_registration_policies p
        JOIN classes cl ON cl.id=se.class_id
        WHERE p.entitlement_id=a.entitlement_id
          AND p.enabled=1
          AND cl.grade BETWEEN p.min_grade AND p.max_grade
          AND cl.class_number BETWEEN 1 AND p.max_class_number
          AND se.student_number BETWEEN 1 AND p.max_student_number
    )

    OR EXISTS (
        SELECT 1
        FROM contract_self_registration_rules r
        WHERE r.entitlement_id=a.entitlement_id
          AND r.class_id=se.class_id
          AND se.student_number<=r.max_student_number
    )
)
      ),?5,?6,?7,?8,?9,?10,?4)
  `).bind(crypto.randomUUID(),session.assessment_id,session.session_id,now,revision,digest,
    scores.finalCode,JSON.stringify(scores.factorScores),JSON.stringify(scores.riasecScores),
    JSON.stringify({scoringVersion:"legacy-1",finalCode:scores.finalCode})));
  try {
    await env.DB.batch(statements);
  } catch(e) {

    // 로그 추가. 삭제 필요
    console.error("[FINALIZE_DB_ERROR]", {
    message: String(e?.message || e),
    stack: e?.stack
});

    // A concurrently completed identical request is safe to retry. Revalidate
    // the cookie before reading any result, including on the error path.
    const fresh=await resolveStudentSession(request,env,true);
    if (!fresh || fresh.assessment_id!==session.assessment_id) return fail("SESSION_INVALID",401);
    if (fresh.assessment_status==="COMPLETED") {
      const result=await readResult(env,fresh);
      return result?.answersHash===digest ? ok({result:publicResult(result)}) : fail("ALREADY_COMPLETED",409);
    }
    const msg=String(e?.message||"");
    for (const code of ["QUOTA_EXHAUSTED","GRADE_MISMATCH","INVALID_ANSWERS","DUPLICATE_SUBJECT","INVALID_COMPLETION"]) {
      if (msg.includes(code)) return fail(code,409);
    }
    return fail("RESPONSE_REVISION_CONFLICT",409);
  }
  const result=await readResult(env,session);
  return result ? ok({result:publicResult(result)}) : fail("RESULT_NOT_READY",503);
}

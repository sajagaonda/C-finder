// Validate the HttpOnly student session without creating a DB write.
// The cookie contains a random bearer token; only its SHA-256 digest is stored in D1.
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");

function fail(error, status = 401) {
  return Response.json(
    { ok: false, error },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

function readStudentCookie(request) {
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith("cfinder_student=")) continue;
    return trimmed.slice("cfinder_student=".length);
  }
  return null;
}

async function tokenHash(token) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

const SESSION_QUERY = `
SELECT
  a.id AS assessment_id,
  a.status AS assessment_status,
  ss.id AS session_id,
  cl.grade, cl.class_number, se.student_number, s.school_name, st.student_name,
  a.version_id,
  s.school_type,
  v.question_count,
  ss.expires_at
FROM assessment_sessions ss
JOIN assessments a ON a.id = ss.assessment_id
JOIN assessment_versions v ON v.id = a.version_id
JOIN assessment_forms f ON f.id = v.form_id
JOIN student_enrollments se ON se.id = a.student_enrollment_id
JOIN students st ON st.id = se.student_id
JOIN classes cl ON cl.id = se.class_id
JOIN schools s ON s.id = cl.school_id
JOIN contract_entitlements e ON e.id = a.entitlement_id
JOIN contracts c ON c.id = e.contract_id
JOIN contract_access_codes ac ON ac.id = a.access_code_id
WHERE ss.token_hash = ?1
  AND ss.revoked_at IS NULL
  AND ss.expires_at > ?2
  AND (a.status = 'IN_PROGRESS' OR (?3 = 1 AND a.status = 'COMPLETED'))
  AND v.status IN ('PUBLISHED', 'RETIRED')
  AND f.school_type = s.school_type
  AND se.withdrawn_at IS NULL
  AND (
    se.self_registered=0

    OR EXISTS (
        SELECT 1
        FROM contract_self_registration_policies p
        WHERE p.entitlement_id=e.id
          AND p.enabled=1
          AND cl.grade BETWEEN p.min_grade AND p.max_grade
          AND cl.class_number BETWEEN 1 AND p.max_class_number
          AND se.student_number BETWEEN 1 AND p.max_student_number
    )

    OR EXISTS (
        SELECT 1
        FROM contract_self_registration_rules r
        WHERE r.entitlement_id=e.id
          AND r.class_id=cl.id
          AND se.student_number<=r.max_student_number
    )
)
  AND cl.status = 'ACTIVE'
  AND s.status = 'ACTIVE'
  AND c.status = 'ACTIVE'
  AND e.starts_at <= ?2 AND ?2 < e.ends_at
  AND c.starts_at <= ?2 AND ?2 < c.ends_at
  AND ac.status = 'ACTIVE'
  AND ac.revoked_at IS NULL
  AND ac.valid_from <= ?2 AND ?2 < ac.valid_until
  AND (
    (e.allocation_mode = 'SCHOOL_POOL' AND a.class_allocation_id IS NULL)
    OR
    (e.allocation_mode = 'CLASS_ALLOCATED' AND EXISTS (
      SELECT 1
      FROM contract_class_allocations ca
      WHERE ca.id = a.class_allocation_id
        AND ca.entitlement_id = e.id
        AND ca.class_id = cl.id
    ))
  )
LIMIT 2
`;

/**
 * Returns the active assessment context, or null if the HttpOnly session
 * cookie is absent, expired, revoked, or no longer eligible.
 * This function performs SELECTs only.
 */
export async function resolveStudentSession(request, env, allowCompleted = false) {
  const token = readStudentCookie(request);
  if (!token || !/^[0-9a-f]{64}$/i.test(token)) return null;

  const nowIso = new Date().toISOString();
  const digest = await tokenHash(token);
  const { results } = await env.DB.prepare(SESSION_QUERY)
    .bind(digest, nowIso, allowCompleted ? 1 : 0)
    .all();

  if (!results || results.length !== 1) return null;
  return results[0];
}

export async function getStudentSession(request, env) {
  const row = await resolveStudentSession(request, env, true);
  if (!row) return fail("SESSION_INVALID", 401);

  return Response.json({
    ok: true,
    assessmentId: row.assessment_id,
    status: row.assessment_status,
    versionId: row.version_id,
    schoolType: row.school_type,
    questionCount: row.question_count,
    expiresAt: row.expires_at
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}


export async function logoutStudentSession(request, env) {
  const token = readStudentCookie(request);
  if (token && /^[0-9a-f]{64}$/i.test(token)) {
    await env.DB.prepare("UPDATE assessment_sessions SET revoked_at=?2 WHERE token_hash=?1 AND revoked_at IS NULL")
      .bind(await tokenHash(token), new Date().toISOString()).run();
  }
  const cookie = ["cfinder_student=", "HttpOnly", "SameSite=Strict", "Path=/api/v1", "Max-Age=0"];
  if (new URL(request.url).protocol === "https:") cookie.push("Secure");
  return Response.json({ok:true}, {headers:{"Set-Cookie":cookie.join("; "), "Cache-Control":"no-store"}});
}

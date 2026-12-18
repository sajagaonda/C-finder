// 계약 단위 정책으로 학급과 학생을 자동 등록합니다.
// SCHOOL_POOL 계약에 한해 허용하며, 클래스/학생/등록 생성은 D1 batch로 처리합니다.
const eligibility = `
SELECT c.id AS contract_id, c.school_id, c.application_year, e.id AS entitlement_id
FROM contract_access_codes ac
JOIN contracts c ON c.id=ac.contract_id
JOIN schools s ON s.id=c.school_id
JOIN contract_entitlements e ON e.contract_id=c.id
JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
JOIN contract_self_registration_policies p ON p.entitlement_id=e.id
WHERE ac.code_hash=?1
  AND ac.status='ACTIVE' AND ac.revoked_at IS NULL
  AND ac.valid_from<=?5 AND ?5<ac.valid_until
  AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
  AND e.starts_at<=?5 AND ?5<e.ends_at
  AND s.status='ACTIVE'
  AND e.allocation_mode='SCHOOL_POOL'
  AND e.quantity_limit>e.used_quantity
  AND p.enabled=1
  AND ?2 BETWEEN p.min_grade AND p.max_grade
  AND ?3 BETWEEN 1 AND p.max_class_number
  AND ?4 BETWEEN 1 AND p.max_student_number
`;
const insertClass = `
INSERT OR IGNORE INTO classes(id,school_id,academic_year,grade,class_number,status)
SELECT ?6, c.school_id, c.application_year, ?2, ?3, 'ACTIVE'
FROM contract_access_codes ac
JOIN contracts c ON c.id=ac.contract_id
JOIN schools s ON s.id=c.school_id
JOIN contract_entitlements e ON e.contract_id=c.id
JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
JOIN contract_self_registration_policies p ON p.entitlement_id=e.id
WHERE ac.code_hash=?1 AND ac.status='ACTIVE' AND ac.revoked_at IS NULL
  AND ac.valid_from<=?5 AND ?5<ac.valid_until
  AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
  AND e.starts_at<=?5 AND ?5<e.ends_at
  AND s.status='ACTIVE' AND e.allocation_mode='SCHOOL_POOL'
  AND e.quantity_limit>e.used_quantity
  AND p.enabled=1
  AND ?2 BETWEEN p.min_grade AND p.max_grade
  AND ?3 BETWEEN 1 AND p.max_class_number
  AND ?4 BETWEEN 1 AND p.max_student_number
  AND (SELECT COUNT(*) FROM (${eligibility}) eligible)=1
`;
const insertStudent = `
INSERT INTO students(id,created_at)
SELECT ?7,?5
WHERE EXISTS (
 SELECT 1 FROM contract_access_codes ac
 JOIN contracts c ON c.id=ac.contract_id
 JOIN schools s ON s.id=c.school_id
 JOIN contract_entitlements e ON e.contract_id=c.id
 JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
 JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
 JOIN contract_self_registration_policies p ON p.entitlement_id=e.id
 JOIN classes cl ON cl.school_id=c.school_id AND cl.academic_year=c.application_year
   AND cl.grade=?2 AND cl.class_number=?3 AND cl.status='ACTIVE'
 WHERE ac.code_hash=?1 AND ac.status='ACTIVE' AND ac.revoked_at IS NULL
   AND ac.valid_from<=?5 AND ?5<ac.valid_until
   AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
   AND e.starts_at<=?5 AND ?5<e.ends_at
   AND s.status='ACTIVE' AND e.allocation_mode='SCHOOL_POOL'
   AND e.quantity_limit>e.used_quantity AND p.enabled=1
   AND ?2 BETWEEN p.min_grade AND p.max_grade
   AND ?3 BETWEEN 1 AND p.max_class_number
   AND ?4 BETWEEN 1 AND p.max_student_number
   AND (SELECT COUNT(*) FROM (${eligibility}) eligible)=1
   AND NOT EXISTS (
     SELECT 1 FROM student_enrollments se
     WHERE se.class_id=cl.id AND se.student_number=?4 AND se.withdrawn_at IS NULL
   )
)
`;
const insertEnrollment = `
INSERT OR IGNORE INTO student_enrollments
(id,student_id,class_id,student_number,enrolled_at,self_registered)
SELECT ?8,?7,cl.id,?4,?5,1
FROM contract_access_codes ac
JOIN contracts c ON c.id=ac.contract_id
JOIN schools s ON s.id=c.school_id
JOIN contract_entitlements e ON e.contract_id=c.id
JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
JOIN contract_self_registration_policies p ON p.entitlement_id=e.id
JOIN classes cl ON cl.school_id=c.school_id AND cl.academic_year=c.application_year
 AND cl.grade=?2 AND cl.class_number=?3 AND cl.status='ACTIVE'
WHERE ac.code_hash=?1 AND ac.status='ACTIVE' AND ac.revoked_at IS NULL
 AND ac.valid_from<=?5 AND ?5<ac.valid_until
 AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
 AND e.starts_at<=?5 AND ?5<e.ends_at
 AND s.status='ACTIVE' AND e.allocation_mode='SCHOOL_POOL'
 AND e.quantity_limit>e.used_quantity AND p.enabled=1
 AND ?2 BETWEEN p.min_grade AND p.max_grade
 AND ?3 BETWEEN 1 AND p.max_class_number
 AND ?4 BETWEEN 1 AND p.max_student_number
 AND (SELECT COUNT(*) FROM (${eligibility}) eligible)=1
 AND EXISTS (SELECT 1 FROM students st WHERE st.id=?7)
 AND NOT EXISTS (
   SELECT 1 FROM student_enrollments se
   WHERE se.class_id=cl.id AND se.student_number=?4 AND se.withdrawn_at IS NULL
 )
`;
export async function trySelfRegister(db, args) {
  const [codeHash, grade, classNumber, studentNumber, nowIso] = args;
  const { results } = await db.prepare(eligibility).bind(...args).all();
  if (results.length !== 1) return false;

  const classId = crypto.randomUUID();
  const studentId = crypto.randomUUID();
  const enrollmentId = crypto.randomUUID();

  try {
    const results = await db.batch([
      db.prepare(insertClass).bind(codeHash, grade, classNumber, studentNumber, nowIso, classId),
      db.prepare(insertStudent).bind(codeHash, grade, classNumber, studentNumber, nowIso, classId, studentId),
      db.prepare(insertEnrollment).bind(codeHash, grade, classNumber, studentNumber, nowIso, classId, studentId, enrollmentId)
    ]);
    return results[2]?.meta?.changes === 1;
  } catch {
    return false;
  }
}

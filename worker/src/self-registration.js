// LOCAL MVP: explicit per-contract/class opt-in. Never creates a class from user input.
// Both INSERTs run in one D1 batch transaction; the second uses the same eligibility
// predicate as the first. A current or historical enrollment blocks auto-creation.
const scope = `
WITH eligible_classes AS (
 SELECT cl.id AS class_id, r.max_student_number,
        e.quantity_limit-e.used_quantity AS remaining, e.allocation_mode,
        ca.allocated_quantity-ca.used_quantity AS class_remaining
 FROM contract_access_codes ac
 JOIN contracts c ON c.id=ac.contract_id
 JOIN schools s ON s.id=c.school_id
 JOIN classes cl ON cl.school_id=s.id AND cl.academic_year=c.application_year
 JOIN contract_entitlements e ON e.contract_id=c.id
 JOIN assessment_forms f ON f.id=e.assessment_form_id AND f.school_type=s.school_type
 JOIN assessment_versions v ON v.form_id=f.id AND v.status='PUBLISHED'
 LEFT JOIN contract_class_allocations ca ON ca.entitlement_id=e.id AND ca.class_id=cl.id
   AND e.allocation_mode='CLASS_ALLOCATED'
 LEFT JOIN contract_self_registration_rules r ON r.entitlement_id=e.id AND r.class_id=cl.id
 WHERE ac.code_hash=?1 AND cl.grade=?2 AND cl.class_number=?3
   AND ac.status='ACTIVE' AND ac.revoked_at IS NULL
   AND ac.valid_from<=?5 AND ?5<ac.valid_until
   AND c.status='ACTIVE' AND c.starts_at<=?5 AND ?5<c.ends_at
   AND e.starts_at<=?5 AND ?5<e.ends_at
   AND s.status='ACTIVE' AND cl.status='ACTIVE'
   AND NOT EXISTS (
      SELECT 1 FROM student_enrollments se
      WHERE se.class_id=cl.id AND se.student_number=?4
   )
), selected AS (
 SELECT class_id FROM eligible_classes
 WHERE (SELECT count(*) FROM eligible_classes)=1 AND ?4<=max_student_number
   AND remaining>0 AND (allocation_mode='SCHOOL_POOL' OR class_remaining>0)
)
`;
const insertStudent = scope + `
INSERT INTO students(id,created_at)
SELECT ?6,?5 FROM selected
`;
const insertEnrollment = scope + `
INSERT INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,self_registered)
SELECT ?7,?6,class_id,?4,?5,1 FROM selected
WHERE EXISTS (SELECT 1 FROM students WHERE id=?6)
`;

export async function trySelfRegister(db, args) {
  const { results } = await db.prepare(scope + " SELECT class_id FROM selected").bind(...args).all();
  if (results.length !== 1) return false;
  const studentId = crypto.randomUUID();
  const enrollmentId = crypto.randomUUID();
  const batch = await db.batch([
    db.prepare(insertStudent).bind(...args, studentId),
    db.prepare(insertEnrollment).bind(...args, studentId, enrollmentId)
  ]);
  return batch[1].meta.changes === 1;
}

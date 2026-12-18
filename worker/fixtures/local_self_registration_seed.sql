-- LOCAL only. Add explicitly approved classes; preserve existing records.
INSERT INTO classes(id,school_id,academic_year,grade,class_number,status)
VALUES ('local-class-11','local-school',2026,1,11,'ACTIVE'),
       ('local-high-class-11','local-high-school',2026,1,11,'ACTIVE')
ON CONFLICT(school_id,academic_year,grade,class_number) DO NOTHING;

INSERT INTO contract_self_registration_rules(entitlement_id,class_id,max_student_number)
SELECT e.id,cl.id,35
FROM contract_entitlements e
JOIN contracts c ON c.id=e.contract_id
JOIN classes cl ON cl.school_id=c.school_id AND cl.academic_year=c.application_year
WHERE e.id IN ('local-entitlement','local-high-entitlement')
AND cl.grade=1 AND cl.class_number IN (1,11) AND cl.status='ACTIVE'
ON CONFLICT(entitlement_id,class_id) DO NOTHING;

-- LOCAL self-registration test policy: restrict to grade 1, class 11, student numbers 1-35.
UPDATE contract_self_registration_policies
SET min_grade=1,max_grade=1,max_class_number=11,max_student_number=35
WHERE entitlement_id IN ('local-entitlement','local-high-entitlement');

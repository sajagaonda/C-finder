-- LOCAL MVP / portable SQLite schema. Existing enrollments stay roster-approved.
ALTER TABLE student_enrollments ADD COLUMN self_registered INTEGER NOT NULL DEFAULT 0
 CHECK(self_registered IN (0,1));

-- Explicit opt-in per entitlement and class. No rule = roster-only.
CREATE TABLE contract_self_registration_rules (
 entitlement_id TEXT NOT NULL REFERENCES contract_entitlements(id),
 class_id TEXT NOT NULL REFERENCES classes(id),
 max_student_number INTEGER NOT NULL CHECK(max_student_number BETWEEN 1 AND 999),
 PRIMARY KEY(entitlement_id,class_id)
);

CREATE INDEX enrollment_class_number_history ON student_enrollments(class_id,student_number);

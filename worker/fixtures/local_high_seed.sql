-- LOCAL TEST ONLY. Never run against DEV or PROD.
-- Test code: LOCAL-HIGH-2026
-- HMAC-SHA256 UTF-8 test secret: cfinder-local-fixture-only-not-for-production
INSERT OR IGNORE INTO schools VALUES ('local-high-school','LOCAL002','LOCAL','가상고등학교','HIGH',NULL,NULL,'ACTIVE','2026-03-01T00:00:00.000Z','2026-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO classes VALUES ('local-high-class','local-high-school',2026,1,1,'ACTIVE');
INSERT OR IGNORE INTO contracts VALUES ('local-high-contract','local-high-school','LOCAL-C-002',2026,'2026-03-01','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE');
INSERT OR IGNORE INTO contract_entitlements VALUES ('local-high-entitlement','local-high-contract','h',1,30,0,'SCHOOL_POOL','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO contract_access_codes(id,contract_id,code_hash,code_hint,valid_from,valid_until,status,revoked_at) VALUES ('local-high-code','local-high-contract','c2a0862b9f86c68edf371141297badff7611466a971b9ab7e69f2bdaa03192a7','2026','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE',NULL);
INSERT OR IGNORE INTO students(id,created_at) VALUES ('local-high-student-1','2026-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-high-enrollment-1','local-high-student-1','local-high-class',1,'2026-03-01T00:00:00.000Z',NULL);
INSERT OR IGNORE INTO students(id,created_at) VALUES ('local-high-student-2','2026-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-high-enrollment-2','local-high-student-2','local-high-class',2,'2026-03-01T00:00:00.000Z',NULL);
INSERT OR IGNORE INTO students(id,created_at) VALUES ('local-high-student-3','2026-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-high-enrollment-3','local-high-student-3','local-high-class',3,'2026-03-01T00:00:00.000Z',NULL);

INSERT OR IGNORE INTO contract_self_registration_policies
(entitlement_id,enabled,min_grade,max_grade,max_class_number,max_student_number,created_at,updated_at)
VALUES ('local-high-entitlement',1,1,3,99,60,'2026-03-01T00:00:00.000Z','2026-03-01T00:00:00.000Z');

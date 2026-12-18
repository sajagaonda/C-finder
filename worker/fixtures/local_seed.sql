-- LOCAL TEST ONLY. Never run against DEV or PROD.
-- Test code: LOCAL-MIDDLE-2026
-- HMAC-SHA256 UTF-8 test secret: cfinder-local-fixture-only-not-for-production
INSERT INTO schools VALUES ('local-school','LOCAL001','LOCAL','가상중학교','MIDDLE',NULL,NULL,'ACTIVE','2026-03-01T00:00:00.000Z','2026-03-01T00:00:00.000Z');
INSERT INTO classes VALUES ('local-class','local-school',2026,1,1,'ACTIVE');
INSERT INTO contracts VALUES ('local-contract','local-school','LOCAL-C-001',2026,'2026-03-01','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE');
INSERT INTO contract_entitlements VALUES ('local-entitlement','local-contract','m',1,30,0,'SCHOOL_POOL','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z');
INSERT INTO contract_access_codes(id,contract_id,code_hash,code_hint,valid_from,valid_until,status,revoked_at) VALUES ('local-code','local-contract','09a7ac3759e29e0c42483f245167801352b609e62eedeec27f831d96d9485e22','2026','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE',NULL);
INSERT INTO students(id,created_at) VALUES ('local-student-1','2026-03-01T00:00:00.000Z');
INSERT INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-enrollment-1','local-student-1','local-class',1,'2026-03-01T00:00:00.000Z',NULL);
INSERT INTO students(id,created_at) VALUES ('local-student-2','2026-03-01T00:00:00.000Z');
INSERT INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-enrollment-2','local-student-2','local-class',2,'2026-03-01T00:00:00.000Z',NULL);
INSERT INTO students(id,created_at) VALUES ('local-student-3','2026-03-01T00:00:00.000Z');
INSERT INTO student_enrollments(id,student_id,class_id,student_number,enrolled_at,withdrawn_at) VALUES ('local-enrollment-3','local-student-3','local-class',3,'2026-03-01T00:00:00.000Z',NULL);

INSERT INTO contract_self_registration_policies
(entitlement_id,enabled,min_grade,max_grade,max_class_number,max_student_number,created_at,updated_at)
VALUES ('local-entitlement',1,1,3,99,60,'2026-03-01T00:00:00.000Z','2026-03-01T00:00:00.000Z');

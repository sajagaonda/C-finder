-- OPTIONAL LOCAL ONLY. Isolated class-allocation test contract; no change to other contracts.
INSERT OR IGNORE INTO contracts VALUES ('local-class-contract','local-school','LOCAL-C-CLASS',2026,'2026-03-01','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE');
INSERT OR IGNORE INTO contract_entitlements VALUES ('local-class-entitlement','local-class-contract','m',1,2,0,'CLASS_ALLOCATED','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z');
INSERT OR IGNORE INTO contract_access_codes(id,contract_id,code_hash,code_hint,valid_from,valid_until,status,revoked_at) VALUES ('local-class-code','local-class-contract','74416c5a5bc97772c88ff2bb01290b2c9291f7f2db149807b304acd54681222d','CLASS','2026-03-01T00:00:00.000Z','2027-03-01T00:00:00.000Z','ACTIVE',NULL);
INSERT OR IGNORE INTO contract_class_allocations(id,entitlement_id,class_id,allocated_quantity,used_quantity)
SELECT 'local-class-allocation-11','local-class-entitlement',id,2,0 FROM classes
WHERE school_id='local-school' AND academic_year=2026 AND grade=1 AND class_number=11
AND NOT EXISTS (SELECT 1 FROM contract_class_allocations WHERE entitlement_id='local-class-entitlement' AND class_id=classes.id);
INSERT INTO contract_self_registration_rules(entitlement_id,class_id,max_student_number)
SELECT 'local-class-entitlement',id,35 FROM classes
WHERE school_id='local-school' AND academic_year=2026 AND grade=1 AND class_number=11
ON CONFLICT(entitlement_id,class_id) DO NOTHING;

-- 관리자 대시보드 조회 최적화용 인덱스. 기존 데이터는 변경하지 않습니다.
CREATE INDEX IF NOT EXISTS assessments_status_started ON assessments(status, started_at);
CREATE INDEX IF NOT EXISTS assessments_status_completed ON assessments(status, completed_at);
CREATE INDEX IF NOT EXISTS enrollments_class ON student_enrollments(class_id, student_number);
CREATE INDEX IF NOT EXISTS contracts_status_dates ON contracts(status, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS entitlements_contract ON contract_entitlements(contract_id, allocation_mode);
CREATE INDEX IF NOT EXISTS access_codes_contract_status ON contract_access_codes(contract_id, status);

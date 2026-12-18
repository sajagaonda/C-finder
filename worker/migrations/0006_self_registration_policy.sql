-- 0006: 계약 단위 학생 자동 등록 정책 및 관리자 인증코드 재확인 지원
-- 기존 SCHOOL_POOL 계약은 기본적으로 자동 등록 허용(1~3학년, 최대 99개 반, 반별 최대 60명)
CREATE TABLE IF NOT EXISTS contract_self_registration_policies (
  entitlement_id TEXT PRIMARY KEY NOT NULL REFERENCES contract_entitlements(id),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  min_grade INTEGER NOT NULL DEFAULT 1 CHECK(min_grade BETWEEN 1 AND 3),
  max_grade INTEGER NOT NULL DEFAULT 3 CHECK(max_grade BETWEEN 1 AND 3),
  max_class_number INTEGER NOT NULL DEFAULT 99 CHECK(max_class_number BETWEEN 1 AND 999),
  max_student_number INTEGER NOT NULL DEFAULT 60 CHECK(max_student_number BETWEEN 1 AND 999),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK(min_grade <= max_grade)
);

INSERT OR IGNORE INTO contract_self_registration_policies
(entitlement_id,enabled,min_grade,max_grade,max_class_number,max_student_number,created_at,updated_at)
SELECT id,1,1,3,99,60,datetime('now'),datetime('now')
FROM contract_entitlements
WHERE allocation_mode='SCHOOL_POOL';

-- 관리자만 발급된 인증코드를 다시 확인할 수 있도록 암호문 저장
ALTER TABLE contract_access_codes ADD COLUMN encrypted_code TEXT;
CREATE INDEX IF NOT EXISTS self_registration_policy_enabled
ON contract_self_registration_policies(enabled,min_grade,max_grade);

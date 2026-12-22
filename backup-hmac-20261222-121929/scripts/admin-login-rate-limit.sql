-- C-Finder 관리자 로그인 시도 제한용 테이블
-- 기존 학교/계약/학생/검사 데이터에는 영향을 주지 않습니다.
CREATE TABLE IF NOT EXISTS admin_login_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_started_at INTEGER NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0)
);

CREATE INDEX IF NOT EXISTS idx_admin_login_rate_limits_window
  ON admin_login_rate_limits(window_started_at);

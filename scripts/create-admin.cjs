// 최초 ADMIN 계정 생성 스크립트. 비밀번호는 환경변수로만 전달하고 파일에 저장하지 않습니다.
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const loginId = process.env.CFINDER_ADMIN_ID;
const password = process.env.CFINDER_ADMIN_PASSWORD;
const name = process.env.CFINDER_ADMIN_NAME || '시스템 관리자';

if (!loginId || !password || password.length < 12) {
  console.error('환경변수 CFINDER_ADMIN_ID, CFINDER_ADMIN_PASSWORD(12자 이상)를 설정해 주세요.');
  process.exit(1);
}

const iterations = 310000;
const salt = crypto.randomBytes(16);
const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const b64url = b => b.toString('base64url');
const passwordHash = `pbkdf2$${iterations}$${b64url(salt)}$${b64url(derived)}`;
const esc = value => String(value).replace(/'/g, "''");
const id = crypto.randomUUID();
const createdAt = new Date().toISOString();
const sql = `INSERT INTO users(id,login_id,password_hash,name,role,status,created_at)
VALUES('${id}','${esc(loginId)}','${passwordHash}','${esc(name)}','ADMIN','ACTIVE','${createdAt}')
ON CONFLICT(login_id) DO UPDATE SET password_hash=excluded.password_hash,name=excluded.name,role='ADMIN',status='ACTIVE';`;

try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'cfinder-local', '--local', '--config', 'worker/wrangler.jsonc', '--command', sql], { stdio: 'inherit', shell: process.platform === 'win32' });
  console.log(`ADMIN 계정 준비 완료: ${loginId}`);
} catch (error) {
  console.error('관리자 계정 생성에 실패했습니다. worker 폴더에서 실행했는지 확인해 주세요.');
  process.exit(1);
}

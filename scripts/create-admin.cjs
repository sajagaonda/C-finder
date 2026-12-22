// 기존 ADMIN 계정의 비밀번호 해시를 HMAC-SHA256 v1 형식으로 갱신합니다.
// 기존 사용자 ID, 이름, 권한, 상태 및 다른 테이블 데이터는 변경하지 않습니다.
// ADMIN_PASSWORD_PEPPER는 Cloudflare Worker Secret과 동일한 값을 로컬 환경변수로 전달해야 합니다.
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, execSync } = require('node:child_process');

const loginId = String(process.env.CFINDER_ADMIN_ID || '').trim();
let password = process.env.CFINDER_ADMIN_PASSWORD || '';
let pepper = process.env.CFINDER_ADMIN_PASSWORD_PEPPER || '';

const name = process.env.CFINDER_ADMIN_NAME || '시스템 관리자';
const database = process.env.CFINDER_D1_DATABASE || 'cfinder-dev';
const config = process.env.CFINDER_WRANGLER_CONFIG || 'wrangler.dev.jsonc';
const target = (process.env.CFINDER_D1_TARGET || 'remote').toLowerCase();

if (!loginId || loginId.length > 100) {
  console.error('CFINDER_ADMIN_ID를 설정해 주세요. (최대 100자)');
  process.exit(1);
}
if (Array.from(password).length < 10) {
  console.error('관리자 비밀번호는 10자 이상이어야 합니다. 무작위 16자 이상을 권장합니다.');
  process.exit(1);
}
if (Buffer.byteLength(pepper, 'utf8') < 32) {
  console.error('CFINDER_ADMIN_PASSWORD_PEPPER가 없거나 32바이트 미만입니다.');
  process.exit(1);
}
if (!['local', 'remote'].includes(target)) {
  console.error('CFINDER_D1_TARGET은 local 또는 remote여야 합니다.');
  process.exit(1);
}
if (!fs.existsSync(config)) {
  console.error(`Wrangler 설정 파일을 찾을 수 없습니다: ${config}`);
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const message = Buffer.concat([
  Buffer.from('cfinder-admin-password-v1\u0000', 'utf8'),
  Buffer.from(loginId, 'utf8'),
  Buffer.from([0]),
  salt,
  Buffer.from([0]),
  Buffer.from(password, 'utf8')
]);

const digest = crypto.createHmac('sha256', Buffer.from(pepper, 'utf8'))
  .update(message)
  .digest();

const passwordHash = `hmac-sha256$v1$${salt.toString('base64url')}$${digest.toString('base64url')}`;

const esc = value => String(value).replace(/'/g, "''");
const id = crypto.randomUUID();
const createdAt = new Date().toISOString();

// 기존 login_id가 있으면 password_hash만 갱신합니다.
// role/status/name/id 등 기존 관리자 정보는 변경하지 않습니다.
// 계정이 없으면 최초 ADMIN 계정을 생성합니다.
const sql = `INSERT INTO users(id,login_id,password_hash,name,role,status,created_at)
VALUES('${id}','${esc(loginId)}','${passwordHash}','${esc(name)}','ADMIN','ACTIVE','${createdAt}')
ON CONFLICT(login_id) DO UPDATE SET
password_hash=excluded.password_hash
WHERE users.role='ADMIN' AND users.status='ACTIVE';

UPDATE user_sessions
SET revoked_at='${createdAt}'
WHERE user_id=(SELECT id FROM users WHERE login_id='${esc(loginId)}')
  AND revoked_at IS NULL;` ;

const sqlFile = path.join(os.tmpdir(), `cfinder-admin-${crypto.randomUUID()}.sql`);
const targetFlag = target === 'remote' ? '--remote' : '--local';
const args = [
  'wrangler', 'd1', 'execute', database, targetFlag,
  '--config', config, '--file', sqlFile, '--yes'
];

// 자식 Wrangler 프로세스에 비밀번호나 Pepper가 전달되지 않도록 제거합니다.
delete process.env.CFINDER_ADMIN_PASSWORD;
delete process.env.CFINDER_ADMIN_PASSWORD_PEPPER;
password = '';
pepper = '';

try {
  fs.writeFileSync(sqlFile, sql, { encoding: 'utf8', mode: 0o600 });

  if (process.platform === 'win32') {
    // Windows에서는 npx.cmd를 실행하기 위해 cmd.exe 경유 명령을 사용합니다.
    const quote = value => `"${String(value).replace(/"/g, '""')}"`;
    execSync(
      `npx ${args.map(value => quote(value)).join(' ')}`,
      { stdio: 'inherit', windowsHide: true }
    );
  } else {
    execFileSync('npx', args, { stdio: 'inherit' });
  }

  console.log(`ADMIN 비밀번호 해시 갱신 명령 완료: ${loginId} (${target})`);
  console.log('기존 관리자 ID/이름/권한/상태 및 학교·계약 데이터는 변경하지 않았습니다.');
} catch (error) {
  console.error('관리자 비밀번호 해시 갱신에 실패했습니다. Wrangler 로그인, D1 설정, 대상 환경을 확인해 주세요.');
  process.exitCode = 1;
} finally {
  try { fs.unlinkSync(sqlFile); } catch {}
}

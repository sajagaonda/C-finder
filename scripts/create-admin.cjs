// 최초 ADMIN 계정 생성/갱신 스크립트.
// 비밀번호 원문은 D1에 저장하지 않으며, SQL 임시 파일도 실행 후 삭제합니다.
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, execSync } = require('node:child_process');

const loginId = process.env.CFINDER_ADMIN_ID;
const password = process.env.CFINDER_ADMIN_PASSWORD;
const name = process.env.CFINDER_ADMIN_NAME || '시스템 관리자';
const database = process.env.CFINDER_D1_DATABASE || 'cfinder-dev';
const config = process.env.CFINDER_WRANGLER_CONFIG || 'wrangler.dev.jsonc';
const target = (process.env.CFINDER_D1_TARGET || 'remote').toLowerCase();

if (!loginId || !password || password.length < 12) {
  console.error('CFINDER_ADMIN_ID와 12자 이상의 CFINDER_ADMIN_PASSWORD를 설정해 주세요.');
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

const iterations = 310000;
const salt = crypto.randomBytes(16);
const derived = crypto.pbkdf2Sync(password, salt, iterations, 32, 'sha256');
const b64url = value => value.toString('base64url');
const passwordHash = `pbkdf2$${iterations}$${b64url(salt)}$${b64url(derived)}`;
const esc = value => String(value).replace(/'/g, "''");
const id = crypto.randomUUID();
const createdAt = new Date().toISOString();
const sql = `INSERT INTO users(id,login_id,password_hash,name,role,status,created_at)
VALUES('${id}','${esc(loginId)}','${passwordHash}','${esc(name)}','ADMIN','ACTIVE','${createdAt}')
ON CONFLICT(login_id) DO UPDATE SET
password_hash=excluded.password_hash,
name=excluded.name,
role='ADMIN',
status='ACTIVE';`;

const sqlFile = path.join(os.tmpdir(), `cfinder-admin-${crypto.randomUUID()}.sql`);
const targetFlag = target === 'remote' ? '--remote' : '--local';
const args = [
  'wrangler', 'd1', 'execute', database, targetFlag,
  '--config', config, '--file', sqlFile, '--yes'
];

try {
  fs.writeFileSync(sqlFile, sql, { encoding: 'utf8', mode: 0o600 });

  if (process.platform === 'win32') {
    // Use a quoted command string because Windows executes npx.cmd through cmd.exe.
    const quote = value => `"${String(value).replace(/"/g, '""')}"`;
    execSync(
      `npx ${args.map(value => quote(value)).join(' ')}`,
      { stdio: 'inherit', windowsHide: true }
    );
  } else {
    execFileSync('npx', args, { stdio: 'inherit' });
  }

  console.log(`ADMIN 계정 준비 완료: ${loginId} (${target})`);
} catch (error) {
  console.error('관리자 계정 생성에 실패했습니다. Wrangler 로그인, D1 설정, 대상 환경을 확인해 주세요.');
  process.exitCode = 1;
} finally {
  try { fs.unlinkSync(sqlFile); } catch {}
}

const crypto = require('node:crypto');

const password = process.env.CFINDER_TEST_PASSWORD || '';
const stored = process.env.CFINDER_TEST_HASH || '';
const loginId = String(process.env.CFINDER_TEST_LOGIN_ID || '').trim();
const pepper = process.env.CFINDER_ADMIN_PASSWORD_PEPPER || '';

if (!password || !stored || !loginId || Buffer.byteLength(pepper, 'utf8') < 32) {
  console.error('검증에 필요한 환경변수가 없습니다. 비밀번호/해시/로그인 ID/Pepper 설정을 확인해 주세요.');
  process.exit(1);
}

const [scheme, version, saltText, expectedText] = stored.split('$');

if (scheme !== 'hmac-sha256' || version !== 'v1' || !saltText || !expectedText) {
  console.error('저장된 해시 형식이 hmac-sha256$v1 형식이 아닙니다.');
  process.exit(1);
}

const salt = Buffer.from(saltText, 'base64url');
const expected = Buffer.from(expectedText, 'base64url');

if (salt.length !== 16 || expected.length !== 32) {
  console.error('Salt 또는 digest 길이가 올바르지 않습니다.');
  process.exit(1);
}

const message = Buffer.concat([
  Buffer.from('cfinder-admin-password-v1\u0000', 'utf8'),
  Buffer.from(loginId, 'utf8'),
  Buffer.from([0]),
  salt,
  Buffer.from([0]),
  Buffer.from(password, 'utf8')
]);

const actual = crypto.createHmac('sha256', Buffer.from(pepper, 'utf8'))
  .update(message)
  .digest();

const match = crypto.timingSafeEqual(actual, expected);

console.log('\n===== 관리자 비밀번호 해시 검증 =====');
console.log('알고리즘: HMAC-SHA256');
console.log('버전:', version);
console.log('Salt 길이:', salt.length);
console.log('Digest 길이:', expected.length);
console.log('검증 결과:', match ? 'MATCH (일치)' : 'MISMATCH (불일치)');

process.exitCode = match ? 0 : 2;

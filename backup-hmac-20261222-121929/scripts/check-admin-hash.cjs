const crypto = require('node:crypto');

const password = process.env.CFINDER_TEST_PASSWORD || '';
const stored = process.env.CFINDER_TEST_HASH || '';
const pepper = process.env.CFINDER_ADMIN_PASSWORD_PEPPER || '';

if (!password || !stored || Buffer.byteLength(pepper, 'utf8') < 32) {
  console.error('검증에 필요한 비밀번호, 해시, ADMIN_PASSWORD_PEPPER 환경변수가 필요합니다.');
  process.exit(1);
}

const [scheme, version, iterText, saltText, expectedText] = stored.split('$');
if (scheme !== 'pbkdf2-sha256' || version !== 'v1' || !iterText || !saltText || !expectedText) {
  console.error('해시 형식이 pbkdf2-sha256$v1 형식이 아닙니다.');
  process.exit(1);
}

const iterations = Number(iterText);
const salt = Buffer.from(saltText, 'base64url');
const expected = Buffer.from(expectedText, 'base64url');
if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000 || salt.length !== 16 || expected.length !== 32) {
  console.error('반복 횟수, Salt 또는 해시 길이가 올바르지 않습니다.');
  process.exit(1);
}

const material = Buffer.concat([
  Buffer.from(pepper, 'utf8'),
  Buffer.from([0]),
  Buffer.from(password, 'utf8')
]);
const actual = crypto.pbkdf2Sync(password.length ? material : Buffer.alloc(0), salt, iterations, 32, 'sha256');
material.fill(0);

const match = crypto.timingSafeEqual(actual, expected);
console.log('\n===== 관리자 비밀번호 해시 검증 =====');
console.log('알고리즘: PBKDF2-HMAC-SHA256');
console.log('반복 횟수:', iterations);
console.log('Salt 길이:', salt.length);
console.log('Digest 길이:', expected.length);
console.log('검증 결과:', match ? 'MATCH (일치)' : 'MISMATCH (불일치)');
process.exitCode = match ? 0 : 2;

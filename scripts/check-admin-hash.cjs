const crypto = require('node:crypto');

const password = process.env.CFINDER_TEST_PASSWORD;
const stored = process.env.CFINDER_TEST_HASH;

if (!password || !stored) {
  console.error('검증에 필요한 환경변수가 없습니다.');
  process.exit(1);
}

const [scheme, iter, salt, expected] = stored.split('$');

if (scheme !== 'pbkdf2' || !iter || !salt || !expected) {
  console.error('해시 형식이 올바르지 않습니다.');
  process.exit(1);
}

const saltBuffer = Buffer.from(salt, 'base64url');

const actual = crypto.pbkdf2Sync(
  password,
  saltBuffer,
  Number(iter),
  32,
  'sha256'
).toString('base64url');

console.log('\n===== 관리자 비밀번호 검증 =====');
console.log('알고리즘:', scheme);
console.log('반복 횟수:', iter);
console.log('Salt 길이:', saltBuffer.length);
console.log('저장된 해시 길이:', expected.length);

console.log(
  '\n검증 결과:',
  actual === expected ? 'MATCH (일치)' : 'MISMATCH (불일치)'
);
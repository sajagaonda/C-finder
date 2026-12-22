# C-Finder 관리자 로그인 수정 패키지 (HMAC-SHA256 / 최소 10자)

## 중요: 이 패키지가 해결하는 문제

기존 Cloudflare Worker에서 PBKDF2 310,000회를 `crypto.subtle.deriveBits()`로 실행하면 배포 환경에서 `NotSupportedError`가 발생합니다. Cloudflare workerd는 PBKDF2 반복 횟수 100,000회를 초과하는 호출을 거부하는 것으로 알려져 있습니다. 따라서 310,000회 PBKDF2를 그대로 사용하는 패키지는 배포된 Worker에서 다시 실패합니다.

이 패키지는 Worker에서 반복 PBKDF2를 실행하지 않고, 별도 Worker Secret을 키로 하는 HMAC-SHA256 검증을 사용합니다. HMAC는 PBKDF2/Argon2id와 동등한 느린 비밀번호 해시가 아닙니다. 따라서 다음 절충을 명확히 이해하고 사용해야 합니다.

- 최소 비밀번호 길이: 10자
- 권장: 비밀번호 관리자로 만든 무작위 16~20자 이상
- Worker Secret `ADMIN_PASSWORD_PEPPER`: 최소 32바이트 무작위 값, D1과 분리 보관
- 계정별 16바이트 난수 Salt
- IP별 로그인 실패 횟수 제한: 15분당 10회
- 세션 토큰은 원문 대신 SHA-256 해시로 D1에 저장
- HttpOnly / SameSite=Lax / HTTPS Secure 쿠키, 8시간 만료

D1 데이터만 유출된 경우 Pepper가 없으면 오프라인 비밀번호 검증이 어렵습니다. 하지만 D1과 Worker Secret이 함께 유출되면 HMAC는 빠른 연산이므로 10자 사람 선택형 비밀번호는 위험할 수 있습니다. 가능하면 무작위 비밀번호를 사용하고, Worker Secret 접근을 엄격히 제한하세요. 더 강한 전통적 비밀번호 인증이 필요하면 관리자 경로에만 Cloudflare Access를 사용하는 방안이 더 적합합니다. 학생 경로/API에는 Access를 적용하지 않으므로 학생 50명 제한과 무관합니다.

## 포함 파일

- `worker/src/admin.js`
- `scripts/create-admin.cjs`
- `scripts/check-admin-hash.cjs`
- `scripts/admin-login-rate-limit.sql`

## 적용 전 주의

1. DEV 프로젝트를 백업하세요.
2. 이 패키지는 `cfinder-dev` 원격 DB만 대상으로 적용하세요.
3. 기존 `ACCESS_CODE_SECRET`은 변경하지 않습니다.
4. `ADMIN_PASSWORD_PEPPER`는 새로 만들면 Cloudflare DEV Worker Secret과 로컬 스크립트에 같은 값을 사용해야 합니다. 기존 값이 있다면 새로 생성하지 말고 기존 값을 사용하세요.
5. Pepper를 분실하면 기존 HMAC 해시를 검증할 수 없습니다.
6. `create-admin.cjs` 실행은 기존 `users.password_hash`를 바꾸고 기존 관리자 세션을 폐기합니다. 이 스크립트가 성공하기 전까지 D1 데이터는 변경되지 않습니다.

## 1. 파일 덮어쓰기

ZIP을 프로젝트 루트에 풀어 아래 네 파일을 덮어씁니다. 기존 파일은 별도 백업하세요.

## 2. Pepper 등록 여부 확인

```powershell
npx wrangler secret list --config .\wrangler.dev.jsonc
```

목록에 `ADMIN_PASSWORD_PEPPER`가 있는지 이름만 확인합니다. Secret 원문은 조회할 수 없습니다.

이미 등록한 Pepper 값을 안전하게 보관 중이면 그 값을 사용하세요. 값이 없거나 분실했다면 새 32바이트 무작위 Pepper를 생성해 Cloudflare DEV Secret에 등록하고, 같은 값을 비밀번호 관리자에 보관하세요.

새 Pepper를 생성하는 경우:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 32
$rng.GetBytes($bytes)
$rng.Dispose()
$pepper = [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
Set-Clipboard -Value $pepper
npx wrangler secret put ADMIN_PASSWORD_PEPPER --config .\wrangler.dev.jsonc
Clear-Clipboard
```

Cloudflare secret 입력 프롬프트에 클립보드 값을 붙여넣으세요. 해당 Pepper 원문은 채팅/Git/.dev.vars에 넣지 마세요.

## 3. 로그인 제한 테이블 생성

```powershell
npx wrangler d1 execute cfinder-dev --remote --config .\wrangler.dev.jsonc --file .\scripts\admin-login-rate-limit.sql --yes
```

이 명령은 제한 테이블과 인덱스만 추가합니다. 기존 학교/계약/학생/검사 데이터는 삭제하지 않습니다.

## 4. 기존 관리자 비밀번호 갱신

다음 명령은 Cloudflare에 등록된 Pepper와 동일한 값을 로컬에서 안전하게 입력받습니다. 비밀번호 입력은 화면에 표시되지 않습니다.

```powershell
$env:CFINDER_ADMIN_ID = "admin"

$pepperSecure = Read-Host "Cloudflare DEV에 등록한 ADMIN_PASSWORD_PEPPER 입력" -AsSecureString
$pepperBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($pepperSecure)
$passSecure = Read-Host "새 관리자 비밀번호 입력 (10자 이상, 무작위 16자 이상 권장)" -AsSecureString
$passBstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($passSecure)

try {
    $env:CFINDER_ADMIN_PASSWORD_PEPPER = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pepperBstr)
    $env:CFINDER_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passBstr)

    if ([Text.Encoding]::UTF8.GetByteCount($env:CFINDER_ADMIN_PASSWORD_PEPPER) -lt 32) {
        throw "Pepper가 32바이트 미만입니다."
    }
    if ($env:CFINDER_ADMIN_PASSWORD.Length -lt 10) {
        throw "비밀번호는 10자 이상이어야 합니다."
    }

    node .\scripts\create-admin.cjs
    if ($LASTEXITCODE -ne 0) { throw "관리자 비밀번호 갱신에 실패했습니다." }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pepperBstr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passBstr)
    $pepperSecure.Dispose()
    $passSecure.Dispose()
    Remove-Item Env:CFINDER_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:CFINDER_ADMIN_PASSWORD_PEPPER -ErrorAction SilentlyContinue
}
```

이 스크립트는 기본적으로 `cfinder-dev` 원격 D1을 대상으로 합니다. 기존 관리자 계정이 있으면 `password_hash`만 변경하고 활성 세션을 폐기합니다. 계정 ID/이름/권한/상태 및 학교/계약/학생/검사 데이터는 변경하지 않습니다.

## 5. 배포 및 확인

```powershell
node --check .\worker\src\admin.js
node --check .\scripts\create-admin.cjs
node --check .\scripts\check-admin-hash.cjs
.\scripts\deploy-dev.ps1
npx wrangler tail --config .\wrangler.dev.jsonc
```

관리자 페이지에서 새 비밀번호로 로그인합니다. 기대하는 진단 로그는 다음과 같습니다.

```text
[ADMIN_LOGIN_DIAG] {
  userFound: true,
  roleOk: true,
  statusOk: true,
  passwordOk: true,
  hashScheme: 'hmac-sha256',
  hashVersion: 'v1'
}
```

## 변경하지 않는 항목

- `ACCESS_CODE_SECRET`
- 학생 학교 인증코드 HMAC 검증 및 코드 암호화
- 학생 인증 API, 학생 등록, 검사 세션, 검사 결과 및 계약 데이터 구조
- 기존 관리자 ID/권한/상태

## 절대 하지 말 것

- `ACCESS_CODE_SECRET` 변경
- D1 초기화/삭제
- 새 Pepper를 등록한 뒤 기존 값을 잃어버리는 것
- Pepper/비밀번호/해시 원문을 채팅이나 로그에 공유
- DEV 검증 전에 운영 DB에 적용

# C-Finder Cloudflare DEV 배포 순서

이 설정은 Next.js 정적 결과물(`out`)과 API Worker를 **하나의 workers.dev 주소**에서 제공합니다.
학생 인증 쿠키가 프론트엔드와 API 사이에서 same-origin으로 유지되도록 한 구성입니다.
기존 `wrangler.jsonc` 및 로컬 D1은 건드리지 않습니다.

## A. 패치 적용 및 로컬 확인

1. `C-Finder-GradeFix-Cloudflare-DEV.zip`을 프로젝트 최상위 폴더에 압축 해제합니다.
2. 같은 경로의 파일은 덮어씁니다.
3. 기존 방식대로 Next.js와 로컬 Worker를 실행합니다.
4. 중학생/고등학생 각각 학생 인증 후 첫 6문항 화면을 확인합니다.

기대 결과:
- 인증 시 1학년이면 1번 문항이 자동으로 `1학년`으로 표시됩니다.
- 1번 문항은 버튼이 아닌 고정 표시이며 변경할 수 없습니다.
- 2~6번 문항은 기존처럼 응답할 수 있습니다.
- 기존 임시 저장 데이터의 1번 응답이 달라도 인증 학년으로 자동 보정됩니다.
- 1번 응답과 인증 학년이 다르면 다음 페이지로 진행되지 않습니다.
- 최종 제출 단계의 서버 검증은 그대로 유지됩니다.

## B. Cloudflare 로그인 및 DEV D1 생성

프로젝트 최상위 폴더에서 PowerShell:

```powershell
npx wrangler login
npx wrangler d1 create cfinder-dev
```

`d1 create` 결과에 표시되는 `database_id`를 복사합니다.

`wrangler.dev.jsonc`를 열고 다음 값을 실제 ID로 교체합니다.

```jsonc
"database_id": "REPLACE_WITH_D1_DATABASE_ID"
```

이 파일은 DEV 전용입니다. 기존 `wrangler.jsonc`의 로컬 DB ID를 바꾸지 마세요.

## C. DEV DB 마이그레이션 적용

```powershell
npx wrangler d1 migrations apply cfinder-dev --remote --config .\wrangler.dev.jsonc
```

마이그레이션 0001~0006이 순서대로 적용되어야 합니다.
문항 데이터(m-v1, h-v1)도 마이그레이션에 포함되어 있습니다.

**로컬 fixture 파일(`worker/fixtures/local_*.sql`)은 원격 DEV DB에 실행하지 마세요.**
DEV 학교·계약·인증코드는 관리자 페이지에서 새로 만듭니다.

## D. Worker Secret 설정

아래 명령을 실행합니다.

```powershell
npx wrangler secret put ACCESS_CODE_SECRET --config .\wrangler.dev.jsonc
```

Wrangler가 값을 입력하라고 하면 새로 생성한 긴 임의 문자열(최소 32바이트 권장)을 입력합니다.
이 값은 인증코드 해시 및 관리자 페이지의 인증코드 암호화에 사용됩니다.

- 이 값은 GitHub에 올리지 않습니다.
- 채팅으로 공유하지 않습니다.
- 안전한 비밀번호 관리자에 보관합니다.

## E. DEV 관리자 계정 생성

새 비밀번호를 사용합니다. 이전 로컬 테스트 비밀번호를 재사용하지 마세요.

```powershell
$env:CFINDER_ADMIN_ID = "admin"
$env:CFINDER_ADMIN_PASSWORD = "여기에_새로운_12자_이상_비밀번호"
$env:CFINDER_ADMIN_NAME = "시스템 관리자"
$env:CFINDER_D1_DATABASE = "cfinder-dev"
$env:CFINDER_D1_TARGET = "remote"
$env:CFINDER_WRANGLER_CONFIG = ".\wrangler.dev.jsonc"

node .\scripts\create-admin.cjs

Remove-Item Env:CFINDER_ADMIN_PASSWORD
Remove-Item Env:CFINDER_ADMIN_ID
Remove-Item Env:CFINDER_ADMIN_NAME
Remove-Item Env:CFINDER_D1_DATABASE
Remove-Item Env:CFINDER_D1_TARGET
Remove-Item Env:CFINDER_WRANGLER_CONFIG
```

정상 실행 시 `ADMIN 계정 준비 완료` 메시지가 나옵니다.

## F. 빌드 및 DEV 배포

아래 스크립트는 TypeScript 검사 → Cloudflare용 정적 빌드 → Worker 및 정적 파일 배포를 순서대로 수행합니다.

```powershell
.\scripts\deploy-dev.ps1
```

빌드가 실패하면 배포하지 않습니다. Wrangler가 출력하는 `workers.dev` 주소를 기록합니다.

## G. 배포 후 확인

아래 주소의 `<DEV_WORKER_URL>`을 Wrangler가 출력한 실제 주소로 바꿉니다.

```powershell
Invoke-RestMethod "https://<DEV_WORKER_URL>/api/v1/health"
```

기대 결과:
- `ok: true`
- `h-v1` 문항 수 64
- `m-v1` 문항 수 64

브라우저에서 확인:
- 관리자 로그인: `https://<DEV_WORKER_URL>/admin/login/`
- 학생 인증: `https://<DEV_WORKER_URL>/assessment/enter/`

관리자 로그인 후 DEV 학교 → 계약 → 인증코드를 등록하고 가상 학생으로 중학생/고등학생 검사를 테스트합니다.

## H. 이번 DEV 배포 범위와 주의사항

- DEV D1은 로컬 D1과 분리됩니다.
- 실제 학생 개인정보는 입력하지 않습니다.
- `ACCESS_CODE_SECRET`은 Worker Secret으로만 저장합니다.
- 관리자 계정은 DEV 전용 계정입니다.
- 아직 운영(PROD) 배포가 아닙니다.
- 중복 제출/중복 차감/동시 제출 검증은 별도 체크리스트로 남겨 둡니다.

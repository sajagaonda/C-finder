# C-Finder 관리자 CRUD 개선 패키지

## 포함 파일

- `app/admin/page.tsx`
  - 학교 전체 정보 수정 모달
  - 학교 사용 중지 / 재활성화
  - 안전 조건을 만족할 때만 영구 삭제 버튼 활성화
  - 계약 수정 모달
  - 계약 기간 / 수량 / 상태 변경
  - 계약 종료일과 기존 활성 인증코드 만료일이 동일한 경우 선택적으로 함께 연장
- `app/admin/admin.module.css`
  - CRUD 모달 및 버튼 스타일
- `worker/src/admin.js`
  - 학교 수정 필드 확장
  - 학교 상태 변경 API
  - 안전한 학교 영구 삭제 API
  - 학교/계약 비활성 상태에서 신규 계약 및 인증코드 발급 차단
  - 계약 수정 시 활성 인증코드 만료일 동기화 옵션
- `worker/src/session.js`
  - 학교 사용 중지 후에도 이미 발급된 유효한 학생 세션이 이어질 수 있도록 학교 ACTIVE 조건 제거
- `worker/migrations/0007_school_deactivation_existing_sessions.sql`
  - 학교가 INACTIVE가 되어도 이미 시작된 검사는 결과 저장을 완료할 수 있도록 result_guard 조정

## 학교 삭제 정책

학교의 `status`는 기존 스키마에서 이미 `ACTIVE` / `INACTIVE`를 지원합니다.

- 사용 중지: 신규 학생 인증 및 신규 검사 시작을 차단합니다.
- 기존 진행 중 검사: 이미 발급된 세션이 유효하고 계약/인증코드 기간도 유효하면 완료할 수 있습니다.
- 영구 삭제: 먼저 학교를 INACTIVE로 변경해야 하며, 연결된 계약/학급/교사 멤버십이 하나도 없을 때만 허용합니다.
- 영구 삭제 시 감사 로그의 `school_id` 참조는 NULL로 바꿔 로그 자체는 보존합니다.
- 연결된 데이터가 있는 학교는 영구 삭제하지 않고 사용 중지 상태로 보존합니다.

DB 스키마의 학교 참조 외래 키에는 `ON DELETE CASCADE`가 없습니다. 기본 동작은 `NO ACTION`이므로 연결된 레코드가 있으면 DB가 삭제를 거부합니다.

## 계약 관리 정책

계약은 영구 삭제 버튼을 제공하지 않습니다.

- 계약 기간 수정
- 계약 수량 증액/감액(사용량보다 낮게 감액 불가)
- 상태 변경: DRAFT / ACTIVE / CLOSED / CANCELLED
- 계약을 CLOSED 또는 CANCELLED로 바꾸면 해당 계약의 학생 인증 및 기존 세션 접근이 차단될 수 있습니다. 진행 중 검사가 없는지 확인한 후 변경하세요.

계약 종료일 수정 시 체크박스가 선택되어 있으면, `valid_until`이 기존 계약 종료일과 정확히 같았던 ACTIVE 인증코드만 새 계약 종료일로 함께 변경합니다. 별도로 더 짧게 설정한 인증코드의 만료일은 그대로 둡니다.

## 로컬 테스트 적용

1. 프로젝트 최상위 폴더에서 ZIP의 파일을 덮어씁니다.
2. 아래 명령으로 로컬 D1에 신규 마이그레이션을 적용합니다.

```powershell
cd .\worker
npx wrangler d1 migrations apply cfinder-local --local --config .\wrangler.jsonc
```

3. 백엔드 실행:

```powershell
npx wrangler dev --config .\wrangler.jsonc --local
```

4. 별도 PowerShell에서 프론트엔드 실행:

```powershell
cd C:\Users\<사용자>\Documents\GitHub\C-finder
npm run dev
```

5. 관리자 페이지에서 테스트:
   - 테스트용 학교 생성
   - 학교 정보 수정
   - 학교 사용 중지
   - 기존 진행 중 검사 세션이 완료되는지 확인
   - 학교 재활성화
   - 계약 종료일 / 수량 / 상태 수정
   - 계약 종료일과 같은 날짜로 만료되는 활성 인증코드가 함께 변경되는지 확인
   - 계약/학급/교사 연결 정보가 없는 테스트 학교를 사용 중지 후 영구 삭제
   - 연결 데이터가 있는 학교는 삭제가 차단되는지 확인

## 주의

- 우선 로컬 DB에서만 테스트합니다.
- 아직 Cloudflare 원격 D1에 migration 0007을 적용하지 마세요.
- 로컬 테스트가 끝나고 결과를 확인한 다음 원격 적용과 배포를 별도로 진행합니다.
- `ACCESS_CODE_SECRET`, `ADMIN_PASSWORD_PEPPER`는 변경하지 않습니다.
- `.wrangler` 폴더는 로컬 D1 DB 파일과 실행 상태를 포함할 수 있으므로 소스코드 공유 ZIP에 넣지 않습니다.

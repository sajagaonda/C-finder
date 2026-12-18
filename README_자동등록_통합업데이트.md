# C-Finder 통합 업데이트 안내

이번 업데이트는 업로드된 최신 프로젝트를 기준으로 계약 단위 학생 자동 등록을 구현하고 관리자 계약·인증코드 관리를 보완합니다.

## 변경 파일

- `worker/migrations/0006_self_registration_policy.sql` 신규
- `worker/src/self-registration.js` 교체
- `worker/src/auth.js` 교체
- `worker/src/admin.js` 교체
- `app/admin/page.tsx` 교체
- `app/admin/admin.module.css` 교체
- `worker/fixtures/local_seed.sql` 수정
- `worker/fixtures/local_high_seed.sql` 수정
- `worker/fixtures/local_class_allocated_seed.sql` 수정
- `README_관리자통합개발.md` 갱신

학생 검사 문항, 채점, 결과 보고서, PDF, 제출 모달 파일은 변경하지 않았습니다.

## 핵심 변경

### 1. 계약 등록 즉시 학급/학생 자동 등록

`SCHOOL_POOL` 계약을 생성할 때 학생 자동 등록 정책도 함께 생성합니다.

기본값:
- 자동 등록: 허용
- 학년: 1~3학년
- 최대 반 번호: 99
- 반별 최대 학생 번호: 60

관리자 계약 화면에서 범위를 직접 지정할 수 있습니다. 기존 `SCHOOL_POOL` 계약도 마이그레이션 적용 시 1~3학년, 99반, 60번까지 허용하는 정책을 생성합니다.

학생이 인증하면 서버가 계약과 인증코드, 학교급, 공개 검사 버전, 유효기간, 잔여 수량, 정책 범위를 확인한 뒤 해당 학급이 없으면 만들고 학생 등록을 진행합니다. 이 자동 생성은 `SCHOOL_POOL` 계약에만 적용됩니다. `CLASS_ALLOCATED`는 기존 학급 배정 규칙을 유지합니다.

### 2. 관리자 계약 수정

계약 번호, 계약 연도, 계약 수량, 계약 시작일/종료일, 상태를 수정할 수 있습니다. 이미 검사가 생성된 계약은 계약 연도 변경을 차단합니다. 사용 수량보다 작은 계약 수량도 차단합니다.

계약 목록에서 자동 등록 정책을 수정할 수 있습니다.

### 3. 인증코드 재확인

새 인증코드는 기존 HMAC 해시와 AES-GCM 암호문으로 저장합니다. 로그인한 관리자만 인증코드 재확인 API를 사용할 수 있습니다. 기존 마이그레이션 이전에 발급된 코드는 암호문이 없으므로 재확인할 수 없고, 필요하면 폐기 후 새로 발급해야 합니다.

AES 키는 기존 `ACCESS_CODE_SECRET`에서 파생합니다. 기존 비밀값을 바꾸면 기존 코드 검증 및 새 암호문 복호화가 실패할 수 있으므로 유지해야 합니다.

### 4. NEIS 학교 검색

학교 관리 화면에 NEIS 학교명 검색 기능을 추가했습니다. 실제 학교 검색에는 Worker의 `NEIS_API_KEY`가 필요합니다. 가상학교는 기존처럼 직접 입력할 수 있습니다.

공식 API: https://open.neis.go.kr/hub/schoolInfo

`worker/.dev.vars`에 아래 항목을 직접 추가하세요. 실제 키를 채팅이나 GitHub에 올리지 마세요.

```text
NEIS_API_KEY="발급받은_나이스_API_인증키"
```

NEIS 키가 설정되지 않아도 가상학교 직접 등록 기능은 사용할 수 있습니다.

## 적용 순서

1. 프로젝트 최상위 폴더에서 ZIP 압축을 해제합니다.
2. `worker/.dev.vars`의 기존 `ACCESS_CODE_SECRET`을 유지하고 `NEIS_API_KEY`를 추가합니다(NEIS 검색을 쓸 경우).
3. 마이그레이션을 적용합니다.

```powershell
npx wrangler d1 migrations apply cfinder-local --local --config worker/wrangler.jsonc
```

4. Worker와 Next.js 개발 서버를 모두 종료한 뒤 다시 실행합니다.

터미널 1:
```powershell
npm run dev
```

터미널 2:
```powershell
npx wrangler dev --config worker/wrangler.jsonc
```

## 반드시 진행할 LOCAL 테스트

테스트용 계약은 `SCHOOL_POOL`로 만들고 자동 등록을 허용합니다.

1. 관리자 로그인
2. 계약 목록에서 자동 등록 허용 및 범위 확인
3. 테스트 학교에 새 계약을 만들고 자동 등록 설정을 확인
4. 해당 계약으로 인증코드 발급
5. 기존에 등록하지 않은 학년/반/번호로 학생 인증
6. 인증 성공 후 `classes`, `students`, `student_enrollments`에 행이 생성됐는지 확인
7. 검사를 완료해 계약 사용량이 정확히 1 증가하는지 확인
8. 동일 학생 재접속, 동일 번호 중복, 범위 밖 학년/반/번호, 만료 코드, 폐기 코드, 잔여 수량 0 조건을 확인
9. 관리자 인증코드 재확인 버튼으로 새 코드가 원문과 일치하는지 확인
10. 계약 수정 및 CSV/통계 화면 확인

### 학생 자동 등록 확인 SQL

```sql
SELECT
  s.school_name,
  cl.academic_year,
  cl.grade,
  cl.class_number,
  se.student_number,
  st.student_name,
  se.self_registered
FROM student_enrollments se
JOIN students st ON st.id=se.student_id
JOIN classes cl ON cl.id=se.class_id
JOIN schools s ON s.id=cl.school_id
ORDER BY se.enrolled_at DESC
LIMIT 30;
```

### 계약별 자동 등록 정책 확인 SQL

```sql
SELECT
  s.school_name,
  c.contract_number,
  e.quantity_limit,
  e.used_quantity,
  p.enabled,
  p.min_grade,
  p.max_grade,
  p.max_class_number,
  p.max_student_number
FROM contract_self_registration_policies p
JOIN contract_entitlements e ON e.id=p.entitlement_id
JOIN contracts c ON c.id=e.contract_id
JOIN schools s ON s.id=c.school_id
ORDER BY c.contract_date DESC;
```

## 검증 상태

- SQLite에서 마이그레이션 0001~0006 실행: 통과
- LOCAL fixture SQL 적용: 통과
- 자동 학급/학생 등록 SQL 흐름: SQLite 모의 테스트 통과
- Worker JS 문법 검사: 통과
- 관리자 TSX 구문 파싱: 통과(실제 React/Next 패키지가 없는 환경이라 전체 타입 검사는 미실행)
- 실제 Wrangler/D1/브라우저 통합 테스트: 사용자 LOCAL 환경에서 진행 필요

이 패키지는 LOCAL 테스트용입니다. 아직 Cloudflare DEV/운영 배포용으로 승인된 상태가 아닙니다.

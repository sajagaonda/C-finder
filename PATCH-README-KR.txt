C-Finder 학년 불일치 수정 + Cloudflare DEV 배포 준비 파일

[적용 방법]
1. ZIP 내부 폴더를 C-finder 프로젝트 최상위 폴더에 그대로 덮어쓰기/병합합니다.
2. 기존 파일을 백업하거나 Git 커밋 후 적용하는 것을 권장합니다.
3. 이번 수정은 app/assessment 경로(실제 학생용 검사 경로)에 적용했습니다.
   app/test-cfinder-* 경로는 레거시/테스트 화면이므로 수정하지 않았습니다.

[학년 검증 수정]
- Worker의 기존 세션 조회에서 이미 읽고 있던 학년(session.grade)을 bootstrap 응답에 포함합니다.
- 중학생/고등학생 첫 6문항 화면에서 1번 문항은 인증된 학년으로 자동 고정합니다.
- 기존 브라우저 임시 저장 데이터의 1번 응답도 인증된 학년으로 자동 보정합니다.
- 첫 화면을 넘기기 전 학년 일치 여부를 확인합니다.
- Worker 임시 응답 저장 API도 1번 응답을 인증 학년과 비교합니다.
- 최종 제출 서버 검증은 유지합니다.
- 새로운 DB 테이블이나 추가 DB 조회는 없습니다.

[로컬 확인]
1. 현재 사용하던 방식대로 Next.js와 Worker를 각각 실행합니다.
2. 학생 인증에서 1학년으로 입력합니다.
3. 첫 화면 1번 문항이 1학년으로 자동 표시되고 변경할 수 없는지 확인합니다.
4. 1번 문항이 1학년으로 표시된 상태에서 다음 페이지로 이동되는지 확인합니다.
5. 중학생/고등학생 각각 첫 화면 진입까지 확인합니다.
6. 가능하면 새 테스트 번호로 최종 제출까지 한 번씩 확인합니다.

[Cloudflare DEV 구성]
- wrangler.dev.jsonc는 새 DEV 전용 D1과 Worker 정적 자산 구성을 사용합니다.
- 기존 wrangler.jsonc 및 로컬 DB 설정은 수정하지 않습니다.
- 프론트엔드 정적 파일(out)과 API Worker를 같은 workers.dev origin에서 서비스합니다.
  따라서 학생 HttpOnly 쿠키가 first-party same-origin으로 유지됩니다.
- 실제 D1 생성 후 wrangler.dev.jsonc의 database_id를 교체해야 합니다.

[주의]
- LOCAL-MIDDLE-2026 / LOCAL-HIGH-2026 같은 로컬 fixture 인증코드는 DEV DB에 적용하지 마세요.
- 실제 학생 개인정보를 DEV 테스트에 사용하지 마세요.
- ACCESS_CODE_SECRET은 Cloudflare Worker Secret으로 설정하고 소스코드/깃허브에 저장하지 마세요.
- DEV와 운영(PROD) D1 데이터베이스는 반드시 분리합니다.

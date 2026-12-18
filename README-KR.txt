C-Finder Cloudflare CSS 경로 수정 파일

교체 대상:
- 프로젝트 최상위 next.config.js
- 프로젝트 scripts/deploy-dev.ps1
- 프로젝트 scripts/check-dev-deployment.ps1

적용 방법:
1. 로컬 개발 서버(npm run dev)가 켜져 있으면 Ctrl+C로 종료합니다.
2. ZIP을 프로젝트 최상위 폴더에 압축 해제하고 파일 덮어쓰기를 선택합니다.
3. PowerShell 현재 위치가 C-Finder 프로젝트 최상위인지 확인합니다.
4. 다음 명령으로 배포합니다:
   .\scripts\deploy-dev.ps1
5. 배포 완료 후 다음 명령으로 실제 CSS 및 API 상태를 확인합니다:
   .\scripts\check-dev-deployment.ps1

변경 사항:
- CFINDER_CLOUDFLARE_BUILD=true 플래그를 사용해 Cloudflare 빌드에서는 basePath를 명시적으로 빈 값으로 설정합니다.
- GitHub Pages 기본 경로 /C-finder는 Cloudflare 빌드가 아닐 때 기존대로 유지합니다.
- 배포 전 .next와 out을 삭제해 오래된 산출물이 섞이지 않도록 합니다.
- 빌드된 HTML에 /C-finder/_next 경로가 남아 있거나 CSS 파일이 실제로 없으면 배포를 중단합니다.
- 진단 스크립트는 메인 페이지와 학생 인증 페이지 각각의 CSS 응답 및 health API를 확인합니다.

주의:
- ACCESS_CODE_SECRET은 기존 값을 유지합니다. 재생성하거나 변경하지 마세요.
- D1 데이터베이스 및 마이그레이션은 변경하지 않습니다.
- .next 및 out은 자동 생성 빌드 폴더입니다. 사용자 소스 파일이나 DB 데이터가 아닙니다.

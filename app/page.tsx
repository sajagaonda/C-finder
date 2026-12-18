import StudentEntryPage from './assessment/enter/page'

// 서비스 루트 주소(/)에서도 학생 인증 화면을 바로 표시합니다.
// 기존 학교급 선택/레거시 테스트 시작 화면은 더 이상 메인 화면으로 노출하지 않습니다.
export default function HomePage() {
  return <StudentEntryPage />
}

export default function ProtectedAssessmentEntryPage() {
  return (
    <main style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 24,
      background: '#f7f8fb',
      fontFamily: 'Pretendard, -apple-system, BlinkMacSystemFont, sans-serif'
    }}>
      <section style={{
        width: 'min(100%, 560px)',
        padding: '36px 28px',
        border: '1px solid #edf0f5',
        borderRadius: 18,
        background: '#fff',
        textAlign: 'center'
      }}>
        <p style={{ color: '#5777e9', fontWeight: 700, letterSpacing: 1 }}>C-FINDER</p>
        <h1 style={{ color: '#283244', fontSize: 24 }}>학생 인증이 확인되었습니다.</h1>
        <p style={{ color: '#7a8290', lineHeight: 1.7 }}>
          이 경로에는 다음 개발 단계에서 고등학생 진단검사 문항 화면을 연결합니다.
          현재는 정식 검사 경로의 세션 보호 동작을 확인하기 위한 임시 화면입니다.
        </p>
      </section>
    </main>
  )
}

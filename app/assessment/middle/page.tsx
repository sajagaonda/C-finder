'use client'

import { useRouter } from 'next/navigation'
import styles from './start.module.css'

export default function MiddleAssessmentStartPage() {
  const router = useRouter()

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.brandMark}>C</div>
        <p className={styles.eyebrow}>CAREER DISCOVERY</p>
        <h1 className={styles.title}>중학생 진로 진단검사</h1>
        <p className={styles.description}>
          자신의 생각과 관심에 따라 각 문항에 솔직하게 답해 주세요.
          <br />
          정답은 없으니 평소 자신의 모습과 가장 가까운 답을 선택하면 됩니다.
        </p>

        <div className={styles.infoBox}>
          <div className={styles.infoRow}>
            <span>검사 대상</span>
            <strong>중학생</strong>
          </div>
          <div className={styles.infoRow}>
            <span>검사 문항</span>
            <strong>64문항</strong>
          </div>
          {/* <div className={styles.infoRow}>
            <span>응답 저장</span>
            <strong>다음 페이지 이동 시 서버 저장</strong>
          </div> */}
        </div>

        <button
          type="button"
          className={styles.startButton}
          onClick={() => router.push('/assessment/middle/question/')}
        >
          진단검사 시작하기
        </button>

        <p className={styles.footnote}>
          이미 진행한 검사가 있다면 저장된 응답부터 이어서 진행합니다.
        </p>
      </section>
    </main>
  )
}

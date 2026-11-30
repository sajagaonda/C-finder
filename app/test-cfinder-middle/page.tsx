'use client'

import styles from './start.module.css'

import { useRouter } from 'next/navigation'

const TestCFinderMiddlePage = () => {
  const router = useRouter()

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <span className={styles.badge}>
          체험용
        </span>

        <h1 className={styles.title}>
          C-finder(씨파인더) 검사
        </h1>

        <h2 className={styles.schoolType}>
          중학생용
        </h2>

        <p className={styles.description}>
          C-finder 진단검사를 체험할 수 있는 페이지입니다.
          <br />
          체험 결과는 정식 검사 기록에 저장되지 않습니다.
        </p>

        <button
          type="button"
          className={styles.startButton}
          onClick={() => router.push('/test-cfinder-middle/question')}
        >
          시작하기
        </button>
      </section>
    </main>
  )
}

export default TestCFinderMiddlePage
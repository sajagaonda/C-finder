'use client'

import styles from './complete.module.css'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

const STORAGE_KEY = 'cfinderMiddleTrial'

const TestCFinderMiddleCompletePage = () => {
  const router = useRouter()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const raw = sessionStorage.getItem(STORAGE_KEY)

    // 질문 화면을 거치지 않고 complete에 직접 접근한 경우
    if (!raw) {
      router.replace('/test-cfinder-middle')
      return
    }

    setReady(true)
  }, [router])

  const handleShowResult = () => {
    router.push('/test-cfinder-middle/result')
  }

  const handleRetry = () => {
    sessionStorage.removeItem(STORAGE_KEY)
    router.push('/test-cfinder-middle')
  }

  if (!ready) {
    return null
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <span className={styles.badge}>
          체험 완료
        </span>

        <h1 className={styles.title}>
          C-finder 검사를 완료했습니다
        </h1>

        <p className={styles.description}>
          체험용 검사가 완료되었습니다.
          <br />
          입력한 내용은 정식 검사 기록과 DB에 저장되지 않습니다.
        </p>

        <button
          type="button"
          className={styles.resultButton}
          onClick={handleShowResult}
        >
          결과 확인하기
        </button>

        <button
          type="button"
          className={styles.retryButton}
          onClick={handleRetry}
        >
          다시 체험하기
        </button>
      </section>
    </main>
  )
}

export default TestCFinderMiddleCompletePage
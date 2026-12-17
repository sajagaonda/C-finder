'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from './complete.module.css'
import {
  ApiClientError,
  getAssessmentErrorMessage,
  getAssessmentResponses,
} from '../../../../lib/api/client'

export default function MiddleAssessmentCompletePage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function verifySavedResponses() {
      try {
        const response = await getAssessmentResponses()
        if (cancelled) return

        const complete = response.questionCount === 64 &&
          response.answers.length === 64 &&
          response.answers.every(answer => Number.isInteger(answer))

        if (!complete) {
          router.replace('/assessment/middle/question/')
          return
        }

        setReady(true)
      } catch (reason) {
        if (cancelled) return

        if (reason instanceof ApiClientError && (reason.status === 401 || reason.status === 403)) {
          window.location.replace('/assessment/enter/')
          return
        }

        setError(getAssessmentErrorMessage(reason))
      }
    }

    verifySavedResponses()
    return () => { cancelled = true }
  }, [router])

  if (error) {
    return (
      <main className={styles.page}>
        <section className={styles.card}>
          <h1 className={styles.title}>저장 상태를 확인할 수 없습니다.</h1>
          <p className={styles.description}>{error}</p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => router.replace('/assessment/middle/question/')}
          >
            검사 화면으로 돌아가기
          </button>
        </section>
      </main>
    )
  }

  if (!ready) {
    return (
      <main className={styles.page} aria-live="polite">
        <section className={styles.card}>
          <p className={styles.description}>저장된 응답을 확인하고 있습니다.</p>
        </section>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.checkIcon} aria-hidden="true">✓</div>
        <p className={styles.eyebrow}>C-FINDER</p>
        <h1 className={styles.title}>64문항 응답이 저장되었습니다.</h1>
        <p className={styles.description}>
          모든 문항의 응답이 서버에 임시 저장되었습니다.
          <br />
          검사 결과 분석과 최종 완료 처리는 다음 개발 단계에서 연결됩니다.
        </p>

        <div className={styles.notice}>
          <strong>현재 개발 단계 안내</strong>
          <p>
            지금은 인증, 문항 응답, 응답 임시 저장까지 확인하는 단계입니다.
            결과 산출 및 검사 이용 수량 차감은 아직 실행되지 않습니다.
          </p>
        </div>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => router.push('/assessment/middle/')}
        >
          검사 시작 화면으로
        </button>
      </section>
    </main>
  )
}

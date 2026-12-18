'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from './complete.module.css'
import { ApiClientError, getAssessmentResponses, submitFinalAssessment, getAssessmentErrorMessage } from '../../../../lib/api/client'
import type { AssessmentResponsesResponse } from '../../../../lib/assessment/types'

export default function CompletePage() {
  const router = useRouter()
  const [draft, setDraft] = useState<AssessmentResponsesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    let active = true
    getAssessmentResponses().then(data => {
      if (!active) return
      if (data.answers.length !== 64 || !data.answers.every(Number.isInteger)) {
        router.replace('/assessment/middle/question/')
        return
      }
      setDraft(data)
    }).catch(e => {
      if (!active) return
      if (e instanceof ApiClientError && e.status === 401) router.replace('/assessment/enter/')
      else setError(getAssessmentErrorMessage(e))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [router])

  useEffect(() => {
    if (!confirmOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setConfirmOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [confirmOpen, saving])

  async function submit() {
    if (!draft || saving) return
    setSaving(true)
    setError('')
    try {
      await submitFinalAssessment({ assessmentId: draft.assessmentId, answers: draft.answers, expectedRevision: draft.revision })
      window.location.replace('/assessment/middle/result/')
    } catch (e) {
      if (e instanceof ApiClientError && e.code === 'ALREADY_COMPLETED') {
        window.location.replace('/assessment/middle/result/')
      } else {
        setError(getAssessmentErrorMessage(e))
        setSaving(false)
        setConfirmOpen(false)
      }
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-busy={loading || saving}>
        <div className={styles.checkIcon} aria-hidden="true">✓</div>
        <h1 className={styles.title}>{loading ? '저장된 응답을 확인하고 있습니다.' : '검사 최종 제출'}</h1>
        <p className={styles.description}>저장된 64문항의 응답을 최종 제출하면 서버에서 채점하고 결과를 저장합니다.</p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button type="button" className={styles.primaryButton} disabled={!draft || loading || saving} onClick={() => setConfirmOpen(true)}>
          최종 제출 및 결과 보기
        </button>
        <button type="button" className={styles.secondaryButton} disabled={saving} onClick={() => router.push('/assessment/middle/question/')}>
          응답 확인 및 수정
        </button>
      </section>

      {confirmOpen && (
        <div className={styles.modalBackdrop} onMouseDown={event => { if (event.target === event.currentTarget && !saving) setConfirmOpen(false) }}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="final-submit-title"
            aria-describedby="final-submit-description"
          >
            <div className={styles.modalIcon} aria-hidden="true">!</div>
            <h2 id="final-submit-title" className={styles.modalTitle}>검사를 최종 제출할까요?</h2>
            <p id="final-submit-description" className={styles.modalDescription}>
              제출 후에는 응답을 수정할 수 없습니다.<br />모든 응답을 확인한 뒤 제출해 주세요.
            </p>
            <div className={styles.modalActions}>
              <button type="button" className={styles.modalCancel} disabled={saving} onClick={() => setConfirmOpen(false)}>
                돌아가기
              </button>
              <button type="button" className={styles.modalConfirm} disabled={saving} onClick={submit}>
                {saving ? '채점 및 결과 저장 중...' : '최종 제출하기'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

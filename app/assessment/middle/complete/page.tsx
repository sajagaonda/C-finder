'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from './complete.module.css'
import { ApiClientError, getAssessmentResponses, submitFinalAssessment, getAssessmentErrorMessage } from '../../../../lib/api/client'
import type { AssessmentResponsesResponse } from '../../../../lib/assessment/types'

export default function CompletePage() {
  const router = useRouter()
  const [draft, setDraft] = useState<AssessmentResponsesResponse|null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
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
    return () => { active=false }
  }, [router])
  async function submit() {
    if (!draft || saving) return
    if (!window.confirm('최종 제출 후 응답을 수정할 수 없습니다. 제출하시겠습니까?')) return
    setSaving(true); setError('')
    try {
      await submitFinalAssessment({assessmentId:draft.assessmentId, answers:draft.answers, expectedRevision:draft.revision})
      window.location.replace('/assessment/middle/result/')
    } catch(e) {
      if (e instanceof ApiClientError && e.code === 'ALREADY_COMPLETED') window.location.replace('/assessment/middle/result/')
      else setError(getAssessmentErrorMessage(e))
    } finally {setSaving(false)}
  }
  return <main className={styles.page}><section className={styles.card}>
    <div className={styles.checkIcon}>✓</div>
    <h1 className={styles.title}>{loading ? '저장된 응답을 확인하고 있습니다.' : '검사 최종 제출'}</h1>
    <p className={styles.description}>기존에 저장한 64문항을 최종 제출하면 서버에서 채점하고 결과를 저장합니다.</p>
    {error && <p role="alert" className={styles.description}>{error}</p>}
    <button type="button" className={styles.primaryButton} disabled={!draft || saving} onClick={submit}>{saving?'채점 중...':'최종 제출 및 결과 보기'}</button>
    <button type="button" className={styles.secondaryButton} disabled={saving} onClick={()=>router.push('/assessment/middle/question/')}>응답 확인 및 수정</button>
  </section></main>
}

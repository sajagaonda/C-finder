'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { CSSProperties, ReactNode } from 'react'
import { ApiClientError, getStudentSession } from '../../lib/api/client'
import { clearStudentEntrySession } from '../../lib/assessment/storage'
import type { SchoolType } from '../../lib/assessment/types'

type Props = {
  expectedSchoolType: SchoolType
  children: ReactNode
}

type GuardState = 'checking' | 'ready' | 'error'

export default function StudentSessionGuard({ expectedSchoolType, children }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const [completed, setCompleted] = useState(false)
  const [state, setState] = useState<GuardState>('checking')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false

    setState('checking')

    getStudentSession()
      .then(session => {
        if (cancelled) return

        if (session.schoolType !== expectedSchoolType) {
          const correctPath = session.schoolType === 'MIDDLE'
            ? '/assessment/middle/'
            : '/assessment/high/'
          router.replace(session.status === 'COMPLETED' ? `${correctPath}result/` : correctPath)
          return
        }

        setCompleted(session.status === 'COMPLETED')
        setState('ready')
      })
      .catch(error => {
        if (cancelled) return

        if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
          clearStudentEntrySession()
          router.replace('/assessment/enter/')
          return
        }

        setState('error')
      })

    return () => {
      cancelled = true
    }
  }, [expectedSchoolType, retryCount, router])

  const resultPath = expectedSchoolType === 'MIDDLE' ? '/assessment/middle/result/' : '/assessment/high/result/'
  const onResult = pathname?.replace(/\/+$/, '') === resultPath.replace(/\/+$/, '')
  useEffect(() => {
    if (state === 'ready' && completed && !onResult) router.replace(resultPath)
  }, [state, completed, onResult, resultPath, router])

  if (state === 'ready' && (!completed || onResult)) return <>{children}</>

  if (state === 'error') {
    return (
      <main style={styles.page}>
        <section style={styles.card}>
          <h1 style={styles.title}>인증 상태를 확인할 수 없습니다.</h1>
          <p style={styles.description}>
            인증 서버 연결 상태를 확인한 뒤 다시 시도해 주세요.
          </p>
          <button style={styles.button} onClick={() => setRetryCount(value => value + 1)}>
            다시 확인하기
          </button>
        </section>
      </main>
    )
  }

  return (
    <main style={styles.page} aria-live="polite">
      <section style={styles.card}>
        <div style={styles.spinner} aria-hidden="true" />
        <p style={styles.description}>학생 인증 상태를 확인하고 있습니다.</p>
      </section>
    </main>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: 24,
    background: '#f7f8fb',
    fontFamily: 'Pretendard, -apple-system, BlinkMacSystemFont, sans-serif',
  },
  card: {
    width: 'min(100%, 460px)',
    padding: '36px 28px',
    border: '1px solid #edf0f5',
    borderRadius: 18,
    background: '#fff',
    textAlign: 'center',
    boxShadow: '0 12px 36px rgba(30, 45, 75, 0.06)',
  },
  title: { margin: '0 0 10px', color: '#283244', fontSize: 20, fontWeight: 750 },
  description: { margin: 0, color: '#7a8290', fontSize: 14, lineHeight: 1.7 },
  button: {
    width: '100%',
    marginTop: 22,
    padding: '14px 18px',
    border: 0,
    borderRadius: 10,
    background: '#5777e9',
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer',
  },
  spinner: {
    width: 28,
    height: 28,
    margin: '0 auto 18px',
    border: '3px solid #e7ebf4',
    borderTopColor: '#5777e9',
    borderRadius: '50%',
    animation: 'cfinder-spin 0.8s linear infinite',
  },
}

'use client'

import { FormEvent, useState } from 'react'
import styles from './page.module.css'
import { postStudentEntry, getStudentEntryErrorMessage, logoutStudent } from '../../../lib/api/client'
import type {
  StudentEnterRequest,
  StudentEnterResponse,
  StudentEntryFieldErrors,
} from '../../../lib/assessment/types'
import { clearStudentEntrySession, saveStudentEntrySession } from '../../../lib/assessment/storage'
import { validateStudentEntry } from '../../../lib/assessment/validation'

type FormState = {
  accessCode: string
  studentName: string
  grade: string
  classNumber: string
  studentNumber: string
}

const initialForm: FormState = {
  accessCode: '',
  studentName: '',
  grade: '',
  classNumber: '',
  studentNumber: '',
}

function schoolTypeLabel(value: string) {
  if (value === 'MIDDLE') return '중학생'
  if (value === 'HIGH') return '고등학생'
  return value
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export default function StudentEntryPage() {
  const [form, setForm] = useState<FormState>(initialForm)
  const [fieldErrors, setFieldErrors] = useState<StudentEntryFieldErrors>({})
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<StudentEnterResponse | null>(null)

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(current => ({ ...current, [key]: value }))
    setFieldErrors(current => ({ ...current, [key]: undefined }))
    setErrorMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')

    const validation = validateStudentEntry(form)
    setFieldErrors(validation.errors)

    if (!validation.value) return

    setIsSubmitting(true)
    try {
      const response = await postStudentEntry(validation.value as StudentEnterRequest)
      saveStudentEntrySession(response)
      setResult(response)
    } catch (error) {
      setErrorMessage(getStudentEntryErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleReset() {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await logoutStudent()
      clearStudentEntrySession()
      setResult(null)
      setForm(initialForm)
      setFieldErrors({})
      setErrorMessage('')
    } catch (error) {
      window.alert(getStudentEntryErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleGoToAssessment() {
    if (!result) return

    const targetPath = result.schoolType === 'MIDDLE'
      ? '/assessment/middle/'
      : '/assessment/high/'

    window.location.assign(targetPath)
  }

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="page-title">
        <header className={styles.header}>
          <div className={styles.brand} aria-label="C-Finder">
            <span className={styles.brandMark}>C</span>
            <span className={styles.brandName}>C-Finder</span>
          </div>
          <span className={styles.eyebrow}>CAREER DISCOVERY</span>
          <h1 id="page-title" className={styles.title}>
            {result ? '인증이 완료되었습니다' : '진단검사 시작하기'}
          </h1>
          <p className={styles.description}>
            {result
              ? '학생 정보가 확인되었습니다. 아래 내용을 확인해 주세요.'
              : '학교에서 안내받은 인증코드와 학생 정보를 입력해 주세요.'}
          </p>
        </header>

        {result ? (
          <div className={styles.successPanel} role="status" aria-live="polite">
            <div className={styles.successIcon} aria-hidden="true">✓</div>
            <h2 className={styles.successTitle}>학생 인증 성공</h2>
            <p className={styles.successDescription}>
              검사 이용 권한이 확인되었고, 검사 세션이 발급되었습니다.
            </p>

            <dl className={styles.detailList}>
              <div className={styles.detailRow}>
                <dt>학교</dt>
                <dd>{result.schoolName}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>학생 이름</dt>
                <dd>{result.studentName}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>검사 대상</dt>
                <dd>{schoolTypeLabel(result.schoolType)}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>학년도</dt>
                <dd>{result.academicYear}학년도</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>학생 정보</dt>
                <dd>{result.grade}학년 {result.classNumber}반 {result.studentNumber}번</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>검사 문항</dt>
                <dd>{result.questionCount}문항</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>세션 만료</dt>
                <dd>{formatDate(result.expiresAt)}</dd>
              </div>
            </dl>

            <div className={styles.nextStepNotice}>
              <strong>다음 단계</strong>
              <span>
                학생 인증이 완료되었습니다. 아래 버튼을 눌러
                {result.schoolType === 'MIDDLE' ? ' 중학생' : ' 고등학생'} 정식 검사 페이지로 이동해 주세요.
                모든 문항에 응답한 뒤 최종 제출하면 검사 결과를 확인하고 PDF 보고서를 다운로드할 수 있습니다.
              </span>
            </div>

            <button
              type="button"
              className={styles.submitButton}
              onClick={handleGoToAssessment}
              disabled={isSubmitting}
            >
              {result.schoolType === 'MIDDLE'
                ? '중학생 진단검사 하러 가기'
                : '고등학생 진단검사 하러 가기'}
            </button>

            <button type="button" className={styles.secondaryButton} onClick={handleReset} disabled={isSubmitting}>
              다른 학생 정보로 다시 인증하기
            </button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="accessCode">
                학교 인증코드 <span className={styles.required}>필수</span>
              </label>
              <input
                id="accessCode"
                name="accessCode"
                className={`${styles.input} ${fieldErrors.accessCode ? styles.inputError : ''}`}
                type="text"
                value={form.accessCode}
                onChange={event => updateField('accessCode', event.target.value)}
                placeholder="학교에서 안내받은 인증코드를 입력해 주세요"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={128}
                aria-invalid={Boolean(fieldErrors.accessCode)}
                aria-describedby={fieldErrors.accessCode ? 'accessCode-error' : 'accessCode-help'}
                disabled={isSubmitting}
              />
              {fieldErrors.accessCode ? (
                <p id="accessCode-error" className={styles.fieldError}>{fieldErrors.accessCode}</p>
              ) : (
                <p id="accessCode-help" className={styles.helperText}>
                  인증코드는 학교에서 전달받은 내용을 그대로 입력해 주세요.
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="studentName">
                학생 이름 <span className={styles.required}>필수</span>
              </label>
              <input
                id="studentName"
                name="studentName"
                className={`${styles.input} ${fieldErrors.studentName ? styles.inputError : ''}`}
                type="text"
                value={form.studentName}
                onChange={event => updateField('studentName', event.target.value)}
                placeholder="학생 이름을 입력해 주세요"
                autoComplete="name"
                maxLength={50}
                aria-invalid={Boolean(fieldErrors.studentName)}
                aria-describedby={fieldErrors.studentName ? 'studentName-error' : 'studentName-help'}
                disabled={isSubmitting}
              />
              {fieldErrors.studentName ? (
                <p id="studentName-error" className={styles.fieldError}>{fieldErrors.studentName}</p>
              ) : (
                <p id="studentName-help" className={styles.helperText}>
                  결과 보고서와 PDF에 표시할 이름을 입력해 주세요.
                </p>
              )}
            </div>

            <div className={styles.studentFields}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="grade">
                  학년 <span className={styles.required}>필수</span>
                </label>
                <select
                  id="grade"
                  name="grade"
                  className={`${styles.input} ${styles.select} ${fieldErrors.grade ? styles.inputError : ''}`}
                  value={form.grade}
                  onChange={event => updateField('grade', event.target.value)}
                  aria-invalid={Boolean(fieldErrors.grade)}
                  aria-describedby={fieldErrors.grade ? 'grade-error' : undefined}
                  disabled={isSubmitting}
                >
                  <option value="">학년 선택</option>
                  <option value="1">1학년</option>
                  <option value="2">2학년</option>
                  <option value="3">3학년</option>
                </select>
                {fieldErrors.grade && <p id="grade-error" className={styles.fieldError}>{fieldErrors.grade}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="classNumber">
                  반 <span className={styles.required}>필수</span>
                </label>
                <input
                  id="classNumber"
                  name="classNumber"
                  className={`${styles.input} ${fieldErrors.classNumber ? styles.inputError : ''}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  value={form.classNumber}
                  onChange={event => updateField('classNumber', event.target.value)}
                  placeholder="예: 1"
                  aria-invalid={Boolean(fieldErrors.classNumber)}
                  aria-describedby={fieldErrors.classNumber ? 'classNumber-error' : undefined}
                  disabled={isSubmitting}
                />
                {fieldErrors.classNumber && <p id="classNumber-error" className={styles.fieldError}>{fieldErrors.classNumber}</p>}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="studentNumber">
                  번호 <span className={styles.required}>필수</span>
                </label>
                <input
                  id="studentNumber"
                  name="studentNumber"
                  className={`${styles.input} ${fieldErrors.studentNumber ? styles.inputError : ''}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  value={form.studentNumber}
                  onChange={event => updateField('studentNumber', event.target.value)}
                  placeholder="예: 1"
                  aria-invalid={Boolean(fieldErrors.studentNumber)}
                  aria-describedby={fieldErrors.studentNumber ? 'studentNumber-error' : undefined}
                  disabled={isSubmitting}
                />
                {fieldErrors.studentNumber && <p id="studentNumber-error" className={styles.fieldError}>{fieldErrors.studentNumber}</p>}
              </div>
            </div>

            {errorMessage && (
              <div className={styles.errorBanner} role="alert">
                <strong>인증할 수 없습니다.</strong>
                <span>{errorMessage}</span>
              </div>
            )}

            <button className={styles.submitButton} type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <span className={styles.spinner} aria-hidden="true" />
                  인증 정보를 확인하고 있습니다
                </>
              ) : (
                '학생 정보 인증하기'
              )}
            </button>

            <p className={styles.privacyNote}>
              입력한 이름은 검사 결과 보고서와 PDF에 표시되며, 학년·반·번호는 검사 대상 확인에 사용됩니다.
              이름은 학생 본인 여부를 단독으로 확인하는 인증 수단은 아닙니다.
            </p>
          </form>
        )}

        <footer className={styles.footer}>
          <span>문제가 있나요?</span>
          <span>학교 담당 선생님께 인증 정보를 확인해 주세요.</span>
        </footer>
      </section>
    </main>
  )
}

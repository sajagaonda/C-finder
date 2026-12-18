'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import styles from './question.module.css'
import mainStyles from './mainQuestion.module.css'
import FirstSix from './FirstSix'
import ProgressBar from './ProgressBar'
import {
  ApiClientError,
  getAssessmentBootstrap,
  getAssessmentErrorMessage,
  submitFinalAssessment,
} from '../../../../lib/api/client'
import {
  readMiddleAssessmentLocalDraft,
  saveMiddleAssessmentLocalDraft,
} from '../../../../lib/assessment/storage'
import type {
  AssessmentAnswer,
  AssessmentBootstrapResponse,
  AssessmentQuestion,
} from '../../../../lib/assessment/types'

const QUESTIONS_PER_PAGE = 6

export default function MiddleAssessmentQuestionPage() {
  const router = useRouter()
  const [bootstrap, setBootstrap] = useState<AssessmentBootstrapResponse | null>(null)
  const [answers, setAnswers] = useState<AssessmentAnswer[]>([])
  const [currentPage, setCurrentPage] = useState(0)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadAssessment() {
      setLoading(true)
      setLoadError('')

      try {
        const data = await getAssessmentBootstrap()
        if (cancelled) return

        if (
          data.assessment.schoolType !== 'MIDDLE' ||
          !Number.isInteger(data.assessment.grade) ||
          data.assessment.grade < 1 ||
          data.assessment.grade > 3 ||
          data.assessment.questionCount !== 64 ||
          data.questions.length !== 64
        ) {
          throw new Error('중학생 검사 문항 구성이 올바르지 않습니다.')
        }

        const local = readMiddleAssessmentLocalDraft(data.assessment.assessmentId)
        const serverUpdatedAt = data.draft.updatedAt
          ? Date.parse(data.draft.updatedAt)
          : 0
        const localUpdatedAt = local ? Date.parse(local.savedAt) : 0
        const localAnswersValid = Boolean(
          local &&
          local.answers.every((answer, index) => {
            if (answer === null) return true
            const question = data.questions[index]
            return Number.isInteger(answer) &&
              answer >= question.minValue &&
              answer <= question.maxValue
          }) &&
          new Set(local?.answers.slice(3, 6).filter(value => value !== null)).size ===
            local?.answers.slice(3, 6).filter(value => value !== null).length
        )
        const useLocal = Boolean(
          local &&
          localAnswersValid &&
          local.revision === data.draft.revision &&
          localUpdatedAt > serverUpdatedAt
        )

        setBootstrap(data)

        // Q1 is not an independent answer: it must always match the grade
        // already verified during student entry. Normalize old local drafts too.
        const restoredAnswers = [...(useLocal ? local!.answers : data.draft.answers)]
        restoredAnswers[0] = data.assessment.grade
        setAnswers(restoredAnswers)
        setCurrentPage(useLocal ? local!.currentPage : data.draft.currentPage)
        setRevision(data.draft.revision)
      } catch (error) {
        if (cancelled) return

        if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
          window.location.replace('/assessment/enter/')
          return
        }

        setLoadError(
          error instanceof Error && error.message
            ? error.message
            : getAssessmentErrorMessage(error)
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAssessment()
    return () => { cancelled = true }
  }, [retryCount])

  const questions = bootstrap?.questions ?? []
  const assessmentId = bootstrap?.assessment.assessmentId ?? ''
  const authenticatedGrade = bootstrap?.assessment.grade ?? null

  useEffect(() => {
    if (!assessmentId || answers.length !== 64) return

    saveMiddleAssessmentLocalDraft({
      assessmentId,
      answers,
      currentPage,
      revision,
      savedAt: new Date().toISOString(),
    })
  }, [assessmentId, answers, currentPage, revision])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [currentPage])

  const pageCount = Math.ceil(questions.length / QUESTIONS_PER_PAGE)
  const currentQuestions = useMemo(
    () => questions.slice(
      currentPage * QUESTIONS_PER_PAGE,
      (currentPage + 1) * QUESTIONS_PER_PAGE
    ),
    [questions, currentPage]
  )

  const responseMap = useMemo(() => {
    const map: Record<number, number> = {}
    answers.forEach((value, index) => {
      if (value !== null && value !== undefined) map[index + 1] = value
    })
    return map
  }, [answers])

  const answeredCount = answers.filter(value => value !== null && value !== undefined).length
  const progress = questions.length
    ? Math.round((answeredCount / questions.length) * 100)
    : 0

  const allCurrentAnswered = currentQuestions.length > 0 &&
    currentQuestions.every(question => answers[question.number - 1] !== null)

  const updateAnswer = (questionNumber: number, value: number) => {
    const question = questions[questionNumber - 1]
    if (
      questionNumber === 1 ||
      !question ||
      value < question.minValue ||
      value > question.maxValue
    ) return

    setAnswers(previous => {
      const next = [...previous]
      next[questionNumber - 1] = value
      return next
    })
    setSaveError('')
  }

  const handleNextPage = async () => {
    if (!allCurrentAnswered || saving) return

    if (currentPage === 0 && authenticatedGrade !== null && answers[0] !== authenticatedGrade) {
      setAnswers(previous => {
        const next = [...previous]
        next[0] = authenticatedGrade
        return next
      })
      setSaveError(`1번 문항의 학년을 인증 시 입력한 ${authenticatedGrade}학년으로 맞췄습니다. 확인 후 다시 다음으로 진행해 주세요.`)
      return
    }

    const nextPage = currentPage + 1
    if (nextPage >= pageCount) return

    if (!saveMiddleAssessmentLocalDraft({ assessmentId, answers, currentPage: nextPage, revision, savedAt: new Date().toISOString() })) {
      setSaveError("브라우저 임시 저장을 사용할 수 없습니다. 저장 설정을 확인해 주세요.")
      return
    }
    setCurrentPage(nextPage)
  }

  const handleFinish = () => {
    if (
      !assessmentId ||
      !allCurrentAnswered ||
      saving ||
      answers.length !== 64 ||
      answers.some(answer => answer === null) ||
      authenticatedGrade === null ||
      answers[0] !== authenticatedGrade
    ) return
    setSubmitConfirmOpen(true)
  }

  const handleConfirmSubmit = async () => {
    if (
      !assessmentId ||
      !allCurrentAnswered ||
      saving ||
      answers.length !== 64 ||
      answers.some(answer => answer === null) ||
      authenticatedGrade === null ||
      answers[0] !== authenticatedGrade
    ) return
    setSubmitConfirmOpen(false)
    setSaving(true)
    setSaveError('')
    try {
      await submitFinalAssessment({ assessmentId, answers, expectedRevision: revision })
      // Full navigation refreshes the session guard after completion.
      window.location.replace('/assessment/middle/result/')
    } catch (error) {
      if (error instanceof ApiClientError && (error.status === 401 || error.status === 403)) {
        window.location.replace('/assessment/enter/')
        return
      }
      if (error instanceof ApiClientError && error.code === 'ALREADY_COMPLETED') {
        window.location.replace('/assessment/middle/result/')
        return
      }
      setSaveError(getAssessmentErrorMessage(error))
    } finally { setSaving(false) }
  }

  const handlePreviousPage = () => {
    if (currentPage > 0 && !saving) {
      setSaveError('')
      setCurrentPage(previous => previous - 1)
    }
  }

  if (loading) {
    return (
      <main className={styles.loadingPage} aria-live="polite">
        <section className={styles.messageCard}>
          <p className={styles.messageText}>검사 문항과 저장된 응답을 불러오고 있습니다.</p>
        </section>
      </main>
    )
  }

  if (loadError || !bootstrap) {
    return (
      <main className={styles.errorPage}>
        <section className={styles.messageCard}>
          <h1 className={styles.messageTitle}>검사를 불러오지 못했습니다.</h1>
          <p className={styles.messageText}>{loadError || '잠시 후 다시 시도해 주세요.'}</p>
          <button
            type="button"
            className={styles.retryButton}
            onClick={() => setRetryCount(value => value + 1)}
          >
            다시 불러오기
          </button>
        </section>
      </main>
    )
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.headerTitle}>C-Finder 중학생 진단검사</h1>
        <button
          type="button"
          className={styles.exitButton}
          aria-label="검사 나가기"
          onClick={() => setExitOpen(true)}
        >
          ×
        </button>
      </header>

      <section className={styles.progressArea}>
        <ProgressBar progress={progress} />
        <p className={styles.pageNumber}>
          {currentPage + 1} / {pageCount} 페이지 · {answeredCount}/{questions.length}문항 응답
        </p>
      </section>

      <section className={styles.questionList}>
        {currentPage === 0 ? (
          <div className={styles.preQuestionCard}>
            <FirstSix
              questions={currentQuestions.map(question => ({
                qitemNo: question.number,
                question: question.text,
              }))}
              responses={responseMap}
              authenticatedGrade={bootstrap.assessment.grade}
              onChange={updateAnswer}
              onNext={handleNextPage}
              isSaving={saving}
            />
          </div>
        ) : (
          currentQuestions.map((question: AssessmentQuestion) => {
            const number = question.number
            const previousAnswered = number === 1 || answers[number - 2] !== null
            const interactionClass = previousAnswered
              ? mainStyles.enabled
              : mainStyles.locked

            return (
              <article
                key={number}
                className={`${mainStyles.questionCard} ${interactionClass}`}
              >
                <h2 className={mainStyles.questionTitle}>
                  {number}. {question.text}
                </h2>

                <div className={mainStyles.answerContainer}>
                  <div className={mainStyles.answerButtonGroup}>
                    {Array.from(
                      { length: question.maxValue - question.minValue + 1 },
                      (_, index) => question.minValue + index
                    ).map(value => (
                      <button
                        key={value}
                        type="button"
                        aria-label={`${number}번 문항 ${value}점`}
                        disabled={saving || !previousAnswered}
                        aria-pressed={answers[number - 1] === value}
                        onClick={() => updateAnswer(number, value)}
                        className={mainStyles.answerButton}
                      >
                        {value}
                      </button>
                    ))}
                  </div>

                  <div className={mainStyles.answerLabels}>
                    <span className={mainStyles.answerLabelLeft}>전혀 그렇지 않다</span>
                    <span className={mainStyles.answerLabelRight}>매우 그렇다</span>
                  </div>
                </div>

                <div className={mainStyles.divider} />
              </article>
            )
          })
        )}
      </section>

      {currentPage > 0 && (
        <footer className={styles.footer}>
          {saveError && <p className={styles.saveError}>{saveError}</p>}
          <div className={styles.footerButtons}>
            <button
              type="button"
              className={styles.previousButton}
              onClick={handlePreviousPage}
              disabled={saving}
            >
              이전
            </button>
            <button
              type="button"
              className={styles.nextButton}
              onClick={currentPage === pageCount - 1 ? handleFinish : handleNextPage}
              disabled={!allCurrentAnswered || saving}
            >
              {saving
                ? '최종 제출 및 채점 중...'
                : currentPage === pageCount - 1
                  ? '최종 제출 및 결과 보기'
                  : '다음으로'}
            </button>
          </div>
        </footer>
      )}

      {currentPage === 0 && saveError && (
        <div className={styles.footer}>
          <p className={styles.saveError}>{saveError}</p>
        </div>
      )}

      {submitConfirmOpen && (
        <div
          className={styles.modalOverlay}
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget && !saving) setSubmitConfirmOpen(false) }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-modal-title"
            onMouseDown={event => event.stopPropagation()}
          >
            <h2 id="submit-modal-title" className={styles.modalTitle}>검사를 최종 제출할까요?</h2>
            <p className={styles.modalText}>
              제출 후에는 응답을 수정할 수 없습니다.<br />
              모든 응답을 확인한 뒤 제출해 주세요.
            </p>
            <div className={styles.modalButtons}>
              <button
                type="button"
                className={styles.modalCancel}
                onClick={() => setSubmitConfirmOpen(false)}
                disabled={saving}
              >
                돌아가기
              </button>
              <button
                type="button"
                className={styles.modalConfirm}
                onClick={handleConfirmSubmit}
                disabled={saving}
              >
                {saving ? '채점 및 결과 저장 중...' : '최종 제출하기'}
              </button>
            </div>
          </section>
        </div>
      )}

      {exitOpen && (
        <div className={styles.modalOverlay} role="presentation" onClick={() => setExitOpen(false)}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-modal-title"
            onClick={event => event.stopPropagation()}
          >
            <h2 id="exit-modal-title" className={styles.modalTitle}>검사를 잠시 나갈까요?</h2>
            <p className={styles.modalText}>
              현재 응답은 이 브라우저 탭에 임시 저장됩니다.
              같은 탭에서 다시 들어오면 저장된 응답부터 이어서 진행할 수 있습니다.
            </p>
            <div className={styles.modalButtons}>
              <button
                type="button"
                className={styles.modalCancel}
                onClick={() => setExitOpen(false)}
              >
                계속 검사하기
              </button>
              <button
                type="button"
                className={styles.modalConfirm}
                onClick={() => router.push('/assessment/middle/')}
              >
                나가기
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

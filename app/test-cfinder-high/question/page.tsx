'use client'

import styles from './question.module.css'
import preStyles from './preQuestion.module.css'
import mainStyles from './mainQuestion.module.css'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

import type { Question } from 'types/question'
import { TopNavigatorExit } from './TopNavigatorExit'
import ProgressBar from './ProgressBar'
import FirstSix from './FirstSix'

import useProgress from 'hooks/useProgress'
import {
  PRESET_HIGH_2222,
  type HighPresetItem,
} from 'data/uniqHigh'

const TEST_ID = 2222
const TITLE = '체험용 C-Finder(씨파인더) 검사(고등)'
const QUESTIONS_PER_PAGE = 6
const STORAGE_KEY = 'cfinderHighTrial'

type Responses = Record<number, number>

type TrialQuestion = Question &
  Pick<HighPresetItem, 'domain' | 'subFactor' | 'scoreRange'>

const DUMMY_STUDENT = {
  name: '홍길동',
  school: '퀘스트고등학교',
  grade: '1',
  classNo: '1',
  region: '부산광역시',
}

const createQuestionList = (): TrialQuestion[] =>
  PRESET_HIGH_2222.map(
    (preset, index) =>
      ({
        qitemNo: index + 1,
        question: preset.question,
        domain: preset.domain,
        subFactor: preset.subFactor,
        scoreRange: preset.scoreRange,
        answerScore01: '1',
        answerScore02: '2',
        answerScore03: '3',
        answerScore04: '4',
        answerScore05: '5',
        answerScore06: '6',
        tip1Score: '',
        tip1Desc: '',
        tip2Score: '',
        tip2Desc: '',
      }) as unknown as TrialQuestion,
  )

const getQuestionNumber = (
  item: TrialQuestion,
  fallbackIndex: number,
) => Number(item.qitemNo ?? fallbackIndex + 1)

const getAnswerOptions = ([min, max]: [number, number]) =>
  Array.from(
    { length: max - min + 1 },
    (_, index) => min + index,
  )

export default function TestCFinderHighQuestionPage() {
  const router = useRouter()

  const result = useMemo<TrialQuestion[]>(
    () => createQuestionList(),
    [],
  )

  const [responses, setResponses] =
    useState<Responses>({})
  const [currentPage, setCurrentPage] = useState(0)

  const progress = useProgress(responses, result)

  const currentQuestions = result.slice(
    currentPage * QUESTIONS_PER_PAGE,
    (currentPage + 1) * QUESTIONS_PER_PAGE,
  )

  const totalPages = Math.ceil(
    result.length / QUESTIONS_PER_PAGE,
  )
  const isLastPage = currentPage === totalPages - 1

  const handleResponseChange = (
    questionNumber: number,
    selectedValue: number,
  ) => {
    setResponses((previous) => ({
      ...previous,
      [questionNumber]: selectedValue,
    }))
  }

  const areAllCurrentQuestionsAnswered = () =>
    currentQuestions.every((item, index) => {
      const questionNumber = getQuestionNumber(
        item,
        currentPage * QUESTIONS_PER_PAGE + index,
      )

      return responses[questionNumber] !== undefined
    })

  const handleNextPage = () => {
    if (!areAllCurrentQuestionsAnswered()) {
      return
    }

    if (!isLastPage) {
      setCurrentPage((previous) => previous + 1)
    }
  }

  const handlePreviousPage = () => {
    if (currentPage > 0) {
      setCurrentPage((previous) => previous - 1)
    }
  }

  const handleSubmit = () => {
    if (!areAllCurrentQuestionsAnswered()) {
      return
    }

    const missingQuestionNumbers = result
      .map((item, index) => getQuestionNumber(item, index))
      .filter(
        (questionNumber) =>
          responses[questionNumber] === undefined,
      )

    if (missingQuestionNumbers.length > 0) {
      console.error(
        '[C-Finder] 미응답 문항:',
        missingQuestionNumbers,
      )
      window.alert('응답하지 않은 문항이 있습니다.')
      return
    }

    const answers = result
      .map((item, index) => {
        const questionNumber = getQuestionNumber(item, index)
        return `${questionNumber}=${responses[questionNumber]}`
      })
      .join(' ')

    const now = new Date().toISOString()

    const trialResult = {
      version: 1,
      testId: TEST_ID,
      answers,
      responses,
      student: DUMMY_STUDENT,
      completedAt: now,
      savedAt: now,
    }

    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(trialResult),
    )

    // 적성 34~46번, 가치관 47~64번까지 저장됐는지 확인용
    console.log('[C-Finder] 저장 완료', {
      answerCount: Object.keys(responses).length,
      aptitudeAnswers: Object.fromEntries(
        Array.from({ length: 13 }, (_, index) => {
          const questionNumber = index + 34
          return [
            questionNumber,
            responses[questionNumber],
          ]
        }),
      ),
      valueAnswers: Object.fromEntries(
        Array.from({ length: 18 }, (_, index) => {
          const questionNumber = index + 47
          return [
            questionNumber,
            responses[questionNumber],
          ]
        }),
      ),
      trialResult,
    })

    router.push('/test-cfinder-high/complete')
  }

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    })
  }, [currentPage])

  if (result.length === 0) {
    return (
      <div className={styles.emptyPage}>
        <div className={styles.emptyCard}>
          <p className={styles.emptyMessage}>
            표시할 검사 문항이 없습니다.
          </p>

          <button
            type="button"
            className={styles.emptyBackButton}

            onClick={() => router.push('/test-cfinder-high')}
          >
            처음으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <TopNavigatorExit
        title={TITLE}

      />

      <div className={styles.progressArea}>
        <ProgressBar
          progress={progress}

        />

        <p className={styles.pageNumber}>
          {currentPage + 1} / {totalPages} 페이지
        </p>
      </div>

      <div className={styles.questionList}>
        {currentPage === 0 ? (
          <div className={preStyles.preQuestionCard}>
            <FirstSix
              testId={TEST_ID}
              questions={currentQuestions.map((item, index) => ({
                qitemNo: getQuestionNumber(item, index),
                question: item.question,
              }))}
              responses={responses}
              onChange={handleResponseChange}
              onNext={handleNextPage}

            />
          </div>
        ) : (
          currentQuestions.map((item, index) => {
            const globalIndex =
              currentPage * QUESTIONS_PER_PAGE + index
            const questionNumber = getQuestionNumber(
              item,
              globalIndex,
            )

            const previousQuestionAnswered =
              responses[questionNumber - 1] !== undefined

            const interactionClass = previousQuestionAnswered
              ? mainStyles.enabled
              : mainStyles.locked

            const answerOptions = getAnswerOptions(
              item.scoreRange,
            )

            return (
              <div
                key={questionNumber}
                className={`${mainStyles.questionCard} ${interactionClass}`}
              >
                <h3 className={mainStyles.questionTitle}>
                  {questionNumber}. {item.question}
                </h3>

                <div className={mainStyles.answerContainer}>
                  <div className={mainStyles.answerButtonGroup}>
                    {answerOptions.map((value) => {
                      const isSelected =
                        responses[questionNumber] === value

                      return (
                        <button
                          key={value}
                          type="button"
                          aria-label={`${questionNumber}번 문항 ${value}점`}
                          aria-pressed={isSelected}
                          onClick={() =>
                            handleResponseChange(
                              questionNumber,
                              value,
                            )
                          }
                          className={mainStyles.answerButton}

                        >
                          {value}
                        </button>
                      )
                    })}
                  </div>

                  <div className={mainStyles.answerLabels}>
                    <span className={mainStyles.answerLabelLeft}>
                      전혀 그렇지 않다
                    </span>

                    <span className={mainStyles.answerLabelRight}>
                      매우 그렇다
                    </span>
                  </div>
                </div>

                <div className={mainStyles.divider} />
              </div>
            )
          })
        )}
      </div>

      {currentPage > 0 && (
        <div
          className={styles.footer}

        >
          <div className={styles.footerButtons}>
            <button
              type="button"
              className={styles.previousButton}

              onClick={handlePreviousPage}
            >
              이전
            </button>

            <button
              type="button"
              className={styles.nextButton}

              onClick={
                isLastPage ? handleSubmit : handleNextPage
              }
              disabled={!areAllCurrentQuestionsAnswered()}
            >
              {isLastPage ? '검사 완료' : '다음으로'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
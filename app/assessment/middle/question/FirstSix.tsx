'use client'

import styles from './preQuestion.module.css'

type FirstSixProps = {
  questions: { qitemNo: number; question: string }[]
  responses: Record<number, number>
  onChange: (questionNumber: number, value: number) => void
  onNext: () => void
  isSaving: boolean
}

const REGION_OPTIONS = [
  '서울특별시', '인천광역시', '대구광역시', '부산광역시',
  '광주광역시', '대전광역시', '울산광역시', '세종특별자치시',
  '경기도', '강원특별자치도', '충청북도', '충청남도',
  '경상북도', '경상남도', '전북특별자치도', '전라남도', '제주특별자치도',
]

const SUBJECT_OPTIONS = [
  '국어', '사회', '역사', '도덕', '수학', '과학', '기술가정', '정보',
  '체육', '음악', '미술', '영어', '제2외국어', '한문', '교양', '기타',
]

export default function FirstSix({
  questions,
  responses,
  onChange,
  onNext,
  isSaving,
}: FirstSixProps) {
  const subjectSelected = {
    4: responses[4],
    5: responses[5],
    6: responses[6],
  }

  const isSubjectChosenByOthers = (currentQuestion: number, value: number) => {
    const others = [4, 5, 6].filter(number => number !== currentQuestion)
    return others.some(number => subjectSelected[number as 4 | 5 | 6] === value)
  }

  const isAllAnswered = questions.every(question =>
    responses[question.qitemNo] !== undefined
  )

  return (
    <div className={styles.container}>
      {questions.map((question, index) => {
        const number = question.qitemNo
        const disabled = index > 0 &&
          responses[questions[index - 1].qitemNo] === undefined

        return (
          <div key={number} className={styles.question}>
            <p className={styles.questionTitle}>
              {number}. {question.question}
            </p>

            {number === 3 && (
              <div className={styles.optionsBox}>
                <p className={styles.optionsTitle}>[보기] 지역 선택</p>
                <div className={styles.optionsGrid}>
                  {REGION_OPTIONS.map((label, optionIndex) => (
                    <div key={label}>{optionIndex + 1}. {label}</div>
                  ))}
                </div>
              </div>
            )}

            {number === 4 && (
              <div className={styles.optionsBox}>
                <p className={styles.optionsTitle}>[보기] 과목 선택</p>
                <div className={styles.optionsGrid}>
                  {SUBJECT_OPTIONS.map((label, optionIndex) => (
                    <div key={label}>{optionIndex + 1}. {label}</div>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.answerRow}>
              {number === 1 ? (
                ['1학년', '2학년', '3학년'].map((label, optionIndex) => (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    aria-pressed={responses[number] === optionIndex + 1}
                    onClick={() => onChange(number, optionIndex + 1)}
                    className={`${styles.optionButton} ${responses[number] === optionIndex + 1 ? styles.selected : ''}`}
                  >
                    {label}
                  </button>
                ))
              ) : number === 2 ? (
                ['남성', '여성'].map((label, optionIndex) => (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    aria-pressed={responses[number] === optionIndex + 1}
                    onClick={() => onChange(number, optionIndex + 1)}
                    className={`${styles.optionButton} ${responses[number] === optionIndex + 1 ? styles.selected : ''}`}
                  >
                    {label}
                  </button>
                ))
              ) : number >= 3 && number <= 6 ? (
                <div className={styles.selectWrapper}>
                  <select
                    disabled={disabled}
                    value={responses[number] ?? ''}
                    onChange={event => {
                      const value = Number(event.target.value)
                      if (number >= 4 && isSubjectChosenByOthers(number, value)) return
                      onChange(number, value)
                    }}
                    className={styles.select}
                    aria-label={`${number}번 응답 선택`}
                  >
                    <option value="" disabled>숫자 선택</option>
                    {Array.from(
                      { length: number === 3 ? 17 : 16 },
                      (_, optionIndex) => optionIndex + 1,
                    ).map(value => {
                      const selectedHere = responses[number]
                      const duplicate = number >= 4 &&
                        isSubjectChosenByOthers(number, value) &&
                        selectedHere !== value

                      return (
                        <option key={value} value={value} disabled={duplicate}>
                          {value}
                        </option>
                      )
                    })}
                  </select>
                </div>
              ) : null}
            </div>
          </div>
        )
      })}

      <button
        type="button"
        onClick={onNext}
        disabled={!isAllAnswered || isSaving}
        className={styles.nextButton}
      >
        {isSaving ? '응답 저장 중...' : '다음'}
      </button>
    </div>
  )
}

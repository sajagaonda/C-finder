"use client"

import styles from './preQuestion.module.css'

import React, { useState } from "react"

type FirstSixProps = {
  testId: number
  questions: { qitemNo: number; question: string }[]
  responses: Record<number, number>
  onChange: (questionNumber: number, value: number) => void
  onNext: () => void
}

const REGION_OPTIONS = [
  '서울특별시','인천광역시','대구광역시','부산광역시','광주광역시','대전광역시','울산광역시','세종특별자치시','경기도','강원특별자치도','충청북도','충청남도','경상북도','경상남도','전북특별자치도','전라남도','제주특별자치도'
]
const SUBJECT_OPTIONS = [
  '국어','사회','역사','도덕','수학','과학','기술가정','정보','체육','음악','미술','영어','제2외국어','한문','교양','기타'
]

// 첫 페이지: Q1~Q6 처리 (1111/2222 공용)
// 버튼 개수는 6점 척도 고정, 이전 문항 응답해야 다음 문항 활성
export default function FirstSix({
  testId,
  questions,
  responses,
  onChange,
  onNext
}: FirstSixProps) {
  // 과목 번호(4~6번) 중복 방지용 현재 선택 상태
  const subjectSelected = {
    4: responses[4],
    5: responses[5],
    6: responses[6],
  }
  const isSubjectChosenByOthers = (currentQ: number, val: number) => {
    const others = [4, 5, 6].filter(n => n !== currentQ)
    return others.some(n => subjectSelected[n] === val)
  }
  const isAllAnswered = questions.every(q => responses[q.qitemNo] !== undefined)

  return (
    <div className={styles.container}>
      {questions.map((q, index) => {
        const disabled = index > 0 && responses[questions[index - 1].qitemNo] === undefined
        return (
          <div key={q.qitemNo} className={styles.question}>
            <p className={styles.questionTitle}>{q.qitemNo}. {q.question}</p>
            {q.qitemNo === 3 && (
              <div className={styles.optionsBoxRegion}>
                <p className={styles.optionsTitleRegion}>[보기] 지역 선택</p>
                <div className={styles.optionsGridRegion}>
                  {REGION_OPTIONS.map((label, i) => (
                    <div key={label}>{i + 1}. {label}</div>
                  ))}
                </div>
              </div>
            )}
            {q.qitemNo === 4 && (
              <div className={styles.optionsBoxSubject}>
                <p className={styles.optionsTitleSubject}>[보기] 과목 선택</p>
                <div className={styles.optionsGridSubject}>
                  {SUBJECT_OPTIONS.map((label, i) => (
                    <div key={label}>{i + 1}. {label}</div>
                  ))}
                </div>
              </div>
            )}
            <div className={styles.answerRow}>
              {q.qitemNo === 1 ? (
                ["1학년", "2학년", "3학년"].map((label, idx) => (
                  <button
                    key={label}
                    disabled={disabled}
                    onClick={() => onChange(q.qitemNo, idx + 1)}
                    className={`${styles.optionButton} ${responses[q.qitemNo] === idx + 1 ? styles.selected : ""}`}
                  >
                    {label}
                  </button>
                ))
              ) : q.qitemNo === 2 ? (
                ["남성", "여성"].map((label, idx) => (
                  <button
                    key={label}
                    disabled={disabled}
                    onClick={() => onChange(q.qitemNo, idx + 1)}
                    className={`${styles.optionButton} ${responses[q.qitemNo] === idx + 1 ? styles.selected : ""}`}
                  >
                    {label}
                  </button>
                ))
              ) : q.qitemNo >= 3 && q.qitemNo <= 6 ? (
                <div className={styles.selectWrapper}>
                  <select
                    disabled={disabled}
                    value={responses[q.qitemNo] ?? ""}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      if (q.qitemNo >= 4 && q.qitemNo <= 6 && isSubjectChosenByOthers(q.qitemNo, val)) {
                        // 중복 선택 방지: 이미 다른 문항에서 선택된 숫자는 무시
                        return
                      }
                      onChange(q.qitemNo, val)
                    }}
                    className={styles.select}
                  >
                    <option value="" disabled>숫자 선택</option>
                    {(q.qitemNo === 3 ? Array.from({ length: 17 }, (_, i) => i + 1) : Array.from({ length: 16 }, (_, i) => i + 1)).map(n => {
                      const selectedHere = responses[q.qitemNo]
                      const disable = q.qitemNo >= 4 && q.qitemNo <= 6 && isSubjectChosenByOthers(q.qitemNo, n) && selectedHere !== n
                      return (
                        <option key={n} value={n} disabled={disable}>
                          {n}
                        </option>
                      )
                    })}
                  </select>
                </div>
              ) : (
                Array.from({ length: 6 }, (_, i) => i + 1).map(value => (
                  <button
                    key={value}
                    disabled={disabled}
                    onClick={() => onChange(q.qitemNo, value)}
                    className={`${styles.scaleButton} ${responses[q.qitemNo] === value ? styles.selected : ""}`}
                  >
                    {value}
                  </button>
                ))
              )}
            </div>
          </div>
        )
      })}
      <button
        onClick={onNext}
        disabled={!isAllAnswered}
        className={styles.nextButton}

      >
        다음
      </button>
    </div>
  )
}
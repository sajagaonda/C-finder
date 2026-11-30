'use client'

import styles from './result.module.css'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
// import { useRecoilValue } from 'recoil'
import { PDFDownloadLink } from '@react-pdf/renderer'

// import { Me, meState } from '@state/meState'

import {
  parseAnswersString,
  buildScoredFromMiddleTemplate,
  type ScoredItem,
  aggregateBySubFactor,
  summarizeInterestAgg,
  buildInterestTendencyText,
  buildAptitudeTendencyText,
  buildValueTendencyText,
  getInterestDescription,
  type SubfactorAgg,
  aggregateValuesBySubFactor,
  summarizeValuesAgg,
  MAX_VALUE_SUBFACTOR_TOTAL,
  computeFinalRIASECByRules,
  getAptitudeDescription,
  getValueDescription,
  getRiasecTypeInfo,
} from 'utils/util'

import RadarSix from './RadarSix'
import { PdfReport } from 'components/PdfReport'
import { TopNavigator } from './TopNavigator'
import ScrollHintRow from './ScrollHintRow'

import { PRESET_MIDDLE_1111 } from 'data/uniqMiddle'
import { FINAL_TYPE_DATA } from 'public/data'

const GRADE_LABEL: Record<number, string> = { 1: '1학년', 2: '2학년', 3: '3학년' }
const REGION_LABELS = [
  '서울특별시',
  '인천광역시',
  '대구광역시',
  '부산광역시',
  '광주광역시',
  '대전광역시',
  '울산광역시',
  '세종특별자치시',
  '경기도',
  '강원특별자치도',
  '충청북도',
  '충청남도',
  '경상북도',
  '경상남도',
  '전북특별자치도',
  '전라남도',
  '제주특별자치도',
]

const SUBJECT_LABELS = [
  '국어',
  '사회',
  '역사',
  '도덕',
  '수학',
  '과학',
  '기술가정',
  '정보',
  '체육',
  '음악',
  '미술',
  '영어',
  '제2외국어',
  '한문',
  '교양',
  '기타',
]

const DEMO_USER = {
  name: '홍길동',
  schoolName: '-',
  className: '1',
  attendanceNum: '1',
} as const



export default function TestCFinderMiddleResultPage() {
  const router = useRouter()
  // const userInfo = useRecoilValue<Me>(meState)
  const userInfo = DEMO_USER

  const [saved, setSaved] = useState<{ url?: string; testId?: number; answers?: string; savedAt?: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const userName = userInfo?.name || '학생'
  const schoolName = userInfo?.schoolName || ''
  const className = userInfo?.className || ''
  const attendanceNum = userInfo?.attendanceNum || ''
  // 체험 페이지는 중학생용으로 고정합니다.
  const schoolType = 'MIDDLE'

  const [interestOpen, setInterestOpen] = useState(false)
  const [aptitudeOpen, setAptitudeOpen] = useState(false)
  const [valueOpen, setValueOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('cfinderMiddleTrial')

      if (!raw) {
        return
      }

      const trial = JSON.parse(raw) as {
        testId?: number
        answers?: string
        completedAt?: string
        savedAt?: string
      }

      setSaved({
        testId: trial.testId ?? 1111,
        answers: trial.answers ?? '',
        savedAt:
          trial.savedAt ??
          trial.completedAt ??
          new Date().toISOString(),
      })
    } catch (e) {
      console.error('Failed to read cfinderMiddleTrial from sessionStorage', e)
    } finally {
      setLoading(false)
    }
  }, [])

  const responsesMap = useMemo(() => parseAnswersString(saved?.answers || ''), [saved?.answers])

  // 기존 실제 결과 페이지와 동일하게 1111/2222 공통 채점 메타를 사용합니다.
  const scored: ScoredItem[] = useMemo(
    () => buildScoredFromMiddleTemplate(PRESET_MIDDLE_1111 as any, responsesMap, { startFrom: 7 }),
    [responsesMap]
  )
  const finalType = useMemo(
    () => computeFinalRIASECByRules(scored, { weights: [1, 1, 1], highThreshold: 5, take: 2 }),
    [scored]
  )

  const finalTypeInfo = useMemo(() => FINAL_TYPE_DATA.find((item) => item.code === finalType.code), [finalType.code])
  const riasecDescList = useMemo(() => {
    const codes = Array.from(new Set((finalType.code || '').split(''))) // 예: 'EI' -> ['E','I']
    return codes.map((c) => getRiasecTypeInfo(c as any)).filter(Boolean)
  }, [finalType.code])

  // 흥미 도메인 하위요인 집계 및 요약
  const interestAggs: SubfactorAgg[] = useMemo(() => {
    return aggregateBySubFactor(scored, '흥미').sort((a, b) => b.avg - a.avg)
  }, [scored])
  const interestSummary = useMemo(() => summarizeInterestAgg(interestAggs), [interestAggs])
  const interestTendency = useMemo(
    () => buildInterestTendencyText(interestSummary.topList, interestSummary.secondaryList),
    [interestSummary.topList, interestSummary.secondaryList]
  )

  // 적성 도메인 하위요인 집계 및 요약
  const aptitudeAggs: SubfactorAgg[] = useMemo(() => {
    return aggregateBySubFactor(scored, '적성').sort((a, b) => b.avg - a.avg)
  }, [scored])
  const aptitudeSummary = useMemo(() => summarizeInterestAgg(aptitudeAggs), [aptitudeAggs])
  const aptitudeTendency = useMemo(
    () => buildAptitudeTendencyText(aptitudeSummary.topList, aptitudeSummary.secondaryList),
    [aptitudeSummary.topList, aptitudeSummary.secondaryList]
  )

  // 가치관 도메인 하위요인(2문항 합산) 집계 및 요약
  const valuesAggs: SubfactorAgg[] = useMemo(() => {
    return aggregateValuesBySubFactor(scored).sort((a, b) => b.total - a.total)
  }, [scored])
  const valuesSummary = useMemo(() => summarizeValuesAgg(valuesAggs), [valuesAggs])
  const valueTendency = useMemo(
    () => buildValueTendencyText(valuesSummary.topList, valuesSummary.secondaryList),
    [valuesSummary.topList, valuesSummary.secondaryList]
  )

  // 질문 4~6번: 과목 선택 라벨 매핑
  const subjectLabel = (n?: number) => {
    if (!Number.isFinite(n as number)) return '-'
    const idx = Number(n)
    if (idx < 1 || idx > SUBJECT_LABELS.length) return '-'
    return SUBJECT_LABELS[idx - 1]
  }
  const subj1 = subjectLabel(responsesMap[4])
  const subj2 = subjectLabel(responsesMap[5])
  const subj3 = subjectLabel(responsesMap[6])

  const grade = GRADE_LABEL[responsesMap[1]] || '-'
  const region = (() => {
    const idx = Number(responsesMap[3])
    if (Number.isFinite(idx) && idx >= 1 && idx <= REGION_LABELS.length) return REGION_LABELS[idx - 1]
    return '-'
  })()
  const savedDateUTC = saved?.savedAt ? new Date(saved.savedAt) : null
  const savedDateKST = savedDateUTC ? new Date(savedDateUTC.getTime() + 9 * 60 * 60 * 1000) : null

  const savedDateLabel = savedDateKST
    ? `${savedDateKST.getFullYear()}/${String(savedDateKST.getMonth() + 1).padStart(2, '0')}/${String(
        savedDateKST.getDate()
      ).padStart(2, '0')}`
    : '-'

  const savedDateShort = savedDateKST
    ? `${String(savedDateKST.getFullYear()).slice(-2)}${String(savedDateKST.getMonth() + 1).padStart(2, '0')}${String(
        savedDateKST.getDate()
      ).padStart(2, '0')}`
    : ''

  const goHome = () => {
    sessionStorage.removeItem('cfinderMiddleTrial')
    router.push('/test-cfinder-middle')
  }

  if (loading) {
    return (
      <div className={styles.loadingPage}>
        <p className={styles.loadingMessage}>로딩 중…</p>
      </div>
    )
  }

  if (!saved) {
    return (
      <div className={styles.emptyPage}>
        <h1 className={styles.emptyTitle}>검사 결과</h1>
        <div className={styles.emptyCard}>
          <p className={styles.emptyMessage}>저장된 결과가 없습니다.</p>
          <div className={styles.emptyActions}>
            <button className={styles.emptyBackButton} onClick={goHome}>
              돌아가기
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <TopNavigator title="C-Finder 검사" />
        <main className={styles.main}>
            <section className={styles.reportContainer}>

      {/* 상단 타이틀 */}
      <header className={styles.reportHeader}>
        <div className={styles.reportTitleGroup}>
          <h1 className={styles.reportTitle}>
            C-Finder 진단검사 (중학)
          </h1>
          <h1 className={styles.reportSubtitle}>종합 분석 보고서</h1>
        </div>
        <PDFDownloadLink
          document={
            <PdfReport
              userName={userName}
              schoolType={schoolType}
              grade={grade}
              region={region}
              dateLabel={savedDateLabel}
              schoolName={schoolName}
              className={className}
              attendanceNum={attendanceNum}
              interestAggs={interestAggs}
              aptitudeAggs={aptitudeAggs}
              valuesAggs={valuesAggs}
              finalCode={finalType.code}
              orderedDetails={finalType.orderedDetails || []}
              subjects={{ s1: subj1, s2: subj2, s3: subj3 }}
            />
          }
          fileName={`진단검사_${userName}_${savedDateShort}.pdf`}
        >
          {({ loading, error, url, blob }) => {
            if (error) {
              console.error('[PDF] generate error:', error)
            }
            console.debug('[PDF] state', {
              loading,
              hasUrl: Boolean(url),
              hasBlob: Boolean(blob),
              interestAggs: interestAggs.length,
              aptitudeAggs: aptitudeAggs.length,
              valuesAggs: valuesAggs.length,
              finalCode: finalType.code,
            })
            return (
              <div className={styles.pdfHeaderActions}>
                <button className={styles.pdfHeaderButton}>{loading ? 'PDF 생성 중…' : 'PDF 다운로드'}</button>
                {error ? (
                  <span className={styles.pdfHeaderError}>
                    PDF 생성 오류: {(error as any)?.message || '알 수 없는 오류'}
                  </span>
                ) : null}
              </div>
            )
          }}
        </PDFDownloadLink>
      </header>

      {/* 섹터 1: 전반 요약 */}
      <section className={styles.profileSection}>
        <div className={styles.profileHeading}>
          <h2 className={styles.profileTitle}>1. {userName} 님의 통합 진로 프로파일</h2>
        </div>
        <div className={styles.profileContent}>
          <div className={styles.studentCard}>
            <p>
              <span className={styles.studentNameLabel}>이름</span>
              <span className={styles.studentName}>{userName}</span>
            </p>
            <p>
              <span className={styles.studentNumberLabel}>학번</span>
              <span className={styles.studentNumber}>
                {grade} {className}반 {attendanceNum}번
              </span>
            </p>
            <p>
              <span className={styles.schoolLabel}>학교</span>
              <span className={styles.schoolName}>{schoolName}</span>
            </p>
            <p>
              <span className={styles.regionLabel}>지역</span>
              <span className={styles.regionName}>{region}</span>
            </p>
            <p>
              <span className={styles.dateLabel}>검사일</span>
              <span className={styles.dateValue}>{savedDateLabel}</span>
            </p>
          </div>
          <div className={styles.profileTypeCard}>
            <p className={styles.profileGreeting}>{userName} 님은</p>
            <p className={styles.profileTypeText}>
              <span className={styles.profileTypeCode}>
                {finalTypeInfo ? `${finalType.code}-${finalTypeInfo.nickname}` : `${finalType.code}-임시설명`}
              </span>{' '}
              입니다
            </p>
            <div className={styles.profileSummary}>
              <div className={styles.profileSummaryGrid}>
                <div className={styles.interestLabel}>흥미</div>
                <div className={styles.interestSummary}>
                  {interestSummary.topList.length > 0 ? interestSummary.topList.slice(0, 3).join(', ') : '-'}
                </div>

                <div className={styles.aptitudeLabel}>적성</div>
                <div className={styles.aptitudeSummary}>
                  {aptitudeSummary.topList.length > 0 ? aptitudeSummary.topList.slice(0, 3).join(', ') : '-'}
                </div>

                <div className={styles.valuesLabel}>가치관</div>
                <div className={styles.valuesSummary}>
                  {valuesSummary.topList.length > 0 ? valuesSummary.topList.slice(0, 3).join(', ') : '-'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 섹터 2: 흥미/적성/가치관 프로파일 */}
      <section className={styles.analysisSection}>
        <div className={styles.analysisHeading}>
          <h2 className={styles.analysisTitle}>2. 흥미·적성·가치관 프로파일</h2>
        </div>
        <div className={styles.interestSection}>
          <div className={styles.interestContent}>
            <p className={styles.interestTitle}>흥미</p>
            <div className={styles.interestChartCard}>
              <p className={styles.interestChartHeading}>{userName} 님의 상위 7개</p>
              <p className={styles.interestChartSubtitle}>흥미 유형이에요</p>
              {interestAggs.length === 0 ? (
                <div className={styles.interestChartEmpty}>표시할 데이터가 없습니다.</div>
              ) : (
                <ScrollHintRow className={styles.interestChartRow}>
                  {interestAggs.slice(0, 7).map((row) => {
                    const heightPct = Math.max(0, Math.min(100, (row.avg / 6) * 100))

                    return (
                      <div key={row.subFactor} className={styles.interestChartColumn}>
                        <div className={styles.interestChartTrack}>
                          {/* 값 */}
                          <div className={styles.interestChartValue}>{row.avg}</div>
                          {/* 세로 막대 */}
                          <div
                            className={styles.interestChartBar}
                            style={{
                              height: `${heightPct}%`,
                            }}
                          />
                        </div>

                        {/* 라벨 */}
                        <div className={styles.interestChartLabel}>{row.subFactor}</div>
                      </div>
                    )
                  })}
                </ScrollHintRow>
              )}
            </div>
            <div className={styles.interestExpandArea}>
              <button
                onClick={() => {
                  setInterestOpen(!interestOpen)
                }}
                className={styles.interestExpandButton}
              >
                <p>{interestOpen ? '전체 결과 접기' : '전체 결과 보기'}</p>
              </button>
            </div>
            {interestOpen && (
              <div className={styles.interestDetailList}>
                {interestAggs.map((row) => {
                  const ratio = Math.max(0, Math.min(1, row.avg / 6))

                  return (
                    <div key={row.subFactor} className={styles.interestDetailRow}>
                      {/* Label */}
                      <div className={styles.interestDetailLabel}>{row.subFactor}</div>

                      {/* Bar */}
                      <div className={styles.interestDetailBarArea}>
                        <div className={styles.interestDetailTrack}>
                          <div
                            className={styles.interestDetailBar}
                            style={{
                              width: `${ratio * 100}%`,
                            }}
                          />
                        </div>

                        {/* Value */}
                        <span className={styles.interestDetailValue}>{row.avg}</span>
                      </div>
                    </div>
                  )
                })}

                {interestAggs.length === 0 && <div className={styles.interestDetailEmpty}>표시할 데이터가 없습니다.</div>}
              </div>
            )}
            <div className={styles.interestHighestCard}>
              <p className={styles.interestHighestTitle}>가장 높은 흥미를 보인 분야</p>
              <p className={styles.interestHighestText}>
                {interestSummary.topList.length > 0
                  ? `'${interestSummary.topList.join("', '")}' 분야에서 ${
                      interestSummary.topScore
                    }점으로 가장 높은 흥미를 보였습니다.`
                  : '데이터가 충분하지 않습니다.'}
              </p>
            </div>
            <div className={styles.interestMajorCard}>
              <p className={styles.interestMajorTitle}>주요 흥미 분야</p>
              <p className={styles.interestMajorText}>
                {interestSummary.highList.length > 0
                  ? `'${interestSummary.highList.join("', '")}' 등에서 5점 이상의 높은 흥미를 보였습니다.`
                  : '5점 이상 응답이 없습니다.'}
              </p>
            </div>
            <div className={styles.interestTendencyCard}>
              <p className={styles.interestTendencyTitle}>경향성</p>
              <p className={styles.interestTendencyText}>
                {interestTendency.combinedText
                  ? `전반적으로 ${interestTendency.combinedText} 활동에 대한 선호도가 높게 나타납니다.`
                  : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
              </p>
            </div>
            <div className={styles.interestTopCard}>
              <p className={styles.interestTopTitle}>{userName} 님의 최상위 흥미 분야</p>
              <p className={styles.interestTopHint}>*가장 높은 점수를 기록한 유형입니다.</p>
              <p className={styles.interestTopText}>
                {interestSummary.topList.map((sf) => {
                  const desc = getInterestDescription(sf)
                  return (
                    <div key={sf} className={styles.interestTopItem}>
                      <span className={styles.interestTopItemName}>{sf}:</span> {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </div>
                  )
                })}
              </p>
            </div>
          </div>
        </div>

        <div className={styles.aptitudeSection}>
          <div className={styles.aptitudeContent}>
            <p className={styles.aptitudeTitle}>적성</p>
            <div className={styles.aptitudeChartCard}>
              <p className={styles.aptitudeChartHeading}>{userName} 님의 상위 7개</p>
              <p className={styles.aptitudeChartSubtitle}>적성 유형이에요</p>
              {aptitudeAggs.length === 0 ? (
                <div className={styles.aptitudeChartEmpty}>표시할 데이터가 없습니다.</div>
              ) : (
                <ScrollHintRow className={styles.aptitudeChartRow}>
                  {aptitudeAggs.slice(0, 7).map((row) => {
                    const heightPct = Math.max(0, Math.min(100, (row.avg / 6) * 100))

                    return (
                      <div key={row.subFactor} className={styles.aptitudeChartColumn}>
                        <div className={styles.aptitudeChartTrack}>
                          {/* 값 */}
                          <div className={styles.aptitudeChartValue}>{row.avg}</div>
                          {/* 세로 막대 */}
                          <div
                            className={styles.aptitudeChartBar}
                            style={{
                              height: `${heightPct}%`,
                            }}
                          />
                        </div>

                        {/* 라벨 */}
                        <div className={styles.aptitudeChartLabel}>{row.subFactor}</div>
                      </div>
                    )
                  })}
                </ScrollHintRow>
              )}
            </div>
            <div className={styles.aptitudeExpandArea}>
              <button
                onClick={() => {
                  setAptitudeOpen(!aptitudeOpen)
                }}
                className={styles.aptitudeExpandButton}
              >
                <p>{aptitudeOpen ? '전체 결과 접기' : '전체 결과 보기'}</p>
              </button>
            </div>
            {aptitudeOpen && (
              <div className={styles.aptitudeDetailList}>
                {aptitudeAggs.map((row) => {
                  const ratio = Math.max(0, Math.min(1, row.avg / 6))

                  return (
                    <div key={row.subFactor} className={styles.aptitudeDetailRow}>
                      {/* Label */}
                      <div className={styles.aptitudeDetailLabel}>{row.subFactor}</div>

                      {/* Bar */}
                      <div className={styles.aptitudeDetailBarArea}>
                        <div className={styles.aptitudeDetailTrack}>
                          <div
                            className={styles.aptitudeDetailBar}
                            style={{
                              width: `${ratio * 100}%`,
                            }}
                          />
                        </div>

                        {/* Value */}
                        <span className={styles.aptitudeDetailValue}>{row.avg}</span>
                      </div>
                    </div>
                  )
                })}

                {aptitudeAggs.length === 0 && <div className={styles.aptitudeDetailEmpty}>표시할 데이터가 없습니다.</div>}
              </div>
            )}
            <div className={styles.aptitudeHighestCard}>
              <p className={styles.aptitudeHighestTitle}>가장 자신 있는 역량</p>
              <p className={styles.aptitudeHighestText}>
                {aptitudeSummary.topList.length > 0
                  ? `'${aptitudeSummary.topList.join("', '")}' 영역에서 ${
                      aptitudeSummary.topScore
                    }점으로 가장 높은 적성이 나타났습니다.`
                  : '데이터가 충분하지 않습니다.'}
              </p>
            </div>
            <div className={styles.aptitudeMajorCard}>
              <p className={styles.aptitudeMajorTitle}>주요 역량</p>
              <p className={styles.aptitudeMajorText}>
                {aptitudeSummary.highList.length > 0
                  ? `'${aptitudeSummary.highList.join("', '")}' 등에서 5점 이상의 높은 적성을 보였습니다.`
                  : '5점 이상 응답이 없습니다.'}
              </p>
            </div>
            <div className={styles.aptitudeTendencyCard}>
              <p className={styles.aptitudeTendencyTitle}>경향성</p>
              <p className={styles.aptitudeTendencyText}>
                {aptitudeTendency.combinedText
                  ? `전반적으로 ${aptitudeTendency.combinedText}이 높게 나타납니다.`
                  : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
              </p>
            </div>
            <div className={styles.aptitudeSubjectCard}>
              <p className={styles.aptitudeSubjectTitle}>가장 자신있는 과목</p>
              <ul className={styles.aptitudeSubjectList}>
                <li>
                  1순위: <span className={styles.aptitudeSubjectFirst}>{subj1}</span>
                </li>
                <li>
                  2순위: <span className={styles.aptitudeSubjectSecond}>{subj2}</span>
                </li>
                <li>
                  3순위: <span className={styles.aptitudeSubjectThird}>{subj3}</span>
                </li>
              </ul>
            </div>
            <div className={styles.aptitudeTopCard}>
              <p className={styles.aptitudeTopTitle}>{userName} 님의 최상위 적성 능력</p>
              <p className={styles.aptitudeTopHint}>*가장 높은 점수를 기록한 유형입니다.</p>
              <p className={styles.aptitudeTopText}>
                {aptitudeSummary.topList.map((name) => {
                  const desc = getAptitudeDescription(name)
                  return (
                    <div key={name} className={styles.aptitudeTopItem}>
                      <span className={styles.aptitudeTopItemName}>{name}:</span>{' '}
                      {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </div>
                  )
                })}
              </p>
            </div>
          </div>
        </div>

        <div className={styles.valuesSection}>
          <div className={styles.valuesContent}>
            <p className={styles.valuesTitle}>가치관</p>
            <div className={styles.valuesChartCard}>
              <p className={styles.valuesChartHeading}>{userName} 님의 상위 7개</p>
              <p className={styles.valuesChartSubtitle}>가치관 유형이에요</p>
              {valuesAggs.length === 0 ? (
                <div className={styles.valuesChartEmpty}>표시할 데이터가 없습니다.</div>
              ) : (
                <ScrollHintRow className={styles.valuesChartRow}>
                  {valuesAggs.slice(0, 7).map((row) => {
                    const heightPct = Math.max(0, Math.min(100, (row.total / MAX_VALUE_SUBFACTOR_TOTAL) * 100))

                    return (
                      <div key={row.subFactor} className={styles.valuesChartColumn}>
                        <div className={styles.valuesChartTrack}>
                          {/* 값 */}
                          <div className={styles.valuesChartValue}>{row.total}</div>
                          {/* 세로 막대 */}
                          <div
                            className={styles.valuesChartBar}
                            style={{
                              height: `${heightPct}%`,
                            }}
                          />
                        </div>

                        {/* 라벨 */}
                        <div className={styles.valuesChartLabel}>{row.subFactor}</div>
                      </div>
                    )
                  })}
                </ScrollHintRow>
              )}
            </div>
            <div className={styles.valuesExpandArea}>
              <button
                onClick={() => {
                  setValueOpen(!valueOpen)
                }}
                className={styles.valuesExpandButton}
              >
                <p>{valueOpen ? '전체 결과 접기' : '전체 결과 보기'}</p>
              </button>
            </div>
            {valueOpen && (
              <div className={styles.valuesDetailList}>
                {valuesAggs.map((row) => {
                  const ratio = Math.max(0, Math.min(1, row.total / MAX_VALUE_SUBFACTOR_TOTAL))

                  return (
                    <div key={row.subFactor} className={styles.valuesDetailRow}>
                      {/* Label */}
                      <div className={styles.valuesDetailLabel}>{row.subFactor}</div>

                      {/* Bar */}
                      <div className={styles.valuesDetailBarArea}>
                        <div className={styles.valuesDetailTrack}>
                          <div
                            className={styles.valuesDetailBar}
                            style={{
                              width: `${ratio * 100}%`,
                            }}
                          />
                        </div>

                        {/* Value */}
                        <span className={styles.valuesDetailValue}>{row.total}</span>
                      </div>
                    </div>
                  )
                })}

                {valuesAggs.length === 0 && <div className={styles.valuesDetailEmpty}>표시할 데이터가 없습니다.</div>}
              </div>
            )}
            <div className={styles.valuesHighestCard}>
              <p className={styles.valuesHighestTitle}>가장 중요하게 생각하는 가치</p>
              <p className={styles.valuesHighestText}>
                {valuesSummary.topList.length > 0
                  ? `'${valuesSummary.topList.join("', '")}' 영역에서 총합 ${
                      valuesSummary.topTotal
                    }점으로 가장 높게 나타났습니다.`
                  : '데이터가 충분하지 않습니다.'}
              </p>
            </div>
            <div className={styles.valuesMajorCard}>
              <p className={styles.valuesMajorTitle}>주요 가치</p>
              <p className={styles.valuesMajorText}>
                {valuesSummary.highList.length > 0
                  ? `'${valuesSummary.highList.join("', '")}' 등에서 총합 10점 이상으로 높은 중요도를 보였습니다.`
                  : '10점 이상 응답이 없습니다.'}
              </p>
            </div>
            <div className={styles.valuesTendencyCard}>
              <p className={styles.valuesTendencyTitle}>경향성</p>
              <p className={styles.valuesTendencyText}>
                {valueTendency.combinedText
                  ? `전반적으로 ${valueTendency.combinedText}을/를 원하는 가치관을 가지고 있습니다.`
                  : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
              </p>
            </div>
            <div className={styles.valuesTopCard}>
              <p className={styles.valuesTopTitle}>{userName} 님의 최상위 가치관</p>
              <p className={styles.valuesTopHint}>*가장 높은 점수를 기록한 유형입니다.</p>
              <p className={styles.valuesTopText}>
                {valuesSummary.topList.map((name) => {
                  const desc = getValueDescription(name)
                  return (
                    <div key={name} className={styles.valuesTopItem}>
                      <span className={styles.valuesTopItemName}>{name}:</span>{' '}
                      {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </div>
                  )
                })}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 섹터3: 최종 유형 */}
      <section className={styles.finalSection}>
        <div className={styles.finalHeading}>
          <h2 className={styles.finalTitle}>3. 최종 유형</h2>
        </div>
        <div className={styles.finalContent}>
          <div className={styles.radarArea}>
            <RadarSix
              size={350}
              data={{
                R: finalType.totals.R,
                I: finalType.totals.I,
                A: finalType.totals.A,
                S: finalType.totals.S,
                E: finalType.totals.E,
                C: finalType.totals.C,
              }}
            />
          </div>
          <div className={styles.finalTypeCard}>
            <p className={styles.finalGreeting}>{userName} 님은</p>
            <p className={styles.finalTypeText}>
              <span className={styles.finalTypeCode}>
                {finalTypeInfo ? `${finalType.code}-${finalTypeInfo.nickname}` : `${finalType.code}-임시설명`}
              </span>{' '}
              입니다
            </p>
            <p className={styles.finalFeature}>{finalTypeInfo?.feature ?? '추후 추가됩니다.'}</p>
          </div>
          <div className={styles.finalDetailsCard}>
            <div className={styles.finalDetailsList}>
              {riasecDescList.length > 0 ? (
                riasecDescList.map((info) => (
                  <p key={info.code}>
                    <span className={styles.finalDetailName}>
                      {info.code} {info.name}
                    </span>
                    : {info.description}
                  </p>
                ))
              ) : (
                <p>유형 설명은 추후 제공됩니다.</p>
              )}
            </div>
          </div>
          <div className={styles.jobsCard}>
            <p className={styles.jobsTitle}>추천 직업</p>
            {finalTypeInfo?.job_list ? (
              <div className={styles.jobsList}>
                {finalTypeInfo.job_list
                  .split(',')
                  .map((job) => job.trim())
                  .filter((job) => job.length > 0)
                  .map((job, idx) => (
                    <span key={idx} className={styles.jobTag}>
                      {job}
                    </span>
                  ))}
              </div>
            ) : (
              <p className={styles.jobsEmpty}>추후 추가됩니다.</p>
            )}
          </div>
          <p className={styles.disclaimer}>
            더 자세한 유형별 특성이 궁금하다면,
            <br />
            결과지를 저장해 보세요!
          </p>
        </div>
      </section>

      {/* 하단 액션 */}
      <div className={styles.bottomActions}>
        <PDFDownloadLink
          document={
            <PdfReport
              userName={userName}
              schoolType={schoolType}
              grade={grade}
              region={region}
              dateLabel={savedDateLabel}
              schoolName={schoolName}
              className={className}
              attendanceNum={attendanceNum}
              interestAggs={interestAggs}
              aptitudeAggs={aptitudeAggs}
              valuesAggs={valuesAggs}
              finalCode={finalType.code}
              orderedDetails={finalType.orderedDetails || []}
              subjects={{ s1: subj1, s2: subj2, s3: subj3 }}
            />
          }
          fileName={`진단검사_${userName}_${savedDateShort}.pdf`}
        >
          {({ loading, error, url, blob }) => {
            if (error) {
              console.error('[PDF] generate error:', error)
            }
            console.debug('[PDF] state', {
              loading,
              hasUrl: Boolean(url),
              hasBlob: Boolean(blob),
              interestAggs: interestAggs.length,
              aptitudeAggs: aptitudeAggs.length,
              valuesAggs: valuesAggs.length,
              finalCode: finalType.code,
            })
            return (
              <div className={styles.pdfBottomActions}>
                <button className={styles.pdfBottomButton}>{loading ? 'PDF 생성 중…' : '결과지 저장하기'}</button>
                {error ? (
                  <span className={styles.pdfBottomError}>
                    PDF 생성 오류: {(error as any)?.message || '알 수 없는 오류'}
                  </span>
                ) : null}
              </div>
            )
          }}
        </PDFDownloadLink>
        <button className={styles.homeButton} onClick={goHome}>
          돌아가기
        </button>
      </div>

      </section>
    </main>
    </div>
  )
}
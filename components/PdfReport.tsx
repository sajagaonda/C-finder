'use client'
import React from 'react'
import { Document, Page, Text, View, StyleSheet, Font, Svg, Polygon, Line, Image } from '@react-pdf/renderer'
import {
  summarizeInterestAgg,
  summarizeValuesAgg,
  getInterestDescription,
  getAptitudeDescription,
  getValueDescription,
  buildAptitudeTendencyText,
  buildInterestTendencyText,
  buildValueTendencyText,
  getRiasecTypeInfo,
} from '../utils/util'
import { FINAL_TYPE_DATA } from 'public/data'
import LogoWhite from 'public/LogoWhite.png'
import LogoColor from 'public/LogoColor.png'


try {
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : ''

  // next.config.js에서 현재 배포 대상에 맞춰 주입한 경로를 사용합니다.
  // Cloudflare Workers: ''
  // GitHub Pages: '/C-finder'
  const basePath = process.env.CFINDER_PUBLIC_BASE_PATH ?? ''

  Font.register({
    family: 'Pretendard',
    src: `${origin}${basePath}/fonts/Pretendard-Regular.otf`
  })

  Font.register({
    family: 'Pretendard-Bold',
    src: `${origin}${basePath}/fonts/Pretendard-Bold.otf`
  })
} catch (e) {
  console.error('[PDF] Font register failed', e)
}


export type SubAgg = { subFactor: string; total: number; count: number; avg: number }
export type OrderedDetail = { code: 'R' | 'I' | 'A' | 'S' | 'E' | 'C'; total: number; high: number }

export type PdfReportProps = {
  userName: string
  schoolType: string
  grade: string
  region: string
  dateLabel: string
  schoolName?: string
  className?: string
  attendanceNum?: string | number
  interestAggs: SubAgg[]
  aptitudeAggs: SubAgg[]
  valuesAggs: SubAgg[]
  finalCode: string
  orderedDetails: OrderedDetail[]
  subjects?: { s1?: string; s2?: string; s3?: string }
}

type RadarData = Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>

// RIASEC 고정 페이지(유형별 특성) 데이터 상수
const RIASEC_TRAITS: Array<{
  code: 'R' | 'I' | 'A' | 'S' | 'E' | 'C'
  label: string
  color: string
  core: string
  hashtags: string
  prefer: string
  preferExample: string
  jobs: string
}> = [
  {
    code: 'R',
    label: '현실형',
    color: '#E85A52',
    core: '직접 몸으로 체험하며 눈에 보이는 결과물을 만들어내는 과정을 선호하는 유형',
    hashtags: '#실질적_성과 #현장체험 #실전기술 #정밀한_조작 #노력의_보상',
    prefer: '직접 몸을 움직이고 도구나 기계를 다루는 활동:',
    preferExample: ' 기계 조작 및 설계, 신체 활동, 사물 정비 및 수리, 동식물 재배, 현장 실무 수행',
    jobs: '미용사, 반려동물훈련·상담사, 측량기술사, 방사선사, 항해사, 철도 및 지하철기관사, 자동차정비원, 전기·전자공학시험원, 소방관, 농부, 건설기계운전원, 환경미화원, 조경원, 공예원, 드론 전문가, 목수, 어부, 건설기계공학기술자',
  },
  {
    code: 'I',
    label: '탐구형',
    color: '#7C3AED',
    core: '궁금한 원리를 논리적으로 분석하며 새로운 지식을 찾아가는 과정을 선호하는 유형',
    hashtags: '#지적호기심 #원리파악 #논리적_사고 #전문지식 #탐구의_자유',
    prefer: '지적 호기심을 바탕으로 깊이 생각하고 분석하는 활동:',
    preferExample: ' 학술적 연구 및 조사, 데이터 분석 및 통계 처리, 실험 및 관찰, 이론 수립 및 검증 활동',
    jobs: '기상연구원, 로봇공학기술자, 변리사, 의사, 프로게이머, 정보보호전문가, 생물학연구원, 약학연구원, 데이터마이너, 지리학연구원, 천문학연구원, 수학연구원, 에너지공학기술자, 해양학연구원, 학예사, 스포츠기록분석연구원, 인공지능연구원, 전기공학기술자',
  },
  {
    code: 'A',
    label: '예술형',
    color: '#F59BCB',
    core: '자유롭게 상상하며 자신만의 생각을 독창적인 방식으로 표현하는 활동을 선호하는 유형',
    hashtags: '#창의적_시도 #개성표현 #자유로운_발상 #유연한_생각 #감수성과_공감',
    prefer: '자유롭고 창의적인 아이디어를 예술이나 결과물로 표현하는 활동:',
    preferExample: ' 예술적 창작(미술/음악/문학), 아이디어 기획 및 연출, 감정 표현 및 디자인 작업',
    jobs: '건축가, 웹툰작가, 댄서, 패션디자이너, 화가, 개인미디어콘텐츠제작자(크리에이터), 영화감독, 연기자, 컴퓨터그래픽디자이너, 가수, 조리사 및 주방장, 사진작가, 인테리어디자이너, 작곡가, 성우, 미술감독, 서예가, 제과·제빵사',
  },
  {
    code: 'S',
    label: '사회형',
    color: '#F3A23A',
    core: '타인의 마음에 공감하며 서로 돕고 함께 성장하는 활동을 선호하는 유형',
    hashtags: '#봉사와_나눔 #서로돕기 #사회적_책임 #모두의_행복 #함께_성장',
    prefer: '사람들과 어울리며 타인을 가르치고 도와주는 활동:',
    preferExample: ' 상담 및 심리 지지, 교육 서비스 제공, 봉사활동 및 사회 공헌, 정서적 소통과 중재 활동',
    jobs: '간호사, 교사, 사회복지사, 비행기승무원, 호텔리어, 상담전문가, 유치원교사, 언어치료사, 레크리에이션전문가, 파티플래너, 여행가이드, 성직자, 스포츠코치, 경기심판, 요양보호사, 응급구조사, 사회단체활동가, 노무사',
  },
  {
    code: 'E',
    label: '진취형',
    color: '#2F46C7',
    core: '주도적으로 목표를 세우고 사람들과 함께 성취를 이루는 과정을 선호하는 유형',
    hashtags: '#목표달성 #리더십발휘 #경제적_성공 #인정과_명예 #당당한_도전',
    prefer: '사람들을 이끌고 목표를 달성하기 위해 설득하고 관리하는 활동:',
    preferExample: ' 프로젝트 관리 및 경영, 전략적 협상 및 설득, 의사 결정 주도, 경제적·사회적 영향력 확보 활동',
    jobs: '온라인판매원, 기자, 아나운서, 외교관, 직업군인, 창업가, 자동차영업원, 도시계획가, 마케팅전문가, 경호원, 음식서비스관리자, 금융자산운용가(펀드매니저), 국제무역사무원, 영양사, 국회의원, 상품기획자, 경영·진단전문가, 경영기획사무원',
  },
  {
    code: 'C',
    label: '관습형',
    color: '#2E7D32',
    core: '정해진 규칙에 따라 정보를 정확하게 분류하고 관리하는 방식을 선호하는 유형',
    hashtags: '#질서와_규칙 #꼼꼼한_처리 #신뢰와_정확 #공정한_기준 #계획적_생활',
    prefer: '정해진 규칙과 원칙에 따라 자료를 정리하고 점검하는 활동:',
    preferExample: ' 자료의 체계적 기록 및 분류, 문서 검토 및 보고서 작성, 회계 및 예산 관리, 데이터 처리 지원',
    jobs: '관제사, 기록물관리사, 은행원, 사서, 약사, 감정평가사, 공무원, 회계사, 세무사, 출판물기획자, 관세사, 정보통신관리자, 법무사, 감사사무원, 데이터베이스운영·관리자, 물류사무원, 비서, 산업안전관리원',
  },
]

const RadarSixPdf = ({ data, size = 120 }: { data: RadarData; size?: number }) => {
  const keys: Array<keyof RadarData> = ['R', 'I', 'A', 'S', 'E', 'C']
  const values = keys.map((k) => data[k] || 0)
  const max = 150

  const rawNorm = values.map((v) => v / max)

  const minT = 0.25
  const maxT = 0.8
  const norm = rawNorm.map((n) => minT + (maxT - minT) * n)

  const w = size
  const h = size
  const cx = w / 2
  const cy = h / 2
  const radius = Math.min(w, h) * 0.38
  const steps = 4

  const angleFor = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / keys.length
  const point = (i: number, t: number) => {
    const a = angleFor(i)
    const r = radius * t
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }
  }

  const polygonPoints = norm
    .map((t, i) => {
      const p = point(i, t)
      return `${p.x},${p.y}`
    })
    .join(' ')

  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      {/* grid rings */}
      {Array.from({ length: steps }, (_, s) => (s + 1) / steps).map((t) => (
        <Polygon
          key={t}
          points={keys
            .map((_, i) => {
              const p = point(i, t)
              return `${p.x},${p.y}`
            })
            .join(' ')}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth={1}
        />
      ))}

      {/* axes */}
      {keys.map((_, i) => {
        const p = point(i, 1)
        return <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#E5E7EB" strokeWidth={1} />
      })}

      {/* data polygon */}
      <Polygon points={polygonPoints} fill="#2563EB" fillOpacity={0.18} stroke="#2563EB" strokeWidth={2} />

      {/* labels + values */}
      {keys.map((k, i) => {
        const labelT = 1.05
        const labelP = point(i, labelT)

        const polyT = norm[i]
        const valueT = polyT + (labelT - polyT) * 0.35
        const valueP = point(i, valueT)

        return (
          <>
            <Text
              key={`${k}-label`}
              x={labelP.x}
              y={labelP.y}
              style={{ fontSize: 9 }}
              fill="#6B7280"
              textAnchor="middle"
            >
              {k}
            </Text>

            <Text
              key={`${k}-value`}
              x={valueP.x}
              y={valueP.y}
              style={{ fontSize: 9 }}
              fill="#5777e9"
              textAnchor="middle"
            >
              {values[i]}
            </Text>
          </>
        )
      })}
    </Svg>
  )
}

const styles = StyleSheet.create({
  page: {
    fontFamily: 'Pretendard',
  },
  pageWithHeader: {
    paddingTop: 48,
  },
  titleBox: {
    backgroundColor: '#478AFF',
    paddingTop: 40,
    paddingBottom: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 22,
    fontFamily: 'Pretendard-Bold',
    textAlign: 'left',
    color: '#ffffff',
  },
  logo: {
    width: 74,
    height: 26,
    marginTop: -64,
  },
  subHeader: {
    position: 'absolute',
    top: 16,
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#DAE8FF',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  subHeaderInner: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  subHeaderLogo: {
    width: 74,
    height: 26,
  },
  sectionTitleBox: {
    backgroundColor: '#DBE7FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'Pretendard-Bold',
    textAlign: 'left',
    color: '#3A6EC8',
  },
  contentBox: {
    backgroundColor: '#F2F4F7',
    padding: 8,
    borderRadius: 8,
  },
  section: { marginTop: 8, paddingHorizontal: 16 },
  h2: { fontSize: 12, fontFamily: 'Pretendard-Bold' },
  label: { fontSize: 9, fontFamily: 'Pretendard-Bold' },
  text: { fontSize: 9, lineHeight: 1.6 },
  small: { fontSize: 8, color: '#6b7280' },
  profileGrid: { marginTop: 10, width: '100%' },
  profileRow: { flexDirection: 'row', marginTop: 4, width: '100%' },
  profileKey: { width: 28, fontSize: 9, color: '#9CA3AF', fontFamily: 'Pretendard-Bold', marginRight: 6 },
  profileVal: { flex: 1, fontSize: 9, textAlign: 'left' },
  footer: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: '#DAE8FF',
    paddingTop: 4,
  },
  barBg: { height: 6, backgroundColor: '#f3f4f6', borderRadius: 3 },
  barFillBlue: { height: 6, backgroundColor: '#60a5fa', borderRadius: 3 },
  barFillGreen: { height: 6, backgroundColor: '#10B981', borderRadius: 3 },
  barFillAmber: { height: 6, backgroundColor: '#F59E0B', borderRadius: 3 },
  // --- RIASEC 유형별 특성 페이지 스타일 추가 ---
  riasecTopLine: {
    borderBottomWidth: 1,
    borderBottomColor: '#DAE8FF',
    marginHorizontal: 16,
    marginTop: 8,
  },
  riasecHeaderBand: {
    backgroundColor: '#DBE7FF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 12,
  },
  riasecHeaderTitle: {
    fontSize: 12,
    fontFamily: 'Pretendard-Bold',
    color: '#3A6EC8',
  },
  riasecIntro: {
    paddingHorizontal: 16,
    marginTop: 10,
  },
  riasecIntroText: {
    fontSize: 10,
    lineHeight: 1.6,
    color: '#111827',
  },
  riasecSectionTitle: {
    paddingHorizontal: 16,
    marginTop: 18,
    marginBottom: 10,
    fontSize: 14,
    fontFamily: 'Pretendard-Bold',
    color: '#111827',
  },
  riasecTable: {
    paddingHorizontal: 16,
  },
  riasecTableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#E5E7EB',
  },
  riasecTh: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    color: '#6B7280',
    paddingVertical: 8,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  riasecRow: {
    flexDirection: 'row',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E5E7EB',
  },
  riasecTypeCell: {
    width: 44,
    minHeight: 75,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  riasecTypeCode: {
    fontSize: 14,
    fontFamily: 'Pretendard-Bold',
    color: '#ffffff',
    marginBottom: 6,
  },
  riasecTypeLabel: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    color: '#ffffff',
  },
  riasecTdBold: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    lineHeight: 1.55,
    color: '#111827',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  riasecTd: {
    fontSize: 9,
    lineHeight: 1.55,
    color: '#111827',
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  riasecHashtags: {
    fontSize: 9,
    lineHeight: 1.25,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  // --- 고정 페이지 2: 일관성/변별성 안내 페이지 ---
  guideSectionTitle: {
    paddingHorizontal: 16,
    marginTop: 18,
    fontSize: 14,
    fontFamily: 'Pretendard-Bold',
    color: '#111827',
  },
  guideDesc: {
    paddingHorizontal: 16,
    marginTop: 8,
    fontSize: 10,
    lineHeight: 1.6,
    color: '#111827',
  },
  guideDivider: {
    marginHorizontal: 16,
    marginTop: 14,
  },
  guideTable: {
    paddingHorizontal: 16,
    marginTop: 10,
  },
  guideTableRow: {
    flexDirection: 'row',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E5E7EB',
  },
  guideTableRowTop: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#E5E7EB',
  },
  guideThBlue: {
    backgroundColor: '#4F83FF',
    paddingVertical: 6,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  guideThBlueText: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    color: '#ffffff',
    textAlign: 'center',
  },
  guideThGray: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 7,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  guideThGrayText: {
    fontSize: 8,
    fontFamily: 'Pretendard-Bold',
    textAlign: 'center',
  },
  guideTd: {
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  guideTdText: {
    fontSize: 9,
    lineHeight: 1.6,
    color: '#111827',
  },
  guideCellLeftGray: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 12,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guideCellLeftGrayText: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    color: '#2563EB',
    textAlign: 'center',
  },
  guideCellLeftGrayTextRegular: {
    fontSize: 9,
    fontFamily: 'Pretendard',
    color: '#2563EB',
    textAlign: 'center',
  },
  guideCellTitle: {
    fontSize: 9,
    fontFamily: 'Pretendard-Bold',
    color: '#111827',
    marginBottom: 6,
  },
  guideInnerDivider: {
    borderRightWidth: 1,
    borderRightColor: '#D1D5DB',
  },
})

const Bar = ({
  label,
  value,
  max,
  color,
}: {
  label: string
  value: number
  max: number
  color: 'blue' | 'green' | 'amber'
}) => {
  const ratio = Math.max(0, Math.min(1, value / max))
  const fillStyle =
    color === 'blue' ? styles.barFillBlue : color === 'green' ? styles.barFillGreen : styles.barFillAmber
  return (
    <View style={{ flexDirection: 'row', marginBottom: 8, alignItems: 'center' }}>
      <View style={{ width: 88, alignItems: 'flex-end', marginRight: 8 }}>
        <Text style={styles.small}>{label}</Text>
      </View>

      <View style={{ flexDirection: 'row', flex: 1, alignItems: 'center' }}>
        <View style={[styles.barBg, { flex: 1, marginRight: 4 }]}>
          <View style={[fillStyle, { width: `${ratio * 100}%` }]} />
        </View>
        <Text style={[styles.small, { width: 16, textAlign: 'right' }]}>{Math.round(value)}</Text>
      </View>
    </View>
  )
}

export const PdfReport = ({
  userName,
  schoolType,
  grade,
  region,
  dateLabel,
  schoolName,
  className,
  attendanceNum,
  interestAggs,
  aptitudeAggs,
  valuesAggs,
  finalCode,
  orderedDetails,
  subjects,
}: PdfReportProps) => {
  const radarData: RadarData = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 }
  orderedDetails.forEach((d) => {
    radarData[d.code] = d.total
  })
  const interestSummary = summarizeInterestAgg(interestAggs as any)
  const aptitudeSummary = summarizeInterestAgg(aptitudeAggs as any)
  const valuesSummary = summarizeValuesAgg(valuesAggs as any)

  const interestTendency = buildInterestTendencyText(interestSummary.topList, interestSummary.secondaryList)
  const aptitudeTendency = buildAptitudeTendencyText(aptitudeSummary.topList, aptitudeSummary.secondaryList)
  const valueTendency = buildValueTendencyText(valuesSummary.topList, valuesSummary.secondaryList)
  const finalTypeData = FINAL_TYPE_DATA.find((item) => item.code === finalCode)
  const riasecDescList = React.useMemo(() => {
    const codes = Array.from(new Set((finalCode || '').split('')))
    return codes.map((c) => getRiasecTypeInfo(c as any)).filter((x): x is NonNullable<typeof x> => Boolean(x))
  }, [finalCode])

  return (
    <Document>
      {/* 1페이지 */}
      <Page size="A4" style={styles.page}>
        <View style={[styles.titleBox]}>
          <View>
            <Text style={[styles.title, { marginTop: 16 }]}>
              C-Finder 진단검사 {schoolType === 'MIDDLE' ? '(중학)' : '(고등)'}
            </Text>
            <Text style={styles.title}>종합 분석 보고서</Text>
          </View>
          <Image style={styles.logo} src={LogoWhite.src} />
        </View>
        <View style={styles.sectionTitleBox}>
          <Text style={styles.sectionTitle}>1. {userName} 님의 통합 진로 프로파일</Text>
        </View>
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={[styles.contentBox, { flex: 0.9 }]}>
              <Text style={styles.text}>
                이름  <Text style={{ fontFamily: 'Pretendard-Bold' }}>{userName}</Text>
              </Text>
              <Text style={styles.text}>
                학번{'  '}
                <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                  {grade} {className || '-'}반 {attendanceNum || '-'}번
                </Text>
              </Text>
              <Text style={styles.text}>
                학교  <Text style={{ fontFamily: 'Pretendard-Bold' }}>{schoolName || '-'}</Text>
              </Text>
              <Text style={styles.text}>
                지역  <Text style={{ fontFamily: 'Pretendard-Bold' }}>{region}</Text>
              </Text>
              <Text style={styles.text}>
                검사일  <Text style={{ fontFamily: 'Pretendard-Bold' }}>{dateLabel}</Text>
              </Text>
            </View>
            <View style={[styles.contentBox, { justifyContent: 'center', alignItems: 'stretch', flex: 1.1 }]}>
              <Text style={[styles.h2, { textAlign: 'center' }]}>
                {userName} 님은 {finalCode} - {finalTypeData?.nickname} 입니다
              </Text>

              <View style={styles.profileGrid}>
                <View style={styles.profileRow}>
                  <Text style={styles.profileKey}>흥미</Text>
                  <Text style={styles.profileVal}>
                    {interestSummary.topList && interestSummary.topList.length > 0
                      ? interestSummary.topList.slice(0, 3).join(', ')
                      : '-'}
                  </Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileKey}>적성</Text>
                  <Text style={styles.profileVal}>
                    {aptitudeSummary.topList && aptitudeSummary.topList.length > 0
                      ? aptitudeSummary.topList.slice(0, 3).join(', ')
                      : '-'}
                  </Text>
                </View>

                <View style={styles.profileRow}>
                  <Text style={styles.profileKey}>가치</Text>
                  <Text style={styles.profileVal}>
                    {valuesSummary.topList && valuesSummary.topList.length > 0
                      ? valuesSummary.topList.slice(0, 3).join(', ')
                      : '-'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.sectionTitleBox, { marginTop: 8 }]}>
          <Text style={styles.sectionTitle}>2. 흥미·적성·가치관 프로파일</Text>
        </View>
        <View style={styles.section}>
          <Text style={[styles.h2, { marginHorizontal: 8 }]}>[1] 흥미</Text>
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            <View style={{ flex: 6, marginRight: 8 }}>
              {interestAggs.map((a, idx) => (
                <Bar key={`i-${idx}`} label={a.subFactor} value={a.avg} max={6} color="blue" />
              ))}
            </View>
            <View style={{ flex: 4 }}>
              <View style={styles.contentBox}>
                <Text style={styles.label}>가장 높은 흥미를 보인 분야: </Text>
                <Text style={[styles.text, { marginTop: 8 }]}>
                  {interestSummary.topList && interestSummary.topList.length > 0
                    ? `‘${interestSummary.topList.join('’, ‘')}’ 분야에서 ${
                        interestSummary.topScore
                      }점으로 가장 높은 흥미를 보였습니다.`
                    : '데이터가 충분하지 않습니다.'}
                </Text>
              </View>
              <View style={[styles.contentBox, { marginTop: 8 }]}>
                <Text style={styles.label}>주요 흥미 분야: </Text>
                <Text style={[styles.text, { marginTop: 8 }]}>
                  {interestSummary.highList && interestSummary.highList.length > 0
                    ? `‘${interestSummary.highList.join('’, ‘')}’ 등에서 5점 이상의 높은 흥미를 보였습니다.`
                    : '5점 이상 응답이 없습니다.'}
                </Text>
              </View>
              <View style={[styles.contentBox, { marginTop: 8 }]}>
                <Text style={styles.label}>경향성: </Text>
                <Text style={[styles.text, { marginTop: 8 }]}>
                  {interestTendency.combinedText
                    ? `전반적으로 ${interestTendency.combinedText} 활동에 대한 선호도가 높게 나타납니다.`
                    : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
                </Text>
              </View>
            </View>
          </View>
        </View>
        {/* 1페이지는 여기까지 */}
        <View style={styles.footer} fixed>
          <View
            style={{
              marginHorizontal: 40,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={[styles.small, { flex: 1, textAlign: 'center' }]}>
              <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                C-Finder 진단검사({schoolType === 'MIDDLE' ? '중학' : '고등'}) |
              </Text>
              <Text>{` © ${new Date().getFullYear()} Quest School, Inc. All rights reserved.`}</Text>
            </Text>
            <Text
              style={[styles.small, { textAlign: 'right', color: '#000', fontFamily: 'Pretendard-Bold' }]}
              render={({ pageNumber }) => `${pageNumber}`}
            />
          </View>
        </View>
      </Page>

      {/* 2페이지 이후: 최상위 흥미/적성/가치관 + 최종 유형 */}
      <Page size="A4" style={[styles.page, styles.pageWithHeader]}>
        {/* 컬러 로고 헤더 */}
        <View style={styles.subHeader} fixed>
          <View style={styles.subHeaderInner}>
            <Image style={styles.subHeaderLogo} src={LogoColor.src} />
          </View>
        </View>

        {/* 본문 시작 */}
        <View>
          <View style={[styles.section, { marginTop: 8 }]} wrap={false}>
            {interestSummary.topList && interestSummary.topList.length > 0 && (
              <View style={[styles.contentBox, { marginTop: 8, backgroundColor: '#D2D7DC' }]}>
                <Text style={[styles.label, { marginBottom: 8 }]}>최상위 흥미 분야</Text>
                {interestSummary.topList.map((sf: string) => {
                  const desc = getInterestDescription(sf)
                  return (
                    <Text key={sf} style={[styles.text]}>
                      • {sf}: {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </Text>
                  )
                })}
              </View>
            )}
          </View>

          <View style={[styles.section, { marginTop: 16 }]}>
            <Text style={[styles.h2, { marginHorizontal: 8 }]}>[2] 적성</Text>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <View style={{ flex: 6, marginRight: 8 }}>
                {aptitudeAggs.map((a, idx) => (
                  <Bar key={`i-${idx}`} label={a.subFactor} value={a.avg} max={6} color="green" />
                ))}
              </View>
              <View style={{ flex: 4 }}>
                <View style={styles.contentBox}>
                  <Text style={styles.label}>가장 자신있는 역량: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {aptitudeSummary.topList && aptitudeSummary.topList.length > 0
                      ? `‘${aptitudeSummary.topList.join('’, ‘')}' 영역에서 ${
                          aptitudeSummary.topScore
                        }점으로 가장 높은 적성이 나타났습니다.`
                      : '데이터가 충분하지 않습니다.'}
                  </Text>
                </View>
                <View style={[styles.contentBox, { marginTop: 8 }]}>
                  <Text style={styles.label}>주요 역량: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {aptitudeSummary.highList && aptitudeSummary.highList.length > 0
                      ? `‘${aptitudeSummary.highList.join('’, ‘')}’ 등에서 5점 이상의 높은 적성을 보였습니다.`
                      : '5점 이상 응답이 없습니다.'}
                  </Text>
                </View>
                <View style={[styles.contentBox, { marginTop: 8 }]}>
                  <Text style={styles.label}>경향성: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {aptitudeTendency.combinedText
                      ? `전반적으로 ${aptitudeTendency.combinedText}이 높게 나타납니다.`
                      : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
                  </Text>
                </View>
                {subjects && (subjects.s1 || subjects.s2 || subjects.s3) && (
                  <View style={[styles.contentBox, { marginTop: 8 }]}>
                    <Text style={styles.label}>가장 자신있는 과목:</Text>
                    <View style={{ marginTop: 8 }}>
                      {subjects.s1 ? <Text style={[styles.text]}>1순위: {subjects.s1}</Text> : null}
                      {subjects.s2 ? <Text style={[styles.text]}>2순위: {subjects.s2}</Text> : null}
                      {subjects.s3 ? <Text style={[styles.text]}>3순위: {subjects.s3}</Text> : null}
                    </View>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={[styles.section]} wrap={false}>
            {aptitudeSummary.topList && aptitudeSummary.topList.length > 0 && (
              <View style={[styles.contentBox, { marginTop: 8, backgroundColor: '#D2D7DC' }]}>
                <Text style={[styles.label, { marginBottom: 8 }]}>최상위 적성 능력</Text>
                {aptitudeSummary.topList.map((name: string) => {
                  const desc = getAptitudeDescription(name)
                  return (
                    <Text key={name} style={[styles.text]}>
                      • {name}: {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </Text>
                  )
                })}
              </View>
            )}
          </View>

          <View style={[styles.section, { marginTop: 16 }]} wrap={false}>
            <Text style={[styles.h2, { marginHorizontal: 8 }]}>[3] 가치관</Text>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <View style={{ flex: 6, marginRight: 8 }}>
                {valuesAggs.map((a, idx) => (
                  <Bar key={`v-${idx}`} label={a.subFactor} value={a.total} max={12} color="amber" />
                ))}
              </View>
              <View style={{ flex: 4 }}>
                <View style={styles.contentBox}>
                  <Text style={styles.label}>가장 중요하게 생각하는 가치: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {valuesSummary.topList && valuesSummary.topList.length > 0
                      ? `‘${valuesSummary.topList.join('’, ‘')}’ 영역에서 총합 ${
                          valuesSummary.topTotal
                        }점으로 가장 높게 나타났습니다.`
                      : '데이터가 충분하지 않습니다.'}
                  </Text>
                </View>
                <View style={[styles.contentBox, { marginTop: 8 }]}>
                  <Text style={styles.label}>주요 가치: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {valuesSummary.highList && valuesSummary.highList.length > 0
                      ? `‘${valuesSummary.highList.join('’, ‘')}’ 등에서 총합 10점 이상으로 높은 중요도를 보였습니다.`
                      : '10점 이상 응답이 없습니다.'}
                  </Text>
                </View>
                <View style={[styles.contentBox, { marginTop: 8 }]}>
                  <Text style={styles.label}>경향성: </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {valueTendency.combinedText
                      ? `전반적으로 ${valueTendency.combinedText}을/를 원하는 가치관을 가지고 있습니다.`
                      : '전반적인 경향성은 추후 세부 규칙에 따라 보강합니다.'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.section]} wrap={false}>
            {valuesSummary.topList && valuesSummary.topList.length > 0 && (
              <View style={[styles.contentBox, { marginTop: 16, backgroundColor: '#D2D7DC' }]}>
                <Text style={[styles.label, { marginBottom: 8 }]}>최상위 가치관</Text>
                {valuesSummary.topList.map((name: string) => {
                  const desc = getValueDescription(name)
                  return (
                    <Text key={name} style={[styles.text]}>
                      • {name}: {desc || '해당 분야에 대한 설명은 추후 추가됩니다.'}
                    </Text>
                  )
                })}
              </View>
            )}
          </View>

          <View style={[styles.sectionTitleBox, { marginTop: 8 }]} wrap={false}>
            <Text style={styles.sectionTitle}>3. 최종 유형</Text>
          </View>
          <View style={styles.section} wrap={false}>
            <View style={{ flexDirection: 'row', marginTop: 8 }}>
              <View style={{ flex: 6, alignItems: 'center', marginRight: 8, justifyContent: 'center' }}>
                <RadarSixPdf data={radarData} size={300} />
              </View>
              <View style={{ flex: 4 }}>
                <View style={[styles.contentBox, { justifyContent: 'flex-end', marginTop: 30 }]}>
                  <Text style={styles.h2}>
                    {finalCode} - {finalTypeData?.nickname || ''}
                  </Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {finalTypeData?.feature || '추후 추가 예정입니다.'}
                  </Text>
                </View>
                <View style={[styles.contentBox, { marginTop: 8, backgroundColor: '#F2F4F7' }]}>
                  <View>
                    {riasecDescList.length > 0 ? (
                      riasecDescList.map((info) => (
                        <Text key={info.code} style={styles.text}>
                          <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                            {info.code} {info.name}
                          </Text>
                          : {info.description}
                        </Text>
                      ))
                    ) : (
                      <Text style={styles.text}>유형 설명은 추후 제공됩니다.</Text>
                    )}
                  </View>
                </View>
                <View style={[styles.contentBox, { marginTop: 8, backgroundColor: '#D2D7DC' }]}>
                  <Text style={styles.label}>추천 직업</Text>
                  <Text style={[styles.text, { marginTop: 8 }]}>
                    {finalTypeData?.job_list || '추후 추가 예정입니다.'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* 2페이지 이후 푸터 */}
        <View style={styles.footer} fixed>
          <View
            style={{
              marginHorizontal: 40,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={[styles.small, { flex: 1, textAlign: 'center' }]}>
              <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                C-Finder 진단검사({schoolType === 'MIDDLE' ? '중학' : '고등'}) |
              </Text>
              <Text>{` © ${new Date().getFullYear()} Quest School, Inc. All rights reserved.`}</Text>
            </Text>
            <Text
              style={[styles.small, { textAlign: 'right', color: '#000', fontFamily: 'Pretendard-Bold' }]}
              render={({ pageNumber }) => `${pageNumber}`}
            />
          </View>
        </View>
      </Page>
      {/* 고정 페이지 1: RIASEC 유형별 특성 */}
      <Page size="A4" style={[styles.page, styles.pageWithHeader]}>
        {/* 컬러 로고 헤더 */}
        <View style={styles.subHeader} fixed>
          <View style={styles.subHeaderInner}>
            <Image style={styles.subHeaderLogo} src={LogoColor.src} />
          </View>
        </View>

        {/* 본문 */}
        <View style={{ marginTop: 8 }}>
          <View style={[styles.sectionTitleBox, { marginTop: 8 }]}>
            <Text style={styles.sectionTitle}>Holland 성격유형으로 보는 진로 특성</Text>
          </View>

          <View style={styles.riasecIntro}>
            <Text style={styles.riasecIntroText}>
              본 검사는 홀랜드의 성격유형(RIASEC) 이론을 바탕으로 진로 탐색의 핵심인 흥미, 적성, 가치관을 하나의 검사로
              통합하여 나만의 진로 프로파일을 제시합니다. RIASEC 유형과 세부 채점 결과를 통해 자신에 대한 이해를 넓히고,
              나의 진로 방향을 스스로 설계하는 데에 활용해 보세요.
            </Text>
          </View>

          <Text style={styles.riasecSectionTitle}>RIASEC 유형별 특성</Text>

          <View style={styles.riasecTable}>
            <View style={styles.riasecTableHeaderRow}>
              <View style={{ width: 44 }}>
                <Text style={styles.riasecTh}>유형</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riasecTh}>핵심 성향</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.riasecTh}>선호하는 활동</Text>
              </View>
              <View style={{ flex: 1.1 }}>
                <Text style={styles.riasecTh}>관련 직업</Text>
              </View>
            </View>

            {RIASEC_TRAITS.map((row) => (
              <View key={row.code} style={styles.riasecRow} wrap={false}>
                <View style={[styles.riasecTypeCell, { backgroundColor: row.color }]}>
                  <Text style={styles.riasecTypeCode}>{row.code}</Text>
                  <Text style={styles.riasecTypeLabel}>{row.label}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.riasecTdBold}>{row.core}</Text>
                  <Text style={[styles.riasecHashtags, { color: row.color }]}>{row.hashtags}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.riasecTd}>
                    <Text style={styles.riasecTdBold}>{row.prefer}</Text>
                    {row.preferExample}
                  </Text>
                </View>

                <View style={{ flex: 1.1 }}>
                  <Text style={styles.riasecTd}>{row.jobs}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* 푸터 */}
        <View style={styles.footer} fixed>
          <View
            style={{
              marginHorizontal: 40,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={[styles.small, { flex: 1, textAlign: 'center' }]}>
              <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                C-Finder 진단검사({schoolType === 'MIDDLE' ? '중학' : '고등'}) |
              </Text>
              <Text>{` © ${new Date().getFullYear()} Quest School, Inc. All rights reserved.`}</Text>
            </Text>
            <Text
              style={[styles.small, { textAlign: 'right', color: '#000', fontFamily: 'Pretendard-Bold' }]}
              render={({ pageNumber }) => `${pageNumber}`}
            />
          </View>
        </View>
      </Page>

      {/* 고정 페이지 2: (추후 내용 추가) */}
      <Page size="A4" style={[styles.page, styles.pageWithHeader]}>
        {/* 컬러 로고 헤더 */}
        <View style={styles.subHeader} fixed>
          <View style={styles.subHeaderInner}>
            <Image style={styles.subHeaderLogo} src={LogoColor.src} />
          </View>
        </View>

        {/* 본문 */}
        <View style={{ marginTop: 8 }}>
          <View style={[styles.sectionTitleBox, { marginTop: 8 }]}>
            <Text style={styles.sectionTitle}>Holland 성격유형으로 보는 진로 특성</Text>
          </View>

          {/* 일관성 */}
          <Text style={styles.guideSectionTitle}>일관성</Text>
          <Text style={styles.guideDesc}>
            일관성이란 내가 가진 상위 유형들이 얼마나 관련되어 있는지를 나타내는 기준을 말합니다.
            {'\n'}육각형 모델에서 서로 옆에 위치한 유형은 성격 특성이 유사하고, 대각선 맞은편에 위치한 유형끼리는 반대
            특성을 가지고 있다고 볼 수 있습니다.
          </Text>

          <View style={styles.guideTable}>
            {/* 헤더(파랑) */}
            <View style={styles.guideTableRowTop}>
              <View style={[styles.guideThBlue, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideThBlueText}>진로 특성이 일관된 상태 (높은 일관성)</Text>
              </View>
              <View style={[styles.guideThBlue, { flex: 1 }]}>
                <Text style={styles.guideThBlueText}>진로 특성이 복합적인 상태 (낮은 일관성)</Text>
              </View>
            </View>

            {/* 서브 헤더(회색) */}
            <View style={styles.guideTableRow}>
              <View style={[styles.guideThGray, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideThGrayText}>
                  육각형 그래프에서 서로 이웃한 유형이 1, 2위로 나타난 경우입니다.
                </Text>
              </View>
              <View style={[styles.guideThGray, { flex: 1 }]}>
                <Text style={styles.guideThGrayText}>
                  육각형 그래프에서 서로 마주보는 반대편 유형이 1, 2위로 나타난 경우
                </Text>
              </View>
            </View>

            {/* 본문 */}
            <View style={styles.guideTableRow}>
              <View style={[styles.guideTd, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideTdText}>
                  나만의 고유한 진로 특성이 일관된 방향으로 나타납니다.{'\n'}진로 방향을 정할 때 내적 고민이 적고,
                  목표를 세우고 실천하는 과정에서 보다 높은 안정감을 발휘할 수 있습니다.
                  {'\n'}이러한 선명한 진로 특성은 자신의 전문성을 더욱 깊고 단단하게 쌓아가는 데에 큰 도움이 됩니다.
                </Text>
              </View>
              <View style={[styles.guideTd, { flex: 1 }]}>
                <Text style={styles.guideTdText}>
                  서로 상반된 특성을 함께 가지고 있어 진로 선택 시 고민이 생길 수 있습니다.
                  {'\n'}이럴 때는 자신에게 더 중요한 가치가 무엇인지 '우선순위'를 정해 차근차근 준비해 나가는 과정이
                  필요합니다.
                  {'\n'}또는 서로 다른 두 분야를 묶어 독창적인 진로를 만들어가는 '융합적 기회'를 발견할 수도 있습니다.
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.guideDivider} />

          {/* 변별성 */}
          <Text style={styles.guideSectionTitle}>변별성</Text>
          <Text style={styles.guideDesc}>
            변별성이란 나의 진로 특성이 특정 분야에 얼마나 집중되어 있는지와 스스로 얼마나 확신을 가지고 있는지를
            보여주는 기준을 말합니다.
            {'\n'}육각형 그래프의 모양이 한쪽으로 뾰족할수록 진로 특성이 선명하게 발달한 상태이며, 그래프의 전체적인
            크기가 클수록 해당 특성에 대한 확신과 준비 수준이 높다고 볼 수 있습니다.
          </Text>

          <View style={styles.guideTable}>
            {/* 헤더(파랑) */}
            <View style={styles.guideTableRowTop}>
              <View style={[styles.guideThBlue, { width: 57 }]}>
                <Text style={styles.guideThBlueText}> </Text>
              </View>

              <View style={[styles.guideThBlue, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideThBlueText}>한쪽이 두드러진 모양 (높은 변별도)</Text>
              </View>

              <View style={[styles.guideThBlue, { flex: 1 }]}>
                <Text style={styles.guideThBlueText}>전반적으로 둥근 모양 (낮은 변별도)</Text>
              </View>
            </View>

            {/* 높은 점수 */}
            <View style={styles.guideTableRow}>
              <View style={[styles.guideCellLeftGray, { width: 57 }]}>
                <Text style={styles.guideCellLeftGrayText}>
                  높은 점수{`\n`}
                  <Text style={styles.guideCellLeftGrayTextRegular}>(높은 진로{`\n`}몰입도)</Text>
                </Text>
              </View>
              <View style={[styles.guideTd, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideCellTitle}>확고한 진로 정체성</Text>
                <Text style={styles.guideTdText}>
                  특정 분야에 대한 관심과 적성이 매우 뚜렷한 상태입니다.
                  {'\n'}이미 자신의 강점을 잘 파악하고 있어 목표를 향해 나아가는 추진력을 발휘하기 좋습니다.
                </Text>
              </View>
              <View style={[styles.guideTd, { flex: 1 }]}>
                <Text style={styles.guideCellTitle}>풍부한 잠재력 보유</Text>
                <Text style={styles.guideTdText}>
                  여러 분야에 걸쳐 높은 관심과 진로 특성을 가지고 있습니다.
                  {'\n'}다양한 가능성을 효율적으로 발휘하기 위해, 나만의 우선순위를 정해 선택과 집중을 시도해 보는 것이
                  도움이 됩니다.
                </Text>
              </View>
            </View>

            {/* 낮은 점수 */}
            <View style={styles.guideTableRow}>
              <View style={[styles.guideCellLeftGray, { width: 57 }]}>
                <Text style={styles.guideCellLeftGrayText}>
                  낮은 점수{`\n`}
                  <Text style={styles.guideCellLeftGrayTextRegular}>(낮은 진로{`\n`}몰입도)</Text>
                </Text>
              </View>
              <View style={[styles.guideTd, styles.guideInnerDivider, { flex: 1 }]}>
                <Text style={styles.guideCellTitle}>방향 탐색 및 역량 강화 단계</Text>
                <Text style={styles.guideTdText}>
                  관심의 방향은 어느 정도 잡혀 있으나, 아직 실질적인 경험이나 정보가 조금 더 필요한 상태입니다.
                  {'\n'}관심 분야의 구체적인 진로·직업 정보를 수집하며 나만의 강점을 키워가는 것이 도움이 됩니다.
                </Text>
              </View>
              <View style={[styles.guideTd, { flex: 1 }]}>
                <Text style={styles.guideCellTitle}>자기 이해 및 경험 확장 단계</Text>
                <Text style={styles.guideTdText}>
                  현재 뚜렷하게 나타나는 관심 분야가 없어, 전반적인 진로 활동에 대한 의욕이 낮을 수 있습니다.
                  {'\n'}성급하게 결정하기보다 과거에 즐거웠던 작은 경험이나 잘했던 일은 무엇이었는지 떠올려보는 작은
                  시도들이 진로 방향을 찾는 데에 도움이 될 수 있습니다.
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 푸터 */}
        <View style={styles.footer} fixed>
          <View
            style={{
              marginHorizontal: 40,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Text style={[styles.small, { flex: 1, textAlign: 'center' }]}>
              <Text style={{ fontFamily: 'Pretendard-Bold' }}>
                C-Finder 진단검사({schoolType === 'MIDDLE' ? '중학' : '고등'}) |
              </Text>
              <Text>{` © ${new Date().getFullYear()} Quest School, Inc. All rights reserved.`}</Text>
            </Text>
            <Text
              style={[styles.small, { textAlign: 'right', color: '#000', fontFamily: 'Pretendard-Bold' }]}
              render={({ pageNumber }) => `${pageNumber}`}
            />
          </View>
        </View>
      </Page>
    </Document>
  )
}
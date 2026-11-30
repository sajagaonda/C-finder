// UNIQ 공통 스코어 자료형 & 빌더 (1111/2222 공용)
// 프리셋은 uniqMiddle(중학생) 템플릿을 기준으로 메타만 활용하고,
// question/scoreRange는 버린 후 응답 score만 붙여서 사용한다.

import {
  APTITUDE_DESC,
  INTEREST_DESC,
  VALUE_DESC,
  INTEREST_TENDENCY_TYPE,
  INTEREST_TENDENCY_TEXT,
  APTITUDE_TENDENCY_TYPE,
  APTITUDE_TENDENCY_TEXT,
  VALUE_TENDENCY_TYPE,
  VALUE_TENDENCY_TEXT,
} from "public/data"
import { PRESET_MIDDLE_1111 } from "data/uniqMiddle"

export type RIASEC = 'R' | 'I' | 'A' | 'S' | 'E' | 'C'

// 프리셋에서 보존할 최소 메타
export type PresetMeta = {
  qNo: number            // 절대 문항번호 (1..N)
  domain: string         // '흥미' | '적성' | '가치관' | ...
  subFactor: string      // 하위요인
  type: RIASEC[]         // RIASEC 태그 (최대 3개)
}

// 응답이 결합된 최종 단위 자료형
export type ScoredItem = PresetMeta & {
  score: number          // 응답 점수 (1111/2222는 1~6 그대로)
}

// answers 문자열("1=4 2=6 3=2 ...")을 맵으로 파싱
export const parseAnswersString = (answers: string): Record<number, number> => {
  if (!answers) return {}
  return answers
    .trim()
    .split(/\s+/)
    .reduce<Record<number, number>>((acc, pair) => {
      const [q, s] = pair.split('=')
      const qNo = Number(q)
      const score = Number(s)
      if (Number.isFinite(qNo) && Number.isFinite(score)) acc[qNo] = score
      return acc
    }, {})
}

// uniqMiddle 템플릿(1111 기준)에서 메타를 추출하여, 응답 맵과 매칭해 ScoredItem[] 생성
export const buildScoredFromMiddleTemplate = (
  uniqMiddleTemplate: Array<{ domain: string; subFactor: string; type: RIASEC[] }>,
  responsesMap: Record<number, number>,
  options?: { startFrom?: number; endAt?: number }
): ScoredItem[] => {
  const startFrom = options?.startFrom ?? 7 
  const endAt = options?.endAt ?? uniqMiddleTemplate.length

  const items: ScoredItem[] = []
  for (let i = startFrom; i <= endAt; i++) {
    const preset = uniqMiddleTemplate[i - 1]
    if (!preset) continue
    const score = Number(responsesMap[i])
    if (!Number.isFinite(score)) continue

    items.push({
      qNo: i,
      domain: preset.domain,
      subFactor: preset.subFactor,
      type: Array.isArray(preset.type) ? preset.type : [],
      score,
    })
  }
  return items
}

// --- UNIQ 결과 요약 유틸 (흥미/도메인 공통) ---
export type SubfactorAgg = { subFactor: string; total: number; count: number; avg: number }

/** 특정 도메인(예: '흥미')의 하위요인별 합/평균 집계 */
export const aggregateBySubFactor = (scored: ScoredItem[], domain: string): SubfactorAgg[] => {
  const map = new Map<string, { total: number; count: number }>()
  scored.forEach((it) => {
    if (it.domain !== domain) return
    const cur = map.get(it.subFactor) || { total: 0, count: 0 }
    cur.total += it.score
    cur.count += 1
    map.set(it.subFactor, cur)
  })
  return Array.from(map.entries()).map(([subFactor, v]) => ({
    subFactor,
    total: v.total,
    count: v.count,
    avg: v.count ? v.total / v.count : 0,
  }))
}

/** 상위/주요 흥미 분야 산출: 최고점 목록, 2순위 목록, 5점 이상 목록 */
export const summarizeInterestAgg = (aggs: SubfactorAgg[]) => {
  if (aggs.length === 0) {
    return {
      topScore: 0,
      topList: [] as string[],
      secondaryScore: 0,
      secondaryList: [] as string[],
      highList: [] as string[],
    }
  }

  const sorted = [...aggs].sort((a, b) => b.avg - a.avg)

  const topScoreRaw = sorted[0].avg
  const topScore = Number(topScoreRaw.toFixed(2))
  const topList = sorted
    .filter((a) => Math.abs(a.avg - topScoreRaw) < 1e-9)
    .map((a) => a.subFactor)

  const remaining = sorted.filter((a) => a.avg < topScoreRaw - 1e-9)
  let secondaryScore = 0
  let secondaryList: string[] = []
  if (remaining.length > 0) {
    const secondaryScoreRaw = remaining[0].avg
    secondaryScore = Number(secondaryScoreRaw.toFixed(2))
    secondaryList = remaining
      .filter((a) => Math.abs(a.avg - secondaryScoreRaw) < 1e-9)
      .map((a) => a.subFactor)
  }

  const highList = sorted.filter((a) => a.avg >= 5).map((a) => a.subFactor)

  return { topScore, topList, secondaryScore, secondaryList, highList }
}

// --- 공통 경향성 텍스트 빌더 (흥미/적성/가치관 공용) ---
type Origin = 'top' | 'secondary'

type TendencyRank<Attr extends string> = {
  attribute: Attr
  score: number
  subFactors: string[]
  text: string
}

export type TendencyTextResult<Attr extends string> = {
  ranks: TendencyRank<Attr>[]
  top1Text?: string
  top2Text?: string
  top3Text?: string
  combinedText: string
}

type TendencyTypeMap<Attr extends string> = Record<
  string,
  {
    main: Attr
    sub?: Attr
  }
>

type TendencyLabelMap<Attr extends string> = Record<Attr, string>

const buildTendencyText = <Attr extends string>(
  topList: string[],
  secondaryList: string[],
  options: {
    typeMap: TendencyTypeMap<Attr>
    labelMap: TendencyLabelMap<Attr>
    attributeOrder: Attr[]
  }
): TendencyTextResult<Attr> => {
  const { typeMap, labelMap, attributeOrder } = options

  const scores: Partial<Record<Attr, number>> = {}
  const sources: Partial<Record<Attr, { subFactor: string; origin: Origin }[]>> = {}

  const addScore = (attr: Attr | undefined, delta: number, subFactor: string, origin: Origin) => {
    if (!attr) return
    scores[attr] = (scores[attr] ?? 0) + delta
    const list = (sources[attr] ??= [])
    // 동일 subFactor는 한 번만 추가
    if (!list.some((s) => s.subFactor === subFactor)) {
      list.push({ subFactor, origin })
    }
  }

  // 1) toplist: main +2, sub +1
  topList.forEach((subFactor) => {
    const mapping = typeMap[subFactor]
    if (!mapping) return
    addScore(mapping.main, 2, subFactor, 'top')
    if (mapping.sub) {
      addScore(mapping.sub, 1, subFactor, 'top')
    }
  })

  // 2) secondaryList: main +2
  secondaryList.forEach((subFactor) => {
    const mapping = typeMap[subFactor]
    if (!mapping) return
    addScore(mapping.main, 2, subFactor, 'secondary')
  })

  const attrs = Object.keys(scores) as Attr[]
  if (attrs.length === 0) {
    return {
      ranks: [],
      combinedText: '',
    }
  }

  const priorityIndex: Record<Attr, number> = attributeOrder.reduce(
    (acc, key, idx) => {
      acc[key] = idx
      return acc
    },
    {} as Record<Attr, number>
  )

  const sortedAttrs = [...attrs].sort((a, b) => {
    const sa = scores[a] ?? 0
    const sb = scores[b] ?? 0
    if (sb !== sa) return sb - sa
    return (priorityIndex[a] ?? 999) - (priorityIndex[b] ?? 999)
  })

  const top1 = sortedAttrs[0]
  const top2 = sortedAttrs[1]
  const top3 = sortedAttrs[2]

  const topRanks: Attr[] = []

  if (top1) topRanks.push(top1)
  if (top2) topRanks.push(top2)

  if (top3 && top2) {
    const score2 = scores[top2] ?? 0
    const score3 = scores[top3] ?? 0
    if (score3 > score2 / 2) {
      topRanks.push(top3)
    }
  }

  const buildSubFactorList = (attr: Attr): string[] => {
    const list = sources[attr] ?? []
    const ordered = [...list] // 이미 toplist → secondaryList 순으로 push 되어 있음
    const picked: string[] = []
    for (const item of ordered) {
      if (!picked.includes(item.subFactor)) {
        picked.push(item.subFactor)
      }
      if (picked.length >= 2) break
    }
    return picked
  }

  const ranks: TendencyRank<Attr>[] = topRanks.map((attr) => {
    const label = labelMap[attr]
    const subFactors = buildSubFactorList(attr)
    const text = label
      ? subFactors.length > 0
        ? `${label}(${subFactors.join(', ')})`
        : label
      : ''
    return {
      attribute: attr,
      score: scores[attr] ?? 0,
      subFactors,
      text,
    }
  })

  const [rank1, rank2, rank3] = ranks
  const combinedText = ranks
    .map((r) => r.text)
    .filter((t) => t && t.trim().length > 0)
    .join(', ')

  return {
    ranks,
    top1Text: rank1?.text,
    top2Text: rank2?.text,
    top3Text: rank3?.text,
    combinedText,
  }
}

// --- 흥미 전용 래퍼 ---
type InterestAttribute = keyof typeof INTEREST_TENDENCY_TEXT

const INTEREST_ATTRIBUTE_ORDER: InterestAttribute[] = [
  'I-1',
  'I-2',
  'R-1',
  'R-2',
  'A-1',
  'A-2',
  'S-1',
  'S-2',
  'E-1',
  'E-2',
  'C',
]

export type InterestTendencyTextResult = TendencyTextResult<InterestAttribute>

export const buildInterestTendencyText = (
  topList: string[],
  secondaryList: string[]
): InterestTendencyTextResult => {
  return buildTendencyText<InterestAttribute>(topList, secondaryList, {
    typeMap: INTEREST_TENDENCY_TYPE as TendencyTypeMap<InterestAttribute>,
    labelMap: INTEREST_TENDENCY_TEXT as TendencyLabelMap<InterestAttribute>,
    attributeOrder: INTEREST_ATTRIBUTE_ORDER,
  })
}

// 적성/가치관용 빌더는 위와 같이 동일 패턴으로 구현됨

// --- 적성 전용 래퍼 ---
type AptitudeAttribute = keyof typeof APTITUDE_TENDENCY_TEXT

const APTITUDE_ATTRIBUTE_ORDER: AptitudeAttribute[] = ['T-1', 'T-2', 'T-3', 'T-4', 'T-5']

export type AptitudeTendencyTextResult = TendencyTextResult<AptitudeAttribute>

export const buildAptitudeTendencyText = (
  topList: string[],
  secondaryList: string[]
): AptitudeTendencyTextResult => {
  return buildTendencyText<AptitudeAttribute>(topList, secondaryList, {
    typeMap: APTITUDE_TENDENCY_TYPE as TendencyTypeMap<AptitudeAttribute>,
    labelMap: APTITUDE_TENDENCY_TEXT as TendencyLabelMap<AptitudeAttribute>,
    attributeOrder: APTITUDE_ATTRIBUTE_ORDER,
  })
}

// --- 가치관 전용 래퍼 ---
type ValueAttribute = keyof typeof VALUE_TENDENCY_TEXT

const VALUE_ATTRIBUTE_ORDER: ValueAttribute[] = ['V-1', 'V-2', 'V-3', 'V-4']

export type ValueTendencyTextResult = TendencyTextResult<ValueAttribute>

export const buildValueTendencyText = (
  topList: string[],
  secondaryList: string[]
): ValueTendencyTextResult => {
  return buildTendencyText<ValueAttribute>(topList, secondaryList, {
    typeMap: VALUE_TENDENCY_TYPE as TendencyTypeMap<ValueAttribute>,
    labelMap: VALUE_TENDENCY_TEXT as TendencyLabelMap<ValueAttribute>,
    attributeOrder: VALUE_ATTRIBUTE_ORDER,
  })
}

export const getInterestDescription = (subFactor: string) => INTEREST_DESC[subFactor]
export const getAptitudeDescription = (subFactor: string) => APTITUDE_DESC[subFactor]
export const getValueDescription = (subFactor: string) => VALUE_DESC[subFactor]
// --- 가치관 전용 집계/요약 ---
export const MAX_PER_ITEM = 6
export const ITEMS_PER_VALUE_SUBFACTOR = 2
export const MAX_VALUE_SUBFACTOR_TOTAL = MAX_PER_ITEM * ITEMS_PER_VALUE_SUBFACTOR 

/** 가치관 도메인: subFactor별 2문항 총합(total)과 평균(avg) 반환 */
export const aggregateValuesBySubFactor = (scored: ScoredItem[]) => {
  const map = new Map<string, { total: number; count: number }>()
  scored.forEach((it) => {
    if (it.domain !== '가치관') return
    const cur = map.get(it.subFactor) || { total: 0, count: 0 }
    cur.total += it.score
    cur.count += 1
    map.set(it.subFactor, cur)
  })
  return Array.from(map.entries()).map(([subFactor, v]) => ({
    subFactor,
    total: v.total,
    count: v.count,
    avg: v.count ? v.total / v.count : 0,
  }))
}

/** 가치관 요약: 총합 기준으로 최상위/2순위/주요(총합>=10) 산출 */
export const summarizeValuesAgg = (aggs: { subFactor: string; total: number }[]) => {
  if (aggs.length === 0) {
    return {
      topTotal: 0,
      topList: [] as string[],
      secondaryTotal: 0,
      secondaryList: [] as string[],
      highList: [] as string[],
    }
  }

  const sorted = [...aggs].sort((a, b) => b.total - a.total)

  const topTotal = sorted[0].total
  const topList = sorted.filter((a) => a.total === topTotal).map((a) => a.subFactor)

  const remaining = sorted.filter((a) => a.total < topTotal)
  let secondaryTotal = 0
  let secondaryList: string[] = []
  if (remaining.length > 0) {
    const secondTotal = remaining[0].total
    secondaryTotal = secondTotal
    secondaryList = remaining.filter((a) => a.total === secondTotal).map((a) => a.subFactor)
  }

  const highList = sorted.filter((a) => a.total >= 10).map((a) => a.subFactor) 

  return { topTotal, topList, secondaryTotal, secondaryList, highList }
}

// --- 최종 유형 산출 (규칙: 총점 → 고득점 문항수 → RIASEC 표준순) ---
export const computeFinalRIASECByRules = (
  scored: ScoredItem[],
  opts?: {
    weights?: [number, number, number] // 총점 집계 시 type[0..2] 가중치 (기본 [1,1,1])
    highThreshold?: number // 고득점 문항 기준 (기본 5)
    take?: number // 최종 코드 길이 (기본 2)
  }
) => {
  const weights = opts?.weights ?? [1, 1, 1]
  const highThreshold = opts?.highThreshold ?? 5
  const take = Math.max(1, opts?.take ?? 2)

  const codes: RIASEC[] = ['R','I','A','S','E','C']
  const totals: Record<RIASEC, number> = { R:0, I:0, A:0, S:0, E:0, C:0 }
  const highCounts: Record<RIASEC, number> = { R:0, I:0, A:0, S:0, E:0, C:0 }

  // 1) 총점 및 2) 고득점 문항 수 집계
  scored.forEach(it => {
    const [w1, w2, w3] = weights
    if (it.type[0]) totals[it.type[0]] += it.score * w1
    if (it.type[1]) totals[it.type[1]] += it.score * w2
    if (it.type[2]) totals[it.type[2]] += it.score * w3

    if (it.score >= highThreshold) {
      // 문항의 type에 포함된 모든 코드에 대해 고득점 카운트 +1
      it.type.forEach(code => {
        if (code) highCounts[code] += 1
      })
    }
  })

  // 정렬 규칙: 총점 내림차순 → 고득점 문항수 내림차순 → RIASEC 표준순(R>I>A>S>E>C)
  const priorityIndex: Record<RIASEC, number> = { R:0, I:1, A:2, S:3, E:4, C:5 }
  const ordered = [...codes].sort((a, b) => {
    const dt = totals[b] - totals[a]
    if (dt !== 0) return dt
    const dh = highCounts[b] - highCounts[a]
    if (dh !== 0) return dh
    return priorityIndex[a] - priorityIndex[b]
  })

  const finalCodes = ordered.slice(0, take)
  const code = finalCodes.join('')

  // 상세 리턴 (디버깅/리포트용)
  const details = ordered.map(k => ({ code: k, total: totals[k], high: highCounts[k] }))

  return { code, orderedDetails: details, totals, highCounts }
}

// RIASEC 순서 고정
const RIASEC_ORDER: RIASEC[] = ['R', 'I', 'A', 'S', 'E', 'C']
export type UserProfileVector = {
  interestScores: number[]
  aptitudeScores: number[]
  valueScores: number[]
  riasecScores: number[]
}


export const buildUserProfileFromLatestItem = (latestItem: any): UserProfileVector => {
  const answersStr: string = latestItem?.assessmentContent ?? ''
  const responsesMap = parseAnswersString(answersStr)

  const scored = buildScoredFromMiddleTemplate(PRESET_MIDDLE_1111, responsesMap)

  const interestAggs = aggregateBySubFactor(scored, '흥미')
  const aptitudeAggs = aggregateBySubFactor(scored, '적성')
  const valueAggs = aggregateValuesBySubFactor(scored) // 가치관 전용 집계

  const interestScores = interestAggs.map((x) => Number(x.avg.toFixed(2)))
  const aptitudeScores = aptitudeAggs.map((x) => Number(x.avg.toFixed(2)))
  const valueScores = valueAggs.map((x) => Number(x.avg.toFixed(2)))
  const { totals } = computeFinalRIASECByRules(scored)
  const riasecScores = RIASEC_ORDER.map((code) => totals[code])

  return {
    interestScores,
    aptitudeScores,
    valueScores,
    riasecScores,
  }
}

// --- RIASEC 유형 기본 설명(해시태그 제외) ---
export type RiasecTypeInfo = {
  code: RIASEC
  name: string
  description: string
}

export const RIASEC_TYPE_INFO: RiasecTypeInfo[] = [
  {
    code: 'R',
    name: '현실형',
    description: '직접 몸으로 체험하며 눈에 보이는 결과물을 만들어내는 과정을 선호하는 유형',
  },
  {
    code: 'I',
    name: '탐구형',
    description: '궁금한 원리를 논리적으로 분석하며 새로운 지식을 찾아가는 과정을 선호하는 유형',
  },
  {
    code: 'A',
    name: '예술형',
    description: '자유롭게 상상하며 자신만의 생각을 독창적인 방식으로 표현하는 활동을 선호하는 유형',
  },
  {
    code: 'S',
    name: '사회형',
    description: '타인의 마음에 공감하며 서로 돕고 함께 성장하는 활동을 선호하는 유형',
  },
  {
    code: 'E',
    name: '진취형',
    description: '주도적으로 목표를 세우고 사람들과 함께 성취를 이루는 과정을 선호하는 유형',
  },
  {
    code: 'C',
    name: '관습형',
    description: '정해진 규칙에 따라 정보를 정확하게 분류하고 관리하는 방식을 선호하는 유형',
  },
]

export const getRiasecTypeInfo = (code: RIASEC) => RIASEC_TYPE_INFO.find((x) => x.code === code)


// UNIQ 진단검사 - 고등학생(2222) 문항 데이터
// 점수: 1~6 Likert
// RIASEC type은 하위요인별 매핑표를 통해 자동으로 주입합니다.

export type HighPresetItem = {
  question: string
  domain: string
  subFactor: string
  type: ('R' | 'I' | 'A' | 'S' | 'E' | 'C')[]
  scoreRange: [number, number]
}

type RIASEC = HighPresetItem['type'][number]

/**
 * 고등학생용 하위요인 → RIASEC 매핑표
 *
 * 기존 파일의 모든 type이 []였기 때문에 computeFinalRIASECByRules()가
 * 어느 문항 점수도 R/I/A/S/E/C에 더하지 못했고, 레이더 차트가 전부 0이었습니다.
 *
 * 배열 순서는 주 유형 → 보조 유형 순서입니다.
 * 현재 결과 페이지의 weights가 [1, 1, 1]이라면 순서별 가중치는 동일합니다.
 */
const HIGH_RIASEC_BY_SUBFACTOR: Record<string, RIASEC[]> = {
  // 흥미
  'AI·컴퓨터·정보보안': ['I', 'C', 'R'],
  '자연과학·탐구': ['I'],
  '전기·전자·로봇': ['R', 'I'],
  '기계·자동차': ['R', 'I'],
  '건축': ['A', 'R', 'I'],
  '화학·소재기술': ['I', 'R'],
  '에너지': ['I', 'R'],
  '환경공학': ['I', 'R', 'S'],
  '경영·기획·마케팅': ['E', 'C', 'A'],
  '사무·회계': ['C', 'E'],
  '금융·경제': ['E', 'C', 'I'],
  '법률': ['E', 'I', 'S'],
  '행정·정책': ['E', 'C', 'S'],
  '공공안전·치안': ['R', 'E', 'S'],
  '교육·지도·상담': ['S', 'I'],
  '보건·의료·간호': ['S', 'I', 'R'],
  '콘텐츠·영상미디어·언론': ['A', 'E', 'S'],
  '음악': ['A'],
  '연기·무용': ['A', 'S', 'R'],
  '공연 기획·무대 연출': ['A', 'E', 'R'],
  '스포츠 활동': ['R', 'E', 'S'],
  '여행·문화체험': ['S', 'E', 'A'],
  '여가·레저 기획': ['E', 'S', 'A'],
  '복지·사회서비스': ['S', 'I'],
  '언어·문학·글쓰기': ['A', 'I'],
  '디자인·미술': ['A', 'R'],
  '철학·사회학': ['I', 'S'],

  // 적성
  '언어이해력': ['I', 'A'],
  '수리논리력': ['I', 'C'],
  '공간지각력': ['R', 'I'],
  '감성공감능력': ['S'],
  '창의·상상력': ['A', 'I'],
  '디지털·정보활용능력': ['C', 'I'],
  '신체조절·운동능력': ['R'],
  '손기술·조작능력': ['R'],
  '트렌드 수용력': ['A', 'E'],
  '자연친화력': ['I', 'R'],
  '예술능력': ['A'],
  '자기성찰능력': ['I', 'S'],
  '과학적 사고력': ['I'],

  // 가치관
  '안정과 보장': ['C'],
  '경제적 보상': ['E'],
  '자기계발과 도전': ['E', 'I'],
  '일과 여가의 균형': ['S', 'C'],
  '자율성과 자유': ['A', 'E'],
  '사회적 인정': ['E', 'S'],
  '즐거움과 흥미': ['A'],
  '사회적 기여': ['S'],
  '변화지향': ['A', 'E'],
}

const PRESET_HIGH_2222_RAW: HighPresetItem[] = [
  { subFactor: '나이',  question: '나의 나이(학년)는?', domain: '인구통계학', type: [], scoreRange: [1, 3] },
  { subFactor: '성별', question: '나의 성별은?',       domain: '인구통계학', type: [], scoreRange: [1, 2] },
  { subFactor: '지역', question: '나의 지역은?',       domain: '인구통계학', type: [], scoreRange: [1, 17] },
  { subFactor: '과목1', question: '<보기>에 제시된 과목 목록을 참고하여 본인이 가장 잘한다고 생각하는 교과목 번호를 선택하세요.', domain: '과목', type: [], scoreRange: [1, 16] },
  { subFactor: '과목2', question: '<보기>에 제시된 과목 목록을 참고하여 본인이 두번째로 잘한다고 생각하는 교과목 번호를 선택하세요.', domain: '과목', type: [], scoreRange: [1, 16] },
  { subFactor: '과목3', question: '<보기>에 제시된 과목 목록을 참고하여 본인이 세번째로 잘한다고 생각하는 교과목 번호를 선택하세요.', domain: '과목', type: [], scoreRange: [1, 16] },
  { subFactor: 'AI·컴퓨터·정보보안', question: '조직의 데이터를 안전하게 지키기 위해, 정보 보안 시스템을 구축하는 일에 참여하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '자연과학·탐구', question: '가설을 세우고 변인을 통제하는 실험을 통해, 새로운 과학 원리를 증명해내고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '전기·전자·로봇', question: '전기·전자 이론을 바탕으로 복잡한 회로를 설계하고 제작하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '기계·자동차', question: '기계의 효율과 안정성을 높이는 새로운 구조를 설계해보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '건축', question: '사람들의 생활 방식과 문화를 고려하여, 특정 목적에 맞는 새로운 건축 공간을 설계하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '화학·소재기술', question: '물질의 구조와 성질을 분석하여, 원하는 기능을 가진 새로운 분자를 만들어보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '에너지', question: '태양광, 풍력, 수소 등 친환경 에너지의 원리와 기술에 대해 배우고 활용해보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '환경공학', question: '환경에 미치는 영향을 평가하고 분석하여, 지속가능한 도시 개발이나 국토 계획에 참여하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '경영·기획·마케팅', question: '기업의 성장을 위해 시장 환경과 경쟁사를 분석하고, 이를 바탕으로 의사결정을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '사무·회계', question: '조직의 효율적인 운영을 지원하기 위해, 방대한 문서를 체계적으로 관리하고 업무 프로세스를 개선하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '금융·경제', question: '개인이나 기업의 재무 목표 달성을 돕기 위해, 전문적인 금융 지식을 바탕으로 상담해주고 자산 관리에 대해 조언하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '법률', question: '법을 배우고 해석하여, 논리적인 법적 주장을 통해 사회 문제를 해결하는 활동을 해보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '행정·정책', question: '사회를 더 나은 방향으로 만들기 위해, 실현 가능한 공공 정책을 설계하거나 관련된 행정 업무에 참여하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '공공안전·치안', question: '국가 안보나 사회 안전에 위협이 되는 요소를 분석하고, 이에 대비하기 위한 체계적인 전략을 수립하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '교육·지도·상담', question: '전문적인 방법을 활용하여 다른 사람이 문제를 해결할 수 있도록 도움을 주고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '보건·의료·간호', question: '환자의 증상, 임상 데이터, 의학 지식을 종합적으로 분석하여 질병을 진단하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '콘텐츠·영상미디어·언론', question: '이야기나 정보를 영상이나 기사를 제작하고 기획하여 많은 사람에게 전달하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '음악', question: '노래를 하거나 악기를 연주하는 등의 음악적 활동을 통해 감정을 표현해보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '연기·무용', question: '신체적 움직임을 통해 특정한 메시지나 자신의 감정을 표현해보고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '공연 기획·무대 연출', question: '작품의 주제를 효과적으로 전달하기 위해, 무대 장치나 조명, 음향 등을 연출하는 기술적인 역할을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '스포츠 활동', question: '상대 팀의 경기 데이터를 분석하고 우리 팀의 강점을 활용하여, 승률을 높이는 최적의 전술을 계획하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '여행·문화체험', question: '여행객의 만족도를 높이기 위해 그들의 필요를 파악하고, 맞춤형 여행 프로그램을 설계하고 제안하는 활동을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '여가·레저 기획', question: '사람들의 여가생활 트렌드나 데이터를 분석하여, 성공 가능성이 높은 새로운 레저 사업이나 축제를 기획하는 일을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '복지·사회서비스', question: '전문적인 상담을 통해, 도움이 필요한 사람들의 문제를 정확히 판단하고, 그들에게 필요한 사회 자원을 연결해주고 지원하는 역할을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '언어·문학·글쓰기', question: '책을 읽고 내용을 깊이 있게 해석하거나, 자신의 생각과 감정을 글로 표현하는 활동을 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '디자인·미술', question: '자신의 생각이나 감정을 그림, 조형물 등으로 자유롭게 표현하거나, 보기 좋고 편리한 사물이나 이미지를 디자인하는 활동에 참여하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '철학·사회학', question: '다양한 사회 현상이나 문제의 원인을 자료에 근거하여 분석하고, 그 의미를 밝혀내는 연구를 하고 싶습니까?', domain: '흥미', type: [], scoreRange: [1, 6] },
  { subFactor: '언어이해력', question: '나는 글을 읽고 중요한 내용을 잘 요약할 수 있다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '수리논리력', question: '나는 숫자나 도형의 규칙을 빠르게 이해하는 편이다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '공간지각력', question: '나는 도면이나 지도를 잘 이해하고 활용할 수 있다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '감성공감능력', question: '나는 다른 사람의 입장에서 생각하고 배려하려 노력한다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '창의·상상력', question: '나는 어떤 문제가 주어졌을 때, 기존 방식과 다른 새로운 해결책을 잘 떠올린다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '디지털·정보활용능력', question: '나는 인터넷에서 찾은 여러 정보들 중에서, 나에게 꼭 필요한 내용만 골라내는 것을 잘한다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '신체조절·운동능력', question: '나는 몸을 움직이는 활동을 할 때 자신감이 있다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '손기술·조작능력', question: '나는 손으로 정교하게 만들거나 고치는 일을 잘한다', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '트렌드 수용력', question: '나는 기술이든 문화든, 새로운 방식이 등장하면 남들보다 빨리 배우고 적응하는 편이다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '자연친화력', question: '나는 동물이나 식물의 특징에 관심이 많고, 그 차이점을 잘 구별해 낸다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '예술능력', question: '나는 글, 그림, 음악 등을 이용하여 내 마음을 표현하는 것에 익숙하다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '자기성찰능력', question: '나는 나의 장점, 단점, 감정 등을 잘 파악하고 이해하고 있다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '과학적 사고력', question: '나는 어떤 주장을 할 때, 나의 감정이나 추측보다는 객관적인 근거나 사실을 바탕으로 말하려고 한다.', domain: '적성', type: [], scoreRange: [1, 6] },
  { subFactor: '안정과 보장', question: '나는 재정적, 고용적으로 안정적인 직업을 갖는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '안정과 보장', question: '나는 해고의 위험 없이 오랫동안 일할 수 있는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '경제적 보상', question: '나는 돈을 많이 벌 수 있다면 일의 난이도가 높아도 괜찮다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '경제적 보상', question: '나의 노력과 성과에 따라 더 많은 돈을 벌 수 있는 기회가 주어지는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '자기계발과 도전', question: '나는 잘 못하던 것을 꾸준히 연습해서 성공했을 때 가장 큰 성취감을 느낀다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '자기계발과 도전', question: '나는 다소 어렵더라도 나의 한계를 시험해볼 수 있는 일에 도전하는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '일과 여가의 균형', question: '나는 일과 여가 시간을 균형 있게 갖고 싶다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '일과 여가의 균형', question: '나는 개인의 삶과 일의 균형을 지키는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '자율성과 자유', question: '나는 누군가 지시하기보다는 스스로 계획해서 일하는 걸 선호한다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '자율성과 자유', question: '나는 자율적으로 일을 하는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '사회적 인정', question: '나는 다른 사람에게 인정받고 칭찬받는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '사회적 인정', question: '나는 많은 사람에게 나의 성과를 보여주고 싶다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '즐거움과 흥미', question: '나는 일 자체로 행복을 느낄 수 있는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '즐거움과 흥미', question: '나는 일하는 과정 자체가 흥미롭고 재미있다고 느끼는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '사회적 기여', question: '나는 다른 사람들에게 긍정적인 영향을 주는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '사회적 기여', question: '나의 일이 다른 사람이나 사회 전체에 도움이 되는 것이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '변화지향', question: '나는 매일 반복적인 일보다는 새롭고 다양한 업무를 맡는 것이 좋다.', domain: '가치관', type: [], scoreRange: [1, 6] },
  { subFactor: '변화지향', question: '나는 정해진 방식만 따르기보다 새로운 시도를 할 수 있는 환경이 중요하다.', domain: '가치관', type: [], scoreRange: [1, 6] }
]

/**
 * 인구통계/과목 문항은 RIASEC 계산에서 제외하고,
 * 흥미·적성·가치관 문항은 위 매핑표의 type을 주입합니다.
 */
export const PRESET_HIGH_2222: HighPresetItem[] = PRESET_HIGH_2222_RAW.map((item) => ({
  ...item,
  type: [...(HIGH_RIASEC_BY_SUBFACTOR[item.subFactor] ?? item.type)],
}))
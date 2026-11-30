

// 자동 생성: 간략형 문항(중학생)
// 점수: 1~6 Likert, type은 빈 리스트로 유지 (수동 채움 예정)

export type MiddlePresetItem = {
  question: string
  domain: string
  subFactor: string
  type: ('R' | 'I' | 'A' | 'S' | 'E' | 'C')[]
  scoreRange: [number, number]
}

export const PRESET_MIDDLE_1111: MiddlePresetItem[] = [
  { question: '나의 나이(학년)는?', domain: '인구통계학', subFactor: '나이', type: [], scoreRange: [1, 3] },
  { question: '나의 성별은?', domain: '인구통계학', subFactor: '성별', type: [], scoreRange: [1, 2] },
  { question: '나의 지역은?', domain: '인구통계학', subFactor: '지역', type: [], scoreRange: [1, 17] },
  { question: '<보기>에 제시된 과목 목록을 참고하여 본인이 가장 잘한다고 생각하는 교과목 번호를 선택해주세요.', domain: '과목', subFactor: '과목1', type: [], scoreRange: [1, 16] },
  { question: '<보기>에 제시된 과목 목록을 참고하여 본인이 두번째로 잘한다고 생각하는 교과목 번호를 선택해주세요.', domain: '과목', subFactor: '과목2', type: [], scoreRange: [1, 16] },
  { question: '<보기>에 제시된 과목 목록을 참고하여 본인이 세번째로 잘한다고 생각하는 교과목 번호를 선택해주세요.', domain: '과목', subFactor: '과목3', type: [], scoreRange: [1, 16] },
  { subFactor: 'AI·컴퓨터·정보보안', question: '컴퓨터 프로그램이나 인공지능을 개발하고 해킹 공격을 막는 방법을 탐구하고 싶습니까?', domain: '흥미', type: ['I','C','R'], scoreRange: [1, 6] },
  { subFactor: '자연과학·탐구', question: '자연 현상의 원리를 알아내기 위해, 과학 실험을 설계하고 수행하고 싶습니까?', domain: '흥미', type: ['I','R','C'], scoreRange: [1, 6] },
  { subFactor: '전기·전자·로봇', question: '고장 난 전자기기를 분해해보며, 어떤 원리로 작동하는지 탐구하는 것을 좋아합니까?', domain: '흥미', type: ['R','I','C'], scoreRange: [1, 6] },
  { subFactor: '기계·자동차', question: '다양한 공구를 사용하여 모형 자동차나 로봇을 정교하게 만드는 활동을 즐깁니까?', domain: '흥미', type: ['R','I','C'], scoreRange: [1, 6] },
  { subFactor: '건축', question: '사람들이 편리하고 즐겁게 이용할 수 있도록, 학교나 공원 같은 공간을 새롭게 디자인하고 싶습니까?', domain: '흥미', type: ['R','A','I'], scoreRange: [1, 6] },
  { subFactor: '화학·소재기술', question: '생활 속 불편함을 해결할 수 있는, 세상에 없는 새로운 물질을 발명하는 상상을 즐깁니까?', domain: '흥미', type: ['I','R','C'], scoreRange: [1, 6] },
  { subFactor: '에너지', question: '태양, 바람, 땅의 열이 어떤 원리로 에너지가 되는지 탐구하고, 새로운 형태의 에너지를 개발하는 연구를 하고 싶습니까?', domain: '흥미', type: ['I','R','E'], scoreRange: [1, 6] },
  { subFactor: '환경공학', question: '오염된 하천이나 대기 문제를 해결할 과학적인 방법을 찾아내고, 그 효과를 실험해보고 싶습니까?', domain: '흥미', type: ['I','R','S'], scoreRange: [1, 6] },
  { subFactor: '경영·기획·마케팅', question: '사람들이 무엇을 좋아하고 필요로 하는지 조사하여, 새로운 상품이나 행사를 기획하고 싶습니까?', domain: '흥미', type: ['E','C','S'], scoreRange: [1, 6] },
  { subFactor: '사무·회계', question: '많은 양의 정보나 자료를 정해진 기준에 따라 정확하게 분류하고 정리하고 싶습니까?', domain: '흥미', type: ['C','E','I'], scoreRange: [1, 6] },
  { subFactor: '금융·경제', question: '물가나 금리 같은 경제 뉴스가 우리 생활에 미치는 영향을 분석하고, 앞으로의 변화를 예측해보고 싶습니까?', domain: '흥미', type: ['C','E','I'], scoreRange: [1, 6] },
  { subFactor: '법률', question: '법이나 규칙을 만들거나, 잘못된 일을 논리적으로 주장하고 바로잡아 사회 질서를 유지하는 데 관심이 있나요?', domain: '흥미', type: ['E','C','S'], scoreRange: [1, 6] },
  { subFactor: '행정·정책', question: '학교나 지역 사회의 불편한 점을 개선하기 위해, 새로운 규칙이나 캠페인을 만들자고 제안하고 싶습니까?', domain: '흥미', type: ['S','C','E'], scoreRange: [1, 6] },
  { subFactor: '공공안전·치안', question: '추리소설이나 영화처럼, 사건의 단서들을 모으고 조합하여 숨겨진 진실을 밝혀내는 과정에 흥미를 느낍니까?', domain: '흥미', type: ['R','S','E'], scoreRange: [1, 6] },
  { subFactor: '교육·지도·상담', question: '내가 잘 아는 것을 친구나 동생에게 알기 쉽게 설명하고 가르쳐주는 활동을 하고 싶습니까?', domain: '흥미', type: ['S','I','E'], scoreRange: [1, 6] },
  { subFactor: '보건·의료·간호', question: '사람 몸의 구조나 질병의 원리에 호기심을 갖고, 과학적인 원리를 탐구하고 싶습니까?', domain: '흥미', type: ['S','R','I'], scoreRange: [1, 6] },
  { subFactor: '콘텐츠·영상미디어·언론', question: '사회적으로 중요한 사건이나 이슈에 대해 사실을 확인하고, 나만의 관점으로 정리하여 다른 사람들에게 알리고 싶습니까?', domain: '흥미', type: ['A','E','I'], scoreRange: [1, 6] },
  { subFactor: '음악', question: '자신의 생각이나 감정을 표현하기 위해, 나만의 멜로디나 노랫말을 만들어보는(작곡/작사해보는) 활동을 하고 싶습니까?', domain: '흥미', type: ['A','S','E'], scoreRange: [1, 6] },
  { subFactor: '연기·무용', question: '드라마나 영화 속 인물의 말과 행동을 따라하며, 다른 사람이 되어보는 역할 연기를 즐깁니까?', domain: '흥미', type: ['A','S','E'], scoreRange: [1, 6] },
  { subFactor: '공연 기획·무대 연출', question: '공연에 필요한 무대 소품이나 음향, 조명을 직접 준비하고 운영하는 일을 해보고 싶습니까?', domain: '흥미', type: ['E','A','S'], scoreRange: [1, 6] },
  { subFactor: '스포츠 활동', question: '팀 경기에서 승리하기 위해, 친구들의 장단점을 파악하고 효과적인 경기 전략을 짜는 역할을 하고 싶습니까?', domain: '흥미', type: ['R','E','S'], scoreRange: [1, 6] },
  { subFactor: '여행·문화체험', question: '아직 잘 알려지지 않은 장소나 문화를 찾아내고, 여행 코스를 만들어 친구들에게 소개하고 싶습니까?', domain: '흥미', type: ['S','E','A'], scoreRange: [1, 6] },
  { subFactor: '여가·레저 기획', question: '많은 사람이 함께 즐길 수 있는 재미있는 게임이나 새로운 놀이를 만들어내고, 직접 진행하는 역할을 하고 싶습니까?', domain: '흥미', type: ['E','A','S'], scoreRange: [1, 6] },
  { subFactor: '복지·사회서비스', question: '도움이 필요한 이웃이나 친구의 어려움에 공감하고, 그들을 돕기 위한 봉사활동에 꾸준히 참여하고 싶습니까?', domain: '흥미', type: ['S','C','E'], scoreRange: [1, 6] },
  { subFactor: '언어·문학·글쓰기', question: '새로운 언어를 배우고, 그 언어로 다른 사람들과 소통하는 데 흥미를 느낍니까?', domain: '흥미', type: ['A','I','S'], scoreRange: [1, 6] },
  { subFactor: '디자인·미술', question: '일상 속 물건이나 스마트폰 앱을 더 보기 좋고 쓰기 편하게 디자인하여 개선하고 싶습니까?', domain: '흥미', type: ['A','R','I'], scoreRange: [1, 6] },
  { subFactor: '철학·사회학', question: "'정의', '행복' 등 정답이 없는 주제에 대해 깊이 생각하고, 다른 사람과 토론하며 자신의 관점을 만들어가고 싶습니까?", domain: '흥미', type: ['I','S','A'], scoreRange: [1, 6] },
  { subFactor: '언어이해력', question: '나는 내 생각을 말이나 글로 쉽게 표현할 수 있다.', domain: '적성', type: ['S','A','I'], scoreRange: [1, 6] },
  { subFactor: '수리논리력', question: '나는 숫자나 도형의 규칙을 빠르게 이해하는 편이다.', domain: '적성', type: ['I','C','R'], scoreRange: [1, 6] },
  { subFactor: '공간지각력', question: '나는 도면이나 지도를 잘 이해하고 활용할 수 있다.', domain: '적성', type: ['R','I','A'], scoreRange: [1, 6] },
  { subFactor: '감성공감능력', question: '나는 친구나 주변 사람의 기분을 잘 알아차리는 편이다.', domain: '적성', type: ['S','A','E'], scoreRange: [1, 6] },
  { subFactor: '창의·상상력', question: '나는 어떤 문제가 주어졌을 때, 기존 방식과 다른 새로운 해결책을 잘 떠올린다.', domain: '적성', type: ['A','I','E'], scoreRange: [1, 6] },
  { subFactor: '디지털·정보활용능력', question: '나는 인터넷에서 찾은 여러 정보들 중에서, 나에게 꼭 필요한 내용만 골라내는 것을 잘한다.', domain: '적성', type: ['I','C','R'], scoreRange: [1, 6] },
  { subFactor: '신체조절·운동능력', question: '나는 몸을 움직이는 활동을 할 때 자신감이 있다.', domain: '적성', type: ['R','E','S'], scoreRange: [1, 6] },
  { subFactor: '손기술·조작능력', question: '나는 손으로 정교하게 만들거나 고치는 일을 잘한다.', domain: '적성', type: ['R','C','I'], scoreRange: [1, 6] },
  { subFactor: '트렌드 수용력', question: '나는 기술이든 문화든, 새로운 방식이 등장하면 남들보다 빨리 배우고 적응하는 편이다.', domain: '적성', type: ['E','A','I'], scoreRange: [1, 6] },
  { subFactor: '자연친화력', question: '나는 동물이나 식물의 특징에 관심이 많고, 그 차이점을 잘 구별해 낸다.', domain: '적성', type: ['I','R','S'], scoreRange: [1, 6] },
  { subFactor: '예술능력', question: '나는 글, 그림, 음악 등을 이용하여 내 마음을 표현하는 것에 익숙하다.', domain: '적성', type: ['A','S','E'], scoreRange: [1, 6] },
  { subFactor: '자기성찰능력', question: '나는 목표를 세우고, 그것을 달성하기 위해 시간과 노력을 계획적으로 관리한다.', domain: '적성', type: ['I','A','S'], scoreRange: [1, 6] },
  { subFactor: '과학적 사고력', question: '나는 어떤 현상이 일어났을 때, 왜 그럴까? 하며 그 원인을 논리적으로 따져보는 편이다.', domain: '적성', type: ['I','R','C'], scoreRange: [1, 6] },
  { subFactor: '안정과 보장', question: '나는 정해진 규칙과 일정을 따르는 것이 편하다.', domain: '가치관', type: ['C','R','S'], scoreRange: [1, 6] },
  { subFactor: '안정과 보장', question: '나는 재정적, 고용적으로 안정적인 직업을 갖는 것이 중요하다.', domain: '가치관', type: ['C','R','S'], scoreRange: [1, 6] },
  { subFactor: '경제적 보상', question: '나의 성과에 대해서 경제적 보상을 받는 것이 중요하다.', domain: '가치관', type: ['E','C','R'], scoreRange: [1, 6] },
  { subFactor: '경제적 보상', question: '나의 노력과 성과에 따라 더 많은 돈을 벌 수 있는 기회가 주어지는 것이 중요하다.', domain: '가치관', type: ['E','C','R'], scoreRange: [1, 6] },
  { subFactor: '자기계발과 도전', question: '나는 일을 통해 새로운 지식이나 기술을 배우며 성장할 수 있는 것이 중요하다.', domain: '가치관', type: ['I','E','A'], scoreRange: [1, 6] },
  { subFactor: '자기계발과 도전', question: '나는 다소 어렵더라도 나의 한계를 시험해볼 수 있는 일에 도전하는 것이 중요하다.', domain: '가치관', type: ['I','E','A'], scoreRange: [1, 6] },
  { subFactor: '일과 여가의 균형', question: '나는 개인의 삶과 일의 균형을 지키는 것이 중요하다.', domain: '가치관', type: ['S','C','A'], scoreRange: [1, 6] },
  { subFactor: '일과 여가의 균형', question: '나는 정해진 시간에만 일하고, 퇴근 후에는 자유로운 시간을 갖는 것이 중요하다.', domain: '가치관', type: ['S','C','A'], scoreRange: [1, 6] },
  { subFactor: '자율성과 자유', question: '나는 누군가 지시하기보다는 스스로 계획해서 일하는 걸 선호한다.', domain: '가치관', type: ['A','E','I'], scoreRange: [1, 6] },
  { subFactor: '자율성과 자유', question: '나는 자율적으로 일을 하는 것이 중요하다.', domain: '가치관', type: ['A','E','I'], scoreRange: [1, 6] },
  { subFactor: '사회적 인정', question: '나는 다른 사람에게 인정받고 칭찬받는 것이 중요하다.', domain: '가치관', type: ['S','E','C'], scoreRange: [1, 6] },
  { subFactor: '사회적 인정', question: '나는 많은 사람에게 나의 성과를 보여주고 싶다.', domain: '가치관', type: ['S','E','C'], scoreRange: [1, 6] },
  { subFactor: '즐거움과 흥미', question: '나는 재미있고 즐거운 일을 할 때 동기부여가 된다.', domain: '가치관', type: ['A','S','E'], scoreRange: [1, 6] },
  { subFactor: '즐거움과 흥미', question: '나는 일 자체로 행복을 느낄 수 있는 것이 중요하다.', domain: '가치관', type: ['A','S','E'], scoreRange: [1, 6] },
  { subFactor: '사회적 기여', question: '나는 다른 사람들에게 긍정적인 영향을 주는 것이 중요하다.', domain: '가치관', type: ['S','E','C'], scoreRange: [1, 6] },
  { subFactor: '사회적 기여', question: '나의 일이 다른 사람이나 사회 전체에 도움이 되는 것이 중요하다.', domain: '가치관', type: ['S','E','C'], scoreRange: [1, 6] },
  { subFactor: '변화지향', question: '나는 매일 반복적인 일보다는 새롭고 다양한 업무를 맡는 것이 좋다.', domain: '가치관', type: ['E','A','I'], scoreRange: [1, 6] },
  { subFactor: '변화지향', question: '나는 정해진 방식만 따르기보다 새로운 시도를 할 수 있는 환경이 중요하다.', domain: '가치관', type: ['E','A','I'], scoreRange: [1, 6] }
]
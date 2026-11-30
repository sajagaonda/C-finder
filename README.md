# C-Finder 독립 진단검사 사이트 — CSS Modules 리팩토링

중학·고교 진단검사를 별도로 실행하는 Next.js 프로젝트입니다. 이전 독립형 ZIP을 기준으로 화면 스타일을 페이지별 CSS Modules로 옮겼습니다. 원본 폴더와 별도로 압축을 푸세요.

## 실행

Node.js 22 LTS 및 npm이 설치된 상태에서 VS Code로 `cfinder-site` 폴더를 열고 터미널에서 실행합니다.

```sh
npm install
npm run dev
```

브라우저에서 http://localhost:14000 에 접속합니다. 개발 서버 종료는 Ctrl+C입니다. 14000번 포트를 쓰는 이전 서버가 있다면 먼저 종료하거나 package.json의 dev 포트를 바꾸세요. 다른 사이트가 13000번 포트를 사용 중이어도 됩니다.

Pretendard 1.3.9 글꼴은 기존 설치 스크립트가 npm install, 개발 실행, 빌드 전에 자동으로 준비합니다. 별도 ZIP이나 npm run assets는 필요 없습니다. 최초 설치에는 인터넷이 필요합니다. Vercel에서도 기본 설치·빌드 명령을 사용하세요.

## 주소

| 대상 | 시작 | 문항 | 완료 | 결과 |
|---|---|---|---|---|
| 중학 | /test-cfinder-middle | /test-cfinder-middle/question | /test-cfinder-middle/complete | /test-cfinder-middle/result |
| 고교 | /test-cfinder-high | /test-cfinder-high/question | /test-cfinder-high/complete | /test-cfinder-high/result |

## 디자인 수정 위치

모든 웹 화면은 일반 CSS Modules로 관리합니다. Tailwind 및 DaisyUI 설정·패키지를 제거했습니다. 같은 클래스 이름을 다른 CSS Module에 작성해도 서로 충돌하지 않습니다. 각 페이지/학교급의 디자인을 수정하려면 그 폴더의 CSS 파일만 편집하세요.

- `app/layout.tsx`: HTML 문서 구조만 담당. 전체 화면을 감싸던 흰색 760px 래퍼 제거.
- `app/globals.css`: 브라우저 초기화, Pretendard, 기본 글자 색·줄높이, 공통 바깥 배경. 카드 색상과 너비는 여기서 강제하지 않음.
- `app/home.module.css`: 홈 화면.
- `app/test-cfinder-middle/start.module.css`: 중학 검사 시작.
- `app/test-cfinder-middle/question/question.module.css`: 중학 검사 공통 화면, 문항 목록, 하단 버튼.
- `app/test-cfinder-middle/question/preQuestion.module.css`: 중학 사전 진단 1~6번 문항, 보기, 응답 버튼, 선택 상태.
- `app/test-cfinder-middle/question/mainQuestion.module.css`: 중학 본 진단 7~64번 문항, 원형 응답 버튼, 선택/잠금 상태, 구분선.
- `app/test-cfinder-middle/question/progressBar.module.css`: 중학 진행률.
- `app/test-cfinder-middle/question/exitHeader.module.css`: 중학 상단 메뉴 및 종료 팝업.
- `app/test-cfinder-middle/complete/complete.module.css`: 중학 검사 완료.
- `app/test-cfinder-middle/result/result.module.css`: 중학 웹 결과 보고서 (로딩/기본정보/흥미/적성/가치관/최종 유형/PDF 버튼 순으로 구분).
- `app/test-cfinder-middle/result/resultHeader.module.css`: 중학 결과 상단 메뉴.
- `app/test-cfinder-middle/result/scrollHint.module.css`: 중학 그래프 스크롤 안내.
- `app/test-cfinder-middle/result/radar.module.css`: 중학 레이더 차트 색상 및 글자.
- 고등학생용은 `app/test-cfinder-high/` 안에 같은 이름의 독립 파일이 있습니다.
- `components/PdfReport.tsx`: PDF 전용 스타일과 생성 로직. 원본 파일 유지.

### 중학 본 진단의 흰색 카드 배경

`app/test-cfinder-middle/question/mainQuestion.module.css` 파일의 `.questionCard`를 수정합니다. 요청대로 기본값을 투명하게 변경했습니다. 고등학생용은 기존 흰색을 유지합니다.

```css
.questionCard {
    border-radius: 16px;
    padding: 16px;
    background-color: transparent;
}
```

중학 검사 페이지 자체의 배경은 `question.module.css`의 `.page`에서 수정합니다. 사전 진단의 흰색은 `preQuestion.module.css`의 `.preQuestionCard`, `.optionsBoxRegion`, `.optionsBoxSubject`, `.select`로 나뉩니다. 상단바, 하단바 배경은 별도 파일/선택자에 있습니다.

### 스타일 관리 규칙

CSS Module은 클래스 이름 충돌을 방지하지만 CSS 자체의 글꼴 상속과 투명 배경을 통한 부모 배경 노출은 차단하지 않습니다. 공통 body 기본값은 globals.css에서 관리합니다. 페이지별로 원하는 값을 직접 지정할 수 있습니다. 기존 760px 콘텐츠 너비는 각 페이지에 유지했고 고정 헤더·푸터도 개별 너비를 갖습니다. 너비를 바꾸면 해당 페이지의 고정 영역 너비도 필요에 따라 바꾸세요.

검사 응답 가능 여부, 선택 상태, 버튼 disabled는 기능 코드와 연결되어 있습니다. `mainQuestion.module.css`의 `.locked`의 pointer-events 및 `aria-pressed` 상태 조건은 검사 동작을 유지하려면 보존하세요. 진행률 너비와 결과 그래프 막대 길이는 계산 값이므로 TSX의 동적 style을 유지합니다. 정적인 색상은 CSS에 정의했습니다.

## 기능 보존 및 검증

문항 데이터, 채점 알고리즘, 결과 해석 데이터, 진행률 계산 훅, PDF 보고서 소스, 글꼴 설정 스크립트는 이전 독립형 ZIP과 바이트 단위로 동일합니다. 검사 URL, sessionStorage 저장 키, 응답 처리 및 검사 이동 로직은 유지했습니다. 공통 UI 컴포넌트는 학교급별 화면에 독립 복사했고 공유 PDF 및 채점 기능은 그대로 사용합니다. 홍길동 등 이전 독립형 프로젝트의 예시 정보와 로고는 변경하지 않았습니다.

검증 결과: 채점 6건 통과(학교급별 최소/최대/혼합 응답), TS/TSX 28개 문법 파싱, CSS 24개 파싱, CSS Module 참조 검사 통과. 실제 Next.js 빌드, 브라우저 화면 비교, PDF 다운로드는 이 환경에서 검증하지 못했습니다. DaisyUI 기본 버튼 스타일은 일반 CSS로 재현했으므로 세부 시각 차이가 있을 수 있습니다.

사용자 환경에서 검증:

```sh
npm run test:scoring
npm run typecheck
npm run build
```

중학·고교 각각 검사를 완료하고 같은 응답에 대해 이전 버전의 결과와 비교한 뒤 PDF 한글 출력을 확인하세요. 응답은 모든 문항 제출 시 현재 탭의 sessionStorage에 저장되며, 결과 주소에 직접 접속하면 저장된 데이터가 없을 수 있습니다.

## 모바일 반응형 개선 (2026-11-30)

- 중학/고등 결과 페이지의 `.main`에 `width: 100%`, `min-width: 0`을 적용하여 Flex 콘텐츠가 화면보다 넓어지지 않도록 수정했습니다.
- 결과 제목 및 PDF 버튼은 600px 이하에서 세로 배치합니다. 막대그래프만 내부 가로 스크롤을 허용하며, 레이더 SVG는 화면에 맞게 축소합니다.
- 검사 시작/완료/메인 카드, 사전 진단 응답 배열, 본 진단 버튼 및 종료 팝업의 모바일 여백과 너비를 보완했습니다.
- 학교급별 CSS Modules 구조와 기존 문항/채점/PDF 소스는 유지했습니다. 개발 포트는 14000입니다.
- Chromium에서 실제 CSS를 적용한 결과 보고서 대표 HTML 구조(그래프 7개씩 포함)를 320/360/375/390/414/480/600/768/1024px로 검사했습니다. 중학/고등 모두 문서 가로 넘침 없음. 채점 테스트 6건 통과. 이 검사는 실제 Next.js 실행이나 전체 페이지 렌더링을 대체하지 않으며, 실제 검사 완료 및 PDF 다운로드는 사용자 환경에서 추가 확인해야 합니다.

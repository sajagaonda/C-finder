import type {
  FinalAssessmentResult,
  StudentEnterRequest,
  StudentEnterResponse,
  StudentSessionResponse,
  AssessmentBootstrapResponse,
  AssessmentResponsesResponse,
  SaveAssessmentDraftRequest,
  SaveAssessmentDraftResponse,
} from '../assessment/types'

const DEFAULT_API_BASE_URL = 'http://localhost:8787'

function getApiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_CFINDER_API_BASE_URL

  // In the Cloudflare DEV/production build, the frontend and API are served
  // from the same Worker origin. An empty base URL keeps cookies same-origin.
  if (configured !== undefined) return configured.replace(/\/+$/, '')
  if (process.env.NODE_ENV === 'production') return ''

  return DEFAULT_API_BASE_URL
}

export class ApiClientError extends Error {
  code: string
  status: number

  constructor(code: string, status = 0) {
    super(code)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
  }
}

function isStudentEnterResponse(value: unknown): value is StudentEnterResponse {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>

  return data.ok === true &&
    typeof data.assessmentId === 'string' &&
    typeof data.schoolName === 'string' &&
    typeof data.studentName === 'string' &&
    (data.schoolType === 'MIDDLE' || data.schoolType === 'HIGH') &&
    typeof data.academicYear === 'number' &&
    typeof data.grade === 'number' &&
    typeof data.classNumber === 'number' &&
    typeof data.studentNumber === 'number' &&
    typeof data.versionId === 'string' &&
    typeof data.questionCount === 'number' &&
    typeof data.expiresAt === 'string'
}

export async function postStudentEntry(
  input: StudentEnterRequest,
): Promise<StudentEnterResponse> {
  let response: Response

  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/student/enter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify(input),
    })
  } catch {
    throw new ApiClientError('NETWORK_ERROR')
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    // A non-JSON response is handled below as an invalid API response.
  }

  if (!response.ok) {
    const code =
      payload && typeof payload === 'object' && typeof (payload as Record<string, unknown>).error === 'string'
        ? String((payload as Record<string, unknown>).error)
        : `HTTP_${response.status}`

    throw new ApiClientError(code, response.status)
  }

  if (!isStudentEnterResponse(payload)) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }

  return payload
}

export function getStudentEntryErrorMessage(error: unknown): string {
  const code = error instanceof ApiClientError ? error.code : 'UNKNOWN'

  const messages: Record<string, string> = {
    NETWORK_ERROR: '인증 서버에 연결할 수 없습니다. 백엔드가 localhost:8787에서 실행 중인지 확인해 주세요.',
    INVALID_INPUT: '입력한 정보를 다시 확인해 주세요.',
    INVALID_CONTENT_TYPE: '요청 형식이 올바르지 않습니다. 잠시 후 다시 시도해 주세요.',
    ENTRY_NOT_ALLOWED: '인증코드 또는 학생 정보가 일치하지 않습니다. 학교에서 안내받은 정보를 확인해 주세요.',
    STUDENT_NAME_MISMATCH: '입력한 이름이 기존 등록 정보와 일치하지 않습니다. 학교 담당 선생님께 확인해 주세요.',
    AMBIGUOUS_CONFIGURATION: '학교 인증 설정을 확인할 수 없습니다. 학교 담당자에게 문의해 주세요.',
    ALREADY_COMPLETED: '이미 완료된 검사입니다. 추가 검사가 필요하면 학교 담당자에게 문의해 주세요.',
    RESTART_REQUIRES_ADMIN: '기존 검사 기록을 확인해야 합니다. 학교 담당자에게 문의해 주세요.',
    QUOTA_EXHAUSTED: '학교의 검사 가능 수량이 모두 사용되었습니다. 학교 담당자에게 문의해 주세요.',
    ENTRY_CHANGED_RETRY: '인증 정보가 변경되었습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요.',
    LOCAL_MVP_DISABLED: '현재 로컬 테스트 API 설정을 확인할 수 없습니다.',
    ORIGIN_NOT_ALLOWED: '허용되지 않은 접속 주소입니다. 로컬 주소와 Worker 설정을 확인해 주세요.',
    INVALID_API_RESPONSE: '서버 응답을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.',
    INTERNAL_ERROR: '서버에서 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
    HTTP_404: '인증 API 주소를 찾을 수 없습니다. Worker 주소와 경로를 확인해 주세요.',
    HTTP_503: '인증 서버 또는 데이터베이스가 준비되지 않았습니다.',
  }

  return messages[code] || '인증 처리 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.'
}


function isStudentSessionResponse(value: unknown): value is StudentSessionResponse {
  if (!value || typeof value !== 'object') return false
  const data = value as Record<string, unknown>

  return data.ok === true &&
    typeof data.assessmentId === 'string' &&
    typeof data.versionId === 'string' &&
    (data.schoolType === 'MIDDLE' || data.schoolType === 'HIGH') &&
    typeof data.questionCount === 'number' &&
    typeof data.expiresAt === 'string'
}

/**
 * Validates the HttpOnly cookie against the Worker/D1 session record.
 * The browser never reads or stores the bearer token itself.
 */
export async function getStudentSession(): Promise<StudentSessionResponse> {
  let response: Response

  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/student/session`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
  } catch {
    throw new ApiClientError('NETWORK_ERROR')
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    // Handled as an invalid response below.
  }

  if (!response.ok) {
    const code =
      payload && typeof payload === 'object' && typeof (payload as Record<string, unknown>).error === 'string'
        ? String((payload as Record<string, unknown>).error)
        : `HTTP_${response.status}`

    throw new ApiClientError(code, response.status)
  }

  if (!isStudentSessionResponse(payload)) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }

  return payload
}

async function readApiError(response: Response): Promise<string> {
  try {
    const payload = await response.json()
    if (payload && typeof payload === 'object' && typeof payload.error === 'string') {
      return payload.error
    }
  } catch {
    // The HTTP status below is used when the body is not JSON.
  }
  return `HTTP_${response.status}`
}

export async function getAssessmentBootstrap(): Promise<AssessmentBootstrapResponse> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/assessment/bootstrap`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
  } catch {
    throw new ApiClientError('NETWORK_ERROR')
  }

  if (!response.ok) {
    throw new ApiClientError(await readApiError(response), response.status)
  }

  const payload = await response.json() as AssessmentBootstrapResponse
  if (
    payload?.ok !== true ||
    !payload.assessment ||
    typeof payload.assessment.grade !== 'number' ||
    !Array.isArray(payload.questions) ||
    !payload.draft ||
    payload.questions.length !== payload.assessment.questionCount ||
    !Array.isArray(payload.draft.answers)
  ) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }

  return payload
}

export async function getAssessmentResponses(): Promise<AssessmentResponsesResponse> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/assessment/responses`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
  } catch {
    throw new ApiClientError('NETWORK_ERROR')
  }

  if (!response.ok) {
    throw new ApiClientError(await readApiError(response), response.status)
  }

  const payload = await response.json() as AssessmentResponsesResponse
  if (
    payload?.ok !== true ||
    typeof payload.assessmentId !== 'string' ||
    !Array.isArray(payload.answers) ||
    typeof payload.questionCount !== 'number' ||
    payload.answers.length !== payload.questionCount
  ) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }

  return payload
}

export async function saveAssessmentDraft(
  input: SaveAssessmentDraftRequest,
): Promise<SaveAssessmentDraftResponse> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/assessment/responses`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      cache: 'no-store',
      body: JSON.stringify(input),
    })
  } catch {
    throw new ApiClientError('NETWORK_ERROR')
  }

  if (!response.ok) {
    throw new ApiClientError(await readApiError(response), response.status)
  }

  const payload = await response.json() as SaveAssessmentDraftResponse
  if (
    payload?.ok !== true ||
    !Number.isInteger(payload.revision) ||
    typeof payload.updatedAt !== 'string'
  ) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }

  return payload
}

export function getAssessmentErrorMessage(error: unknown): string {
  const code = error instanceof ApiClientError ? error.code : 'UNKNOWN'

  const messages: Record<string, string> = {
    NETWORK_ERROR: '검사 서버에 연결할 수 없습니다. 백엔드 실행 상태를 확인해 주세요.',
    SESSION_INVALID: '학생 인증이 만료되었습니다. 다시 인증해 주세요.',
    SESSION_REQUIRED: '학생 인증이 필요합니다. 다시 인증해 주세요.',
    ASSESSMENT_TYPE_MISMATCH: '지원되는 검사 인증 정보가 아닙니다.',
    QUESTION_VERSION_NOT_SUPPORTED: '현재 검사 문항 버전을 사용할 수 없습니다.',
    QUESTION_VERSION_NOT_READY: '검사 문항을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    GRADE_MISMATCH: '인증 시 입력한 학년과 1번 문항의 학년이 다릅니다. 1번 문항을 확인해 주세요.',
    QUOTA_EXHAUSTED: '검사 가능 수량이 모두 사용되었습니다. 담당 선생님께 문의해 주세요.',
    ALREADY_COMPLETED: '이미 완료된 검사입니다.',
    RESULT_NOT_READY: '아직 완료된 검사 결과가 없습니다.',
    INVALID_COMPLETION: '검사 이용 권한이 변경되었습니다. 담당 선생님께 문의해 주세요.',
    INVALID_STORED_RESPONSES: '저장된 응답을 읽을 수 없습니다. 학교 담당자에게 문의해 주세요.',
    INVALID_INPUT: '응답 데이터 형식이 올바르지 않습니다.',
    INVALID_ANSWER_VALUE: '선택한 응답을 확인해 주세요.',
    DUPLICATE_SUBJECT: '과목은 서로 다르게 선택해 주세요.',
    RESPONSE_REVISION_CONFLICT: '다른 창에서 응답이 변경되었습니다. 페이지를 새로고침해 주세요.',
    INVALID_CONTENT_TYPE: '요청 형식이 올바르지 않습니다.',
    HTTP_404: '검사 API 경로를 찾을 수 없습니다. Worker 버전을 확인해 주세요.',
    HTTP_503: '검사 서버 또는 데이터베이스가 준비되지 않았습니다.',
    INTERNAL_ERROR: '서버에서 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
  }

  return messages[code] || '검사 처리 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.'
}


async function resultRequest(path: string, input?: object): Promise<FinalAssessmentResult> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/assessment/${path}`, {
      method: input ? 'POST' : 'GET',
      credentials: 'include',
      cache: 'no-store',
      ...(input ? {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(input)} : {}),
    })
  } catch { throw new ApiClientError('NETWORK_ERROR') }
  if (!response.ok) throw new ApiClientError(await readApiError(response), response.status)
  const payload = await response.json()
  const r = payload?.result
  if (payload?.ok !== true || !r || typeof r.assessmentId !== 'string' ||
      typeof r.studentName !== 'string' ||
      !Array.isArray(r.answers) || r.answers.length !== 64 || !r.answers.every(Number.isInteger) ||
      !Array.isArray(r.factorScores) || !Array.isArray(r.riasecScores) ||
      typeof r.finalCode !== 'string' || !/^[RIASEC]{2}$/.test(r.finalCode)) {
    throw new ApiClientError('INVALID_API_RESPONSE', response.status)
  }
  return r as FinalAssessmentResult
}
export function submitFinalAssessment(input: {assessmentId: string; answers: Array<number|null>; expectedRevision: number}) {
  return resultRequest('submit', input)
}
export function getFinalAssessmentResult() {
  return resultRequest('result')
}


export async function logoutStudent(): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}/api/v1/student/logout`, {
      method: 'POST', credentials: 'include', cache: 'no-store'
    })
  } catch { throw new ApiClientError('NETWORK_ERROR') }
  if (!response.ok) throw new ApiClientError(await readApiError(response), response.status)
}

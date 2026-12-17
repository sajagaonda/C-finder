import type { StudentEnterRequest, StudentEnterResponse } from '../assessment/types'

const DEFAULT_API_BASE_URL = 'http://localhost:8787'

function getApiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_CFINDER_API_BASE_URL || DEFAULT_API_BASE_URL
  return configured.replace(/\/+$/, '')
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

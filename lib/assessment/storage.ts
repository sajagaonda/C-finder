import type { StudentEnterResponse, StudentEntrySession } from './types'

const STORAGE_KEY = 'cfinder:student-entry:v1'

export function saveStudentEntrySession(value: StudentEnterResponse): boolean {
  if (typeof window === 'undefined') return false

  const session: StudentEntrySession = {
    assessmentId: value.assessmentId,
    schoolName: value.schoolName,
    studentName: value.studentName,
    schoolType: value.schoolType,
    regionSidoCode: value.regionSidoCode,
    academicYear: value.academicYear,
    grade: value.grade,
    classNumber: value.classNumber,
    studentNumber: value.studentNumber,
    versionId: value.versionId,
    questionCount: value.questionCount,
    expiresAt: value.expiresAt,
  }

  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    return true
  } catch {
    return false
  }
}

export function readStudentEntrySession(): StudentEntrySession | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const value = JSON.parse(raw) as Partial<StudentEntrySession>
    if (
      typeof value.assessmentId !== 'string' ||
      typeof value.schoolName !== 'string' ||
      typeof value.studentName !== 'string' ||
      (value.schoolType !== 'MIDDLE' && value.schoolType !== 'HIGH') ||
      typeof value.academicYear !== 'number' ||
      typeof value.grade !== 'number' ||
      typeof value.classNumber !== 'number' ||
      typeof value.studentNumber !== 'number' ||
      typeof value.versionId !== 'string' ||
      typeof value.questionCount !== 'number' ||
      typeof value.expiresAt !== 'string'
    ) {
      return null
    }

    return value as StudentEntrySession
  } catch {
    return null
  }
}

export function clearStudentEntrySession(): void {
  if (typeof window === 'undefined') return

  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}

export type MiddleAssessmentLocalDraft = {
  assessmentId: string
  answers: Array<number | null>
  currentPage: number
  revision: number
  savedAt: string
}

const MIDDLE_DRAFT_KEY_PREFIX = 'cfinder:middle-assessment:v1:'

export function saveMiddleAssessmentLocalDraft(value: MiddleAssessmentLocalDraft): boolean {
  if (typeof window === 'undefined') return false

  try {
    window.sessionStorage.setItem(
      `${MIDDLE_DRAFT_KEY_PREFIX}${value.assessmentId}`,
      JSON.stringify(value),
    )
    return true
  } catch {
    return false
  }
}

export function readMiddleAssessmentLocalDraft(
  assessmentId: string,
): MiddleAssessmentLocalDraft | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(
      `${MIDDLE_DRAFT_KEY_PREFIX}${assessmentId}`,
    )
    if (!raw) return null

    const value = JSON.parse(raw) as Partial<MiddleAssessmentLocalDraft>
    if (
      value.assessmentId !== assessmentId ||
      !Array.isArray(value.answers) ||
      value.answers.length !== 64 ||
      !Number.isInteger(value.currentPage) ||
      value.currentPage! < 0 ||
      value.currentPage! > 10 ||
      !Number.isInteger(value.revision) ||
      value.revision! < 0 ||
      typeof value.savedAt !== 'string' ||
      !value.answers.every(answer =>
        answer === null || (Number.isInteger(answer) && answer >= 1 && answer <= 17)
      )
    ) {
      return null
    }

    return value as MiddleAssessmentLocalDraft
  } catch {
    return null
  }
}

export function clearMiddleAssessmentLocalDraft(assessmentId: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(`${MIDDLE_DRAFT_KEY_PREFIX}${assessmentId}`)
  } catch {
    // sessionStorage can be unavailable in restricted browser contexts.
  }
}

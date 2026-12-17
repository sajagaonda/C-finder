import type { StudentEnterResponse, StudentEntrySession } from './types'

const STORAGE_KEY = 'cfinder:student-entry:v1'

export function saveStudentEntrySession(value: StudentEnterResponse): boolean {
  if (typeof window === 'undefined') return false

  const session: StudentEntrySession = {
    assessmentId: value.assessmentId,
    schoolName: value.schoolName,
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

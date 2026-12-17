export type SchoolType = 'MIDDLE' | 'HIGH'

export type StudentEnterRequest = {
  accessCode: string
  grade: number
  classNumber: number
  studentNumber: number
}

export type StudentEnterResponse = {
  ok: true
  assessmentId: string
  schoolName: string
  schoolType: SchoolType
  regionSidoCode: string | null
  academicYear: number
  grade: number
  classNumber: number
  studentNumber: number
  versionId: string
  questionCount: number
  expiresAt: string
}

export type StudentEntryFieldErrors = Partial<
  Record<'accessCode' | 'grade' | 'classNumber' | 'studentNumber', string>
>

export type StudentEntrySession = Omit<StudentEnterResponse, 'ok'>

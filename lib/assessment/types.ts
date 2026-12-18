export type SchoolType = 'MIDDLE' | 'HIGH'

export type StudentEnterRequest = {
  accessCode: string
  studentName: string
  grade: number
  classNumber: number
  studentNumber: number
}

export type StudentEnterResponse = {
  ok: true
  assessmentId: string
  schoolName: string
  studentName: string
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
  Record<'accessCode' | 'studentName' | 'grade' | 'classNumber' | 'studentNumber', string>
>

export type StudentEntrySession = Omit<StudentEnterResponse, 'ok'>


export type StudentSessionResponse = {
  ok: true
  status?: 'IN_PROGRESS' | 'COMPLETED'
  assessmentId: string
  versionId: string
  schoolType: SchoolType
  questionCount: number
  expiresAt: string
}

export type AssessmentAnswer = number | null

export type AssessmentQuestion = {
  number: number
  text: string
  responseType: 'SINGLE_CHOICE' | 'LIKERT'
  minValue: number
  maxValue: number
  isScored: boolean
  domain: string
  factor: string
  options: Array<{ value: number; label: string }>
}

export type AssessmentDraft = {
  revision: number
  answers: AssessmentAnswer[]
  currentPage: number
  updatedAt: string | null
}

export type AssessmentBootstrapResponse = {
  ok: true
  assessment: {
    assessmentId: string
    versionId: string
    schoolType: SchoolType
    grade: number
    questionCount: number
    expiresAt: string
  }
  questions: AssessmentQuestion[]
  draft: AssessmentDraft
}

export type AssessmentResponsesResponse = {
  ok: true
  assessmentId: string
  questionCount: number
  revision: number
  answers: AssessmentAnswer[]
  currentPage: number
  updatedAt: string | null
}

export type SaveAssessmentDraftRequest = {
  assessmentId: string
  answers: AssessmentAnswer[]
  currentPage: number
  expectedRevision: number
}

export type SaveAssessmentDraftResponse = {
  ok: true
  revision: number
  updatedAt: string
}


export type FinalAssessmentResult = {
  assessmentId: string
  versionId: string
  schoolType: SchoolType
  schoolName: string
  studentName: string
  grade: number
  classNumber: number
  studentNumber: number
  completedAt: string
  finalCode: string
  factorScores: Array<{factorId: string; domain: string; subFactor: string; total: number; count: number; avg: number}>
  riasecScores: Array<{code: 'R'|'I'|'A'|'S'|'E'|'C'; total: number; high: number}>
  answers: number[]
  revision: number
}

import type {
  StudentEnterRequest,
  StudentEntryFieldErrors,
} from './types'

export type StudentEntryFormValues = {
  accessCode: string
  studentName: string
  grade: string
  classNumber: string
  studentNumber: string
}

export type StudentEntryValidationResult = {
  value: StudentEnterRequest | null
  errors: StudentEntryFieldErrors
}

function parseInteger(value: string) {
  if (!/^\d+$/.test(value.trim())) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

export function validateStudentEntry(
  input: StudentEntryFormValues,
): StudentEntryValidationResult {
  const errors: StudentEntryFieldErrors = {}
  const accessCode = input.accessCode.trim()
  const studentName = input.studentName.normalize('NFC').trim()
  const grade = parseInteger(input.grade)
  const classNumber = parseInteger(input.classNumber)
  const studentNumber = parseInteger(input.studentNumber)

  if (!accessCode) {
    errors.accessCode = '학교 인증코드를 입력해 주세요.'
  } else if (accessCode.length > 128) {
    errors.accessCode = '인증코드는 128자 이내로 입력해 주세요.'
  }

  if (!studentName) {
    errors.studentName = '학생 이름을 입력해 주세요.'
  } else if ([...studentName].length > 50 || /[\u0000-\u001F\u007F]/u.test(studentName)) {
    errors.studentName = '이름은 특수 제어문자 없이 50자 이내로 입력해 주세요.'
  }

  if (grade === null || grade < 1 || grade > 3) {
    errors.grade = '학년을 선택해 주세요.'
  }

  if (classNumber === null || classNumber < 1 || classNumber > 999) {
    errors.classNumber = '반은 1~999 사이의 숫자로 입력해 주세요.'
  }

  if (studentNumber === null || studentNumber < 1 || studentNumber > 999) {
    errors.studentNumber = '번호는 1~999 사이의 숫자로 입력해 주세요.'
  }

  if (Object.keys(errors).length > 0 || grade === null || classNumber === null || studentNumber === null) {
    return { value: null, errors }
  }

  return {
    value: { accessCode, studentName, grade, classNumber, studentNumber },
    errors: {},
  }
}

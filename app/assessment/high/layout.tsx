import type { ReactNode } from 'react'
import StudentSessionGuard from '../../../components/assessment/StudentSessionGuard'

export default function HighAssessmentLayout({ children }: { children: ReactNode }) {
  return (
    <StudentSessionGuard expectedSchoolType="HIGH">
      {children}
    </StudentSessionGuard>
  )
}

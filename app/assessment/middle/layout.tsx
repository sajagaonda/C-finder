import type { ReactNode } from 'react'
import StudentSessionGuard from '../../../components/assessment/StudentSessionGuard'

export default function MiddleAssessmentLayout({ children }: { children: ReactNode }) {
  return (
    <StudentSessionGuard expectedSchoolType="MIDDLE">
      {children}
    </StudentSessionGuard>
  )
}

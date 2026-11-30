import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'C-Finder 진단검사',
  description: 'C-Finder 중학·고교 진단검사',
}

// 전체 사이트 공통 문서 구조. 카드, 너비, 버튼은 각 페이지 CSS에서 관리합니다.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}

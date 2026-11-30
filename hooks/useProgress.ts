import { useEffect, useState } from 'react'

export const useProgress = (responses: any, result: any): number => {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (result && result.length > 0) {
      const answeredCount = Object.keys(responses).length // 응답된 질문 수
      const totalQuestions = result.length // 전체 질문 수
      const newProgress = Math.round((answeredCount / totalQuestions) * 100)
      setProgress(newProgress) // 진행률 업데이트
    }
  }, [responses, result])

  return progress
}

export default useProgress

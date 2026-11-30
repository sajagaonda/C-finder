import styles from './scrollHint.module.css'

import { ReactNode, useEffect, useRef, useState } from 'react'
import ArrowRight from 'assets/ArrowRightWhite.svg'
import Image from 'next/image'

export default function ScrollHintRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  const [showScrollHint, setShowScrollHint] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return

    const onScroll = () => {
      if (el.scrollLeft > 0) {
        setShowScrollHint(false)
      }
    }

    const updateHint = () => {
      setShowScrollHint(el.scrollWidth > el.clientWidth + 1 && el.scrollLeft === 0)
    }
    updateHint()
    const observer = new ResizeObserver(updateHint)
    observer.observe(el)
    el.addEventListener('scroll', onScroll)
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', onScroll)
    }
  }, [])

  return (
    <div className={styles.container}>
      <div ref={scrollRef} className={className}>
        {children}
      </div>

      {showScrollHint && (
        <div
          className={styles.hint}
        >
          <span>옆으로 스크롤하기</span>
          <Image src={ArrowRight} alt="scroll hint" className={styles.hintIcon} />
        </div>
      )}
    </div>
  )
}
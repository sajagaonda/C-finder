'use client'

import styles from './resultHeader.module.css'

import Image from 'next/image'
import ArrowLeft from 'assets/ArrowLeft.svg'
import { useRouter } from 'next/navigation'

interface TopNavigatorProps {
  title: string
  onClickBack?: () => void
}

export const TopNavigator = ({ title, onClickBack }: TopNavigatorProps) => {
  const router = useRouter()

  const moveToBack = () => {
    if (onClickBack) onClickBack()
    else {
      router.push(window.location.pathname.startsWith('/test-cfinder-high') ? '/test-cfinder-high' : '/test-cfinder-middle')
    }
  }

  return (
    <>
      <header
        className={styles.header}

      >
        <button className={styles.backButton} type="button" onClick={moveToBack}>
          <Image src={ArrowLeft} alt="previous page" className={styles.backIcon} />
        </button>
        <h3 className={styles.title}>{title}</h3>
        <div className={styles.spacer}></div>
      </header>
    </>
  )
}
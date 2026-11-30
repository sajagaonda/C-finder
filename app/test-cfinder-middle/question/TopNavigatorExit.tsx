'use client'

import styles from './exitHeader.module.css'

import Image from 'next/image'
import PageExitIcon from 'assets/PageExitIcon.svg'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

interface TopNavigatorProps {
  title: string
  onClickBack?: () => void
}

export const ExitModal = ({ isOpen, isClose, title }) => {
  const router = useRouter()
  const onClickClose = () => {
    isClose(!isOpen)
  }

  const onClickBack = () => {
    router.push(window.location.pathname.startsWith('/test-cfinder-high') ? '/test-cfinder-high' : '/test-cfinder-middle')
  }
  if (!isOpen) return null // 모달이 열리지 않으면 렌더링하지 않음
  return (
    <div
      className={styles.overlay}
      onClick={onClickClose} // 배경 클릭 시 닫기
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* 제목 */}
        <h2 className={styles.modalTitle}>{title}를 그만둘까요?</h2>

        {/* 닫기 버튼 */}
        <div className={styles.modalButtons}>
          <button
            className={styles.confirmButton}

            onClick={onClickBack}
          >
            예
          </button>
          <button
            className={styles.cancelButton}

            onClick={onClickClose}
          >
            아니오
          </button>
        </div>
      </div>
    </div>
  )
}

export const TopNavigatorExit = ({ title, onClickBack }: TopNavigatorProps) => {
  const [isClickExit, setIsClickExit] = useState(false)
  const moveToBack = () => {
    if (onClickBack) onClickBack()
    else {
      setIsClickExit(!isClickExit)
    }
  }

  return (
    <>
      <header
        className={styles.header}

      >
        <div className={styles.spacer}></div>
        <h3 className={styles.title}>{title}</h3>
        <button className={styles.exitButton} type="button" onClick={moveToBack}>
          <Image src={PageExitIcon} alt="previous page" />
        </button>
      </header>

      {isClickExit ? <ExitModal isOpen={isClickExit} isClose={setIsClickExit} title={title} /> : ''}
    </>
  )
}

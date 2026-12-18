'use client'

import { useEffect } from 'react'
import styles from './ConfirmModal.module.css'

type ConfirmModalProps = {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !busy) onCancel()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, busy, onCancel])

  if (!open) return null

  return (
    <div className={styles.overlay}>
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cfinder-confirm-title"
        aria-describedby="cfinder-confirm-description"
        aria-busy={busy}
      >
        <div className={styles.icon} aria-hidden="true">!</div>
        <h2 id="cfinder-confirm-title" className={styles.title}>{title}</h2>
        <p id="cfinder-confirm-description" className={styles.description}>{description}</p>
        {busy && (
          <p className={styles.progress} role="status" aria-live="polite">
            답안을 채점하고 검사 결과와 계약 사용 내역을 저장하고 있습니다.
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={styles.confirmButton}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? '처리 중...' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}

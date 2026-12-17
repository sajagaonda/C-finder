import styles from './progressBar.module.css'

export default function ProgressBar({ progress }: { progress: number }) {
  const safeProgress = Math.max(0, Math.min(100, progress))

  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <p className={styles.percentage}>{safeProgress}%</p>
        <div
          className={styles.track}
          role="progressbar"
          aria-label="검사 진행률"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={safeProgress}
        >
          <div className={styles.fill} style={{ width: `${safeProgress}%` }} />
        </div>
      </div>
    </div>
  )
}

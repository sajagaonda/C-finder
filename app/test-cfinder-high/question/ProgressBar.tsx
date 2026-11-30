import styles from './progressBar.module.css'

export const ProgressBar = ({ progress }: { progress: number }) => {
  return (
    <div className={styles.container}>
      <div className={styles.row}>
        <p className={styles.percentage}>{progress}%</p>
        <div className={styles.track}>
          <div
            className={styles.fill}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  )
}
export default ProgressBar

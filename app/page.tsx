import Link from 'next/link'
import styles from './home.module.css'

export default function Home() {
  return (
    <main className={styles.page}>
      <section className={styles.card}>
        {/* 검사 소개 */}
        <h1 className={styles.title}>C-Finder 진단검사</h1>
        <p className={styles.description}>검사 대상을 선택해 주세요.</p>

        {/* 학교급 선택 */}
        <div className={styles.choiceList}>
          <Link className={styles.middleLink} href='/test-cfinder-middle'>중학생용 검사</Link>
          <Link className={styles.highLink} href='/test-cfinder-high'>고등학생용 검사</Link>
        </div>
      </section>
    </main>
  )
}

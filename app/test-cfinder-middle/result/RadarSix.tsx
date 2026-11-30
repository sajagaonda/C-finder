'use client'
import React from 'react'
import styles from './radar.module.css'

export type RadarData = Record<'R' | 'I' | 'A' | 'S' | 'E' | 'C', number>

type Props = {
  data: RadarData
  size?: number
}

export default function RadarSix({
  data,
  size = 260,
}: Props) {
  const keys: Array<keyof RadarData> = ['R', 'I', 'A', 'S', 'E', 'C']
  const values = keys.map((k) => data[k] || 0)
  const max = 150

  const rawNorm = values.map((v) => v / max)

  const minT = 0.25
  const maxT = 0.8
  const norm = rawNorm.map((n) => minT + (maxT - minT) * n)

  const w = size
  const h = size
  const cx = w / 2
  const cy = h / 2
  const radius = Math.min(w, h) * 0.38
  const steps = 4

  // 위쪽(R)에서 시작해 시계방향
  const angleFor = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / keys.length
  const point = (i: number, t: number) => {
    const a = angleFor(i)
    const r = radius * t
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  }

  const polygonPoints = norm.map((t, i) => point(i, t).join(',')).join(' ')

  return (
    <svg className={styles.chart} width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="RIASEC Radar Chart">
      {/* grid rings */}
      {Array.from({ length: steps }, (_, s) => (s + 1) / steps).map((t) => (
        <polygon
          key={t}
          points={keys.map((_, i) => point(i, t).join(',')).join(' ')}
          className={styles.gridRing}
        />
      ))}

      {/* axes */}
      {keys.map((_, i) => {
        const [x, y] = point(i, 1)
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className={styles.gridAxis} />
      })}

      {/* data polygon */}
      <polygon points={polygonPoints} className={styles.dataPolygon} />

      {/* labels + values */}
      {keys.map((k, i) => {
        const labelT = 1.05
        const [labelX, labelY] = point(i, labelT)

        const polyT = norm[i]

        const valueT = polyT + (labelT - polyT) * 0.35
        const [valueX, valueY] = point(i, valueT)

        return (
          <g key={k}>
            {/* 축 라벨 */}
            <text x={labelX} y={labelY} textAnchor="middle" dominantBaseline="middle" className={styles.axisLabel}>
              {k}
            </text>

            {/* 값 */}
            <text x={valueX} y={valueY} textAnchor="middle" dominantBaseline="middle" className={styles.scoreLabel}>
              {values[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
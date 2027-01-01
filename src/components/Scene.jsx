import { motion } from 'motion/react'
import { ALL, QUARTERS } from '../model'

// Each path is two identical halves, so sliding it by half its width loops without a seam
const wave = (y, h) => {
  const half = x => `C${x + 150},${y - h} ${x + 450},${y + h} ${x + 600},${y} C${x + 750},${y - h} ${x + 1050},${y + h} ${x + 1200},${y}`
  return `M0,${y} ${half(0)} ${half(1200)} V300 H0 Z`
}
const WAVES = [wave(90, 46), wave(135, 34), wave(185, 40)]

// The sun crosses the sky with the year: January on the left, December on the right
const sunAt = progress => ({ left: `${54 + progress * 34}%`, top: `${34 - Math.sin(progress * Math.PI) * 22}%` })
const progressOf = (view, month) =>
  month != null ? month / 11 : view === ALL ? 0.5 : (Object.keys(QUARTERS).indexOf(view) + 0.5) / 4

export default function Scene({ view, month, layoutId }) {
  return (
    <motion.div className="scene" aria-hidden layoutId={layoutId} style={{ borderRadius: 28 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div className="sun" initial={false} animate={sunAt(progressOf(view, month))} transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }} />
      {WAVES.map((d, i) => (
        <svg key={d} className={`wave wave-${i + 1}`} viewBox="0 0 2400 300" preserveAspectRatio="none"><path d={d} /></svg>
      ))}
    </motion.div>
  )
}

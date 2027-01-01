import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { EASE } from '../motion'
import { BorderBeam } from 'border-beam'
import { MONTHS, monthTotals, monthsInView, quarterOf } from '../model'
import { Amount, MonthDot, ViewTabs } from './ui'

function spentText({ income, expenses }) {
  if (!income && !expenses) return 'Nothing added yet'
  if (income <= 0) return 'No income yet'
  return `${Math.round((expenses / income) * 100)}% of income spent`
}

function MonthCard({ month, totals }) {
  const { income, expenses, net } = totals
  const share = income > 0 ? Math.max(0, Math.min(1, expenses / income)) : expenses > 0 ? 1 : 0
  return (
    <a className="month-card" href={`#/month/${month + 1}`}>
      <motion.span className="card-ground" layoutId={`month-${month}`} style={{ borderRadius: 18 }} transition={{ duration: 0.6, ease: EASE }} />
      <strong><MonthDot month={month} /> {MONTHS[month]}</strong>
      <span className="card-line">Income <Amount value={income} /></span>
      <span className="card-line">Expenses <Amount value={expenses} /></span>
      <span className="card-line card-net">Net <Amount value={net} /></span>
      <span className="bar"><motion.span className={net < 0 ? 'over' : ''} initial={false} animate={{ scaleX: share }} transition={{ duration: 0.8, ease: EASE }} /></span>
      <small>{spentText(totals)}</small>
    </a>
  )
}

export default function Months({ state, view, onView }) {
  const still = useReducedMotion()
  const thisMonth = new Date().getMonth()
  return (
    <section aria-labelledby="months-title">
      <div className="toolbar">
        <h2 id="months-title">Months</h2>
        <ViewTabs view={view} onChange={onView} label="Months" />
      </div>
      <div className="gallery">
        <AnimatePresence mode="popLayout" initial={false}>
          {monthsInView(view).map((m, i) => {
            const card = <MonthCard month={m} totals={monthTotals(state, m)} />
            return (
              <motion.div key={m} className="card-slot" data-q={quarterOf(m)} layout="position"
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: Math.min(i * 0.03, 0.24) } }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.6, ease: EASE }}>
                {m === thisMonth
                  ? <BorderBeam className="beam" size="pulse-inner" colorVariant="ocean" theme="auto" strength={0.7} duration={5} borderRadius={18} active={!still}>{card}</BorderBeam>
                  : card}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </section>
  )
}

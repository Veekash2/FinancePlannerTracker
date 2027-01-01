import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { MONTHS, monthTotals, moneyShort, monthsInView, quarterOf } from '../model'
import { MonthDot, ViewTabs } from './ui'

export default function Months({ state }) {
  const [view, setView] = useState(() => quarterOf(new Date().getMonth()))
  return (
    <section>
      <h2><CalendarDays size={18} /> Months</h2>
      <div className="toolbar"><ViewTabs view={view} onChange={setView} label="Months" /></div>
      <div className="gallery">
        {monthsInView(view).map(m => {
          const t = monthTotals(state, m)
          return (
            <a key={m} className="month-card" href={`#/month/${m + 1}`}>
              <strong><MonthDot month={m} /> {MONTHS[m]}</strong>
              <span>Income: {moneyShort(t.income)}</span>
              <span>Expenses: {moneyShort(t.expenses)}</span>
              <span>Net: {moneyShort(t.net)}</span>
            </a>
          )
        })}
      </div>
    </section>
  )
}

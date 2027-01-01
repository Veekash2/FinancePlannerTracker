import { useState } from 'react'
import { ArrowLeft, Trash2 } from 'lucide-react'
import { motion } from 'motion/react'
import { EASE } from '../motion'
import { MONTHS, addRow, money, monthTotals, newId, parseAmount, quarterOf, setBudget, spentOnTag, visibleRows } from '../model'
import { LedgerTable } from './Ledger'
import Scene from './Scene'
import { Amount, BigAmount, Tag, TextCell } from './ui'

const DEFAULT_VIEW = { search: '', tag: '', sort: { by: 'date', dir: 'asc' } }

export default function MonthPage({ month, store, onDelete, saveStatus }) {
  const { state, setState, apply } = store
  const [focusId, setFocusId] = useState(null)
  const totals = monthTotals(state, month)
  const budgets = Object.entries(state.budgets[month] ?? {})
  const unbudgeted = state.tags.expenses.filter(t => !budgets.some(([name]) => name === t.name))

  const add = kind => m => {
    const id = newId()
    setFocusId(id)
    apply(addRow, kind, m, id)
  }

  return (
    <main className="page month-page" data-q={quarterOf(month)}>
      <header className="hero hero-month">
        <Scene month={month} layoutId={`month-${month}`} />
        <nav aria-label="Breadcrumb"><a className="back" href="#/"><ArrowLeft size={16} /> All months</a></nav>
        <div className="page-menu">{saveStatus}</div>
        <h1>{MONTHS[month]}</h1>
        <dl className="totals">
          <div className="total-net"><dt>Net</dt><dd><BigAmount value={totals.net} /></dd></div>
          <div><dt>Income</dt><dd><Amount value={totals.income} /></dd></div>
          <div><dt>Expenses</dt><dd><Amount value={totals.expenses} /></dd></div>
        </dl>
      </header>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.15 }}>
      <h2>Budget</h2>
      <p className="muted lead">Set a limit for each expense tag to keep an eye on your spending this month.</p>
      {budgets.map(([name, limit]) => {
        const spent = spentOnTag(state, month, name)
        const left = (limit ?? 0) - spent
        return (
          <div className="budget" key={name}>
            <div className="budget-line">
              <Tag name={name} tags={state.tags.expenses} />
              <TextCell className="num budget-input" label={`Budget for ${name}`} value={limit} placeholder="Set a limit" autoFocus={limit === null}
                format={money} parse={t => { const n = parseAmount(t); return n < 0 ? undefined : n }} onCommit={n => apply(setBudget, month, name, n)} />
              <button className="icon-btn" aria-label={`Remove budget for ${name}`} onClick={() => apply(setBudget, month, name, undefined)}><Trash2 size={14} /></button>
            </div>
            {limit !== null && (
              <>
                <div className="bar"><motion.span className={left < 0 ? 'over' : ''} initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0, Math.min(1, limit ? spent / limit : spent > 0 ? 1 : 0)) }} transition={{ duration: 0.8, ease: EASE }} /></div>
                <small className={left < 0 ? 'danger' : 'muted'}>{money(spent)} spent, {left < 0 ? `${money(-left)} over` : `${money(left)} left`}</small>
              </>
            )}
          </div>
        )
      })}
      {unbudgeted.length > 0 && (
        <select className="select" aria-label="Add a budget" value="" onChange={e => apply(setBudget, month, e.target.value, null)}>
          <option value="" disabled>+ Add a budget for...</option>
          {unbudgeted.map(t => <option key={t.name}>{t.name}</option>)}
        </select>
      )}

      {['income', 'expenses'].map(kind => (
        <section key={kind}>
          <h2>{kind === 'income' ? 'Income' : 'Expenses'}</h2>
          <LedgerTable kind={kind} month={month} store={store} onDelete={onDelete} onAdd={add(kind)} focusId={focusId}
            rows={visibleRows(state[kind], { month, ...DEFAULT_VIEW })} />
        </section>
      ))}

      <h2>Notes</h2>
      <textarea className="notes" aria-label={`Notes for ${MONTHS[month]}`} placeholder="Write anything about this month..." value={state.notes[month] ?? ''}
        onChange={e => { const text = e.target.value; setState(s => ({ ...s, notes: { ...s.notes, [month]: text } })) }} />
      </motion.div>
    </main>
  )
}

import { useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, CircleDot, Lightbulb, Trash2 } from 'lucide-react'
import { MONTHS, addRow, money, monthTotals, newId, parseAmount, setBudget, spentOnTag, visibleRows } from '../model'
import { LedgerTable } from './Ledger'
import { MonthDot, Tag, TextCell } from './ui'

const DEFAULT_VIEW = { search: '', tag: '', sort: { by: 'date', dir: 'asc' } }

export default function MonthPage({ month, store, onDelete }) {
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
    <main className="page month-page">
      <nav className="crumbs" aria-label="Breadcrumb"><a href="#/">Personal Finance Tracker</a> / <span>{MONTHS[month]}</span></nav>
      <MonthDot month={month} size={44} />
      <h1>{MONTHS[month]}</h1>
      <dl className="props">
        <dt><CircleDot size={15} /> Monthly Net</dt><dd>{money(totals.net)}</dd>
        <dt><ArrowDownCircle size={15} /> Total Monthly Expenses</dt><dd>{money(totals.expenses)}</dd>
        <dt><ArrowUpCircle size={15} /> Total Monthly Income</dt><dd>{money(totals.income)}</dd>
      </dl>

      <h2>Budget</h2>
      <div className="callout"><Lightbulb size={18} /> <span>Set a limit for each expense tag to keep an eye on your spending this month.</span></div>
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
                <div className="bar"><div className={left < 0 ? 'over' : ''} style={{ width: `${Math.max(0, Math.min(100, limit ? (spent / limit) * 100 : spent > 0 ? 100 : 0))}%` }} /></div>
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
    </main>
  )
}

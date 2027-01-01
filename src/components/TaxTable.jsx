import { useCallback, useState } from 'react'
import { CalendarDays, Landmark, Paperclip, Plus, Sigma, Trash2, Type } from 'lucide-react'
import { MONTHS, estimatedTax, longDate, money, newId } from '../model'
import { Popover, TextCell } from './ui'

export default function TaxTable({ store }) {
  const { state, setState } = store
  const [anchor, setAnchor] = useState(null)
  const close = useCallback(() => setAnchor(null), [])

  const setTax = change => setState(s => ({ ...s, tax: change(s.tax) }))
  const rows = state.tax.map(t => ({ ...t, income: state.income.find(i => i.id === t.incomeId) }))
  const untracked = state.income.filter(i => i.source && !state.tax.some(t => t.incomeId === i.id))
  const total = rows.reduce((sum, r) => sum + estimatedTax(r.income?.amount), 0)

  return (
    <section>
      <p className="muted">↓ Income tagged <code>Freelance</code> or <code>Side Hustle</code> is added here automatically so you can keep track of your tax obligations!</p>
      <div className="toolbar">
        <h3>Tax database</h3>
        <div className="tools"><button className="btn-new" aria-label="New tax entry" onClick={e => setAnchor(anchor ? null : e.currentTarget)}>New</button></div>
      </div>
      <div className="table-scroll">
        <table className="tax">
          <thead>
            <tr>
              <th><Type size={14} /> Name</th>
              <th><Landmark size={14} /> Income</th>
              <th className="num"><Sigma size={14} /> Income generated</th>
              <th className="num"><Paperclip size={14} /> Estimated Tax</th>
              <th><CalendarDays size={14} /> Date</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td><TextCell className="strong" label="Tax name" value={r.name} onCommit={name => setTax(tax => tax.map(t => (t.id === r.id ? { ...t, name } : t)))} /></td>
                <td className="pad">{r.income?.source || 'Untitled'}</td>
                <td className="pad num">{money(r.income?.amount)}</td>
                <td className="pad num">{money(estimatedTax(r.income?.amount))}</td>
                <td className="pad">{longDate(r.income?.date)}</td>
                <td className="actions"><button className="icon-btn" aria-label={`Remove tax entry for ${r.income?.source || 'untitled'}`} onClick={() => setTax(tax => tax.filter(t => t.id !== r.id))}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && <tfoot><tr><td colSpan={3} className="pad num muted">Total to set aside (25%)</td><td className="pad num strong">{money(total)}</td><td colSpan={2} /></tr></tfoot>}
        </table>
        <button className="new-row" onClick={e => setAnchor(anchor ? null : e.currentTarget)}><Plus size={14} /> New entry</button>
      </div>
      {anchor && (
        <Popover anchor={anchor} onClose={close} width={260}>
          <div className="popover-hint">Track tax on which income?</div>
          <div className="options">
            {untracked.map(i => (
              <button key={i.id} className="option" onClick={() => { setTax(tax => [...tax, { id: newId(), name: 'Tax liability', incomeId: i.id }]); close() }}>
                {i.source} <span className="muted">{MONTHS[i.month]}</span>
              </button>
            ))}
            {!untracked.length && <div className="popover-hint">No other income yet. Add it in the Income table first.</div>}
          </div>
        </Popover>
      )}
    </section>
  )
}

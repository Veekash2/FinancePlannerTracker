import { useCallback, useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, ArrowUpDown, Banknote, CalendarDays, ChevronDown, ListFilter, MinusCircle, MoreHorizontal, Plus, PlusCircle, Search, Tag as TagIcon, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { EASE } from '../motion'
import { MONTHS, addRow, money, monthsInView, newId, parseAmount, quarterOf, updateRow, visibleRows } from '../model'
import { DateCell, MonthDot, Popover, TextCell, ViewTabs } from './ui'
import TagCell from './TagCell'

const SORTS = [['date', 'Date'], ['amount', 'Amount'], ['source', 'Source'], ['tag', 'Tags']]

// The table for one month. Also used on the month page.
export function LedgerTable({ kind, rows, month, store, onDelete, onAdd, focusId }) {
  const { apply } = store
  const [menu, setMenu] = useState(null) // { anchor, row }
  const closeMenu = useCallback(() => setMenu(null), [])
  const SourceIcon = kind === 'income' ? PlusCircle : MinusCircle

  return (
    <div className="table-scroll">
      <table className="ledger">
        <thead>
          <tr>
            <th><SourceIcon size={14} /> Source</th>
            <th className="num"><Banknote size={14} /> Amount</th>
            <th><TagIcon size={14} /> Tags</th>
            <th><CalendarDays size={14} /> Date</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
          {rows.map(r => {
            const set = patch => apply(updateRow, kind, r.id, patch)
            const name = r.source || 'untitled'
            return (
              <motion.tr key={r.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={{ duration: 0.45, ease: EASE }}>
                <td><TextCell className="strong" label={`Source, ${name}`} value={r.source} autoFocus={r.id === focusId} onCommit={source => set({ source: source.trim() })} /></td>
                <td><TextCell className="num" label={`Amount, ${name}`} value={r.amount} format={money} parse={parseAmount} onCommit={amount => set({ amount })} /></td>
                <td><TagCell kind={kind} label={`Tag, ${name}: ${r.tag ?? 'none'}`} value={r.tag} store={store} onCommit={tag => set({ tag })} /></td>
                <td><DateCell label={`Date, ${name}`} value={r.date} onCommit={date => set({ date })} /></td>
                <td className="actions">
                  <button className="icon-btn" aria-label={`More actions, ${name}`} onClick={e => setMenu({ anchor: e.currentTarget, row: r })}><MoreHorizontal size={15} /></button>
                </td>
              </motion.tr>
            )
          })}
          </AnimatePresence>
        </tbody>
      </table>
      <button className="new-row" onClick={() => onAdd(month)}><Plus size={14} /> New entry</button>
      {menu && (
        <Popover anchor={menu.anchor} onClose={closeMenu} width={190}>
          <button className="option danger" onClick={() => { onDelete(kind, menu.row.id); closeMenu() }}><Trash2 size={14} /> Delete</button>
          <div className="popover-hint">Move to month</div>
          <div className="options">
            {MONTHS.map((m, i) => i !== menu.row.month && (
              <button key={m} className="option" onClick={() => { apply(updateRow, kind, menu.row.id, { month: i }); closeMenu() }}><MonthDot month={i} /> {m}</button>
            ))}
          </div>
        </Popover>
      )}
    </div>
  )
}

export default function Ledger({ kind, title, store, onDelete }) {
  const { state, apply } = store
  const thisMonth = new Date().getMonth()
  const [view, setView] = useState(() => quarterOf(thisMonth))
  const [sort, setSort] = useState({ by: 'date', dir: 'asc' })
  const [tag, setTag] = useState('')
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const [collapsed, setCollapsed] = useState({})
  const [focusId, setFocusId] = useState(null)
  const [popover, setPopover] = useState(null) // { type, anchor }
  const closePopover = useCallback(() => setPopover(null), [])

  const months = monthsInView(view)
  const Icon = kind === 'income' ? ArrowUpCircle : ArrowDownCircle
  const toggle = (type, e) => setPopover(popover?.type === type ? null : { type, anchor: e.currentTarget })

  const add = month => {
    const id = newId()
    // A filter could hide the new row, so clear it first
    setTag(''); setSearch(''); setSearching(false)
    setCollapsed(c => ({ ...c, [month]: false }))
    setFocusId(id)
    apply(addRow, kind, month, id)
  }

  return (
    <section data-q={view}>
      <h2 className={`ledger-title ${kind}`}><Icon size={22} /> {title}</h2>
      <div className="toolbar">
        <ViewTabs view={view} onChange={setView} label={title} />
        <div className="tools">
          <button className={`icon-btn ${tag ? 'on' : ''}`} aria-label={`Filter ${title}`} onClick={e => toggle('filter', e)}><ListFilter size={15} /></button>
          <button className="icon-btn on" aria-label={`Sort ${title}`} onClick={e => toggle('sort', e)}><ArrowUpDown size={15} /></button>
          <button className={`icon-btn ${search ? 'on' : ''}`} aria-label={`Search ${title}`} onClick={() => { setSearching(!searching); setSearch('') }}><Search size={15} /></button>
          <button className="btn-new" aria-label={`New ${title.toLowerCase()} entry`} onClick={() => add(months.includes(thisMonth) ? thisMonth : months[0])}>New</button>
        </div>
      </div>
      {searching && (
        <input className="search" autoFocus placeholder={`Search ${title.toLowerCase()}...`} aria-label={`Search ${title} text`} value={search}
          onChange={e => setSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setSearch(''); setSearching(false) } }} />
      )}

      {popover?.type === 'filter' && (
        <Popover anchor={popover.anchor} onClose={closePopover} width={200}>
          <div className="popover-hint">Show only this tag</div>
          <div className="options">
            <button className="option" onClick={() => { setTag(''); closePopover() }}>{!tag && '✓ '}All tags</button>
            {state.tags[kind].map(t => (
              <button key={t.name} className="option" onClick={() => { setTag(t.name); closePopover() }}>{tag === t.name && '✓ '}{t.name}</button>
            ))}
          </div>
        </Popover>
      )}
      {popover?.type === 'sort' && (
        <Popover anchor={popover.anchor} onClose={closePopover} width={200}>
          <div className="popover-hint">Sort by</div>
          {SORTS.map(([by, label]) => (
            <button key={by} className="option" onClick={() => setSort({ ...sort, by })}>{sort.by === by && '✓ '}{label}</button>
          ))}
          <div className="popover-hint">Order</div>
          {[['asc', 'Old → new, low → high'], ['desc', 'New → old, high → low']].map(([dir, label]) => (
            <button key={dir} className="option" onClick={() => setSort({ ...sort, dir })}>{sort.dir === dir && '✓ '}{label}</button>
          ))}
        </Popover>
      )}

      {months.map((m, i) => {
        const rows = visibleRows(state[kind], { month: m, search, tag, sort })
        return (
          <motion.div className="group" key={m} data-q={quarterOf(m)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: Math.min(i * 0.07, 0.24) }}>
            <div className="group-head">
              <button className="icon-btn" aria-expanded={!collapsed[m]} aria-label={`${title} ${MONTHS[m]}`} onClick={() => setCollapsed({ ...collapsed, [m]: !collapsed[m] })}>
                <ChevronDown size={15} className={collapsed[m] ? 'turned' : ''} />
              </button>
              <MonthDot month={m} /> <a href={`#/month/${m + 1}`}>{MONTHS[m]}</a> <span className="muted">{rows.length}</span>
            </div>
            <AnimatePresence initial={false}>
              {!collapsed[m] && (
                <motion.div className="fold" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                  <LedgerTable kind={kind} rows={rows} month={m} store={store} onDelete={onDelete} onAdd={add} focusId={focusId} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )
      })}
    </section>
  )
}

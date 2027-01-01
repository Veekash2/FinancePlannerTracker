import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, Circle } from 'lucide-react'
import { ALL, VIEWS, longDate, quarterOf } from '../model'

export function MonthDot({ month, size = 13 }) {
  return <Circle className={`dot dot-${quarterOf(month)}`} size={size} strokeWidth={6} aria-hidden />
}

export function Tag({ name, tags }) {
  return <span className={`tag tag-${tags.find(t => t.name === name)?.color ?? 'gray'}`}>{name}</span>
}

const QUARTER_FILL = { Q1: '25%', Q2: '50%', Q3: '75%', Q4: '100%' }

export function ViewTabs({ view, onChange, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={`${label} views`}>
      {VIEWS.map(v => (
        <button key={v} role="tab" aria-selected={v === view} className="tab" onClick={() => onChange(v)}>
          {v === ALL ? <CalendarDays size={14} /> : <span className="quarter" style={{ '--fill': QUARTER_FILL[v] }} />}
          {v}
        </button>
      ))}
    </div>
  )
}

// Rendered in a portal so scrolling tables never clip it
export function Popover({ anchor, onClose, width = 240, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: 0, top: 0, opacity: 0 }) // not visibility:hidden, which would block focus

  useLayoutEffect(() => {
    const a = anchor.getBoundingClientRect()
    const height = ref.current.offsetHeight
    const below = a.bottom + 4
    const top = below + height > window.innerHeight ? Math.max(8, a.top - height - 4) : below
    setPos({ top, left: Math.max(8, Math.min(a.left, document.documentElement.clientWidth - width - 8)) })
    const field = ref.current.querySelector('input, button')
    field?.focus({ preventScroll: true })
  }, [anchor, width])

  useEffect(() => {
    const onDown = e => {
      if (!ref.current?.contains(e.target) && !anchor.contains(e.target)) onClose()
    }
    const onKey = e => { if (e.key === 'Escape') { onClose(); anchor.focus?.() } }
    const onScroll = e => { if (!ref.current?.contains(e.target)) onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [anchor, onClose])

  return createPortal(
    <div ref={ref} className="popover" style={{ ...pos, width }}>{children}</div>, document.body)
}

// Shows a formatted value; becomes a plain text field while focused.
// parse() returning undefined means "not valid": the old value is kept.
export function TextCell({ value, onCommit, label, format = v => v ?? '', edit = v => v ?? '', parse = v => v, autoFocus, className = '', placeholder }) {
  const [draft, setDraft] = useState(null)
  const cancelled = useRef(false)

  const commit = () => {
    if (draft !== null && !cancelled.current) {
      const next = parse(draft)
      if (next !== undefined && next !== value) onCommit(next)
    }
    cancelled.current = false
    setDraft(null)
  }
  const invalid = draft !== null && parse(draft) === undefined

  return (
    <input
      className={`cell-input ${className}`}
      aria-label={label}
      aria-invalid={invalid || undefined}
      autoFocus={autoFocus}
      placeholder={placeholder}
      value={draft ?? format(value)}
      onFocus={() => setDraft(String(edit(value)))}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur() }
      }}
    />
  )
}

export function DateCell({ value, onCommit, label }) {
  return (
    <label className="date-cell">
      <span>{longDate(value)}</span>
      <input type="date" aria-label={label} value={value ?? ''}
        onClick={e => { try { e.currentTarget.showPicker() } catch { /* typing still works */ } }}
        onChange={e => onCommit(e.target.value || null)} />
    </label>
  )
}

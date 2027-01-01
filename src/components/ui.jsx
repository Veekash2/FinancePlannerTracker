import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Circle } from 'lucide-react'
import { motion } from 'motion/react'
import NumberFlow from '@number-flow/react'
import { Liquid } from 'liquid-gooey'
import { EASE } from '../motion'
import { VIEWS, money, shortDate, quarterOf } from '../model'



const AMOUNT = { style: 'currency', currency: 'ZAR', currencyDisplay: 'narrowSymbol' }

// Digits roll to their new value when an amount changes
export function Amount({ value }) {
  const digits = Number.isInteger(value) ? 0 : 2
  return <NumberFlow value={value} locales="en-US" format={{ ...AMOUNT, minimumFractionDigits: digits, maximumFractionDigits: digits }} />
}

export function MonthDot({ month, size = 13 }) {
  return <Circle className={`dot dot-${quarterOf(month)}`} size={size} strokeWidth={6} aria-hidden />
}

// The big number on a page: shrinks to fit when the amount is long
export function BigAmount({ value }) {
  return <span className="big-amount" style={{ '--chars': money(value).length - 2 }}><Amount value={value} /></span>
}

// The built-in tags are stored as gray, as in Notion; here each gets a colour of its own
const BUILT_IN = {
  Salary: 'green', Bonus: 'yellow', Freelance: 'blue', Dividends: 'purple', Interest: 'orange', 'Side Hustle': 'pink',
  'Rent/Mortgage': 'blue', Utilities: 'yellow', Groceries: 'green', 'Dining Out': 'orange', Healthcare: 'red',
  Transportation: 'purple', Insurance: 'blue', Entertainment: 'pink',
}

export function Tag({ name, tags }) {
  const color = tags.find(t => t.name === name)?.color ?? 'gray'
  return <span className={`tag tag-${color === 'gray' ? BUILT_IN[name] ?? 'gray' : color}`}>{name}</span>
}

export function ViewTabs({ view, onChange, label }) {
  const list = useRef(null)
  const [thumb, setThumb] = useState(null)

  // Follows the selected tab, including when the font loads or the page resizes
  useLayoutEffect(() => {
    const measure = () => {
      const tab = list.current.querySelector('[aria-selected=true]')
      setThumb({ x: tab.offsetLeft, width: tab.offsetWidth })
    }
    measure()
    const observer = new ResizeObserver(measure)
    list.current.querySelectorAll('.tab').forEach(t => observer.observe(t))
    return () => observer.disconnect()
  }, [view])

  return (
    <div className="tabs" role="tablist" aria-label={`${label} views`} data-q={view} ref={list}>
      {thumb && (
        <div className="tabs-goo" aria-hidden>
          <Liquid fill="var(--q-ink)" blur={5}>
            <Liquid.Item effect="move" move={{ springiness: 0.6, wobble: 0.25, stretch: 0.3, trail: 0.5 }}>
              <span className="thumb" style={{ width: thumb.width, transform: `translateX(${thumb.x}px)` }} />
            </Liquid.Item>
          </Liquid>
        </div>
      )}
      {VIEWS.map(v => (
        <button key={v} role="tab" aria-selected={v === view} className="tab" onClick={() => onChange(v)}>{v}</button>
      ))}
    </div>
  )
}

// Rendered in a portal so scrolling tables never clip it
export function Popover({ anchor, onClose, width = 240, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ left: 0, top: 0, opacity: 0 }) // not visibility:hidden, which would block focus

  const place = useCallback(() => {
    const a = anchor.getBoundingClientRect()
    const height = ref.current.offsetHeight
    // The visible area shrinks when a phone keyboard opens
    const view = window.visualViewport
    const start = view?.offsetTop ?? 0
    const end = start + (view?.height ?? window.innerHeight)
    const below = a.bottom + 4
    const top = below + height > end ? Math.max(start + 8, Math.min(a.top - height - 4, end - height - 8)) : below
    setPos({ top, left: Math.max(8, Math.min(a.left, document.documentElement.clientWidth - width - 8)) })
  }, [anchor, width])

  useLayoutEffect(() => {
    place()
    // On touch screens, leave the keyboard closed until the search box is tapped
    const touch = window.matchMedia('(pointer: coarse)').matches
    const field = ref.current.querySelector(touch ? 'button' : 'input, button')
    ;(field ?? ref.current).focus({ preventScroll: true })
  }, [place])

  useEffect(() => {
    const onDown = e => {
      if (!ref.current?.contains(e.target) && !anchor.contains(e.target)) onClose()
    }
    const onKey = e => { if (e.key === 'Escape') { onClose(); anchor.focus?.() } }
    const onScroll = e => { if (!ref.current?.contains(e.target)) place() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.visualViewport?.addEventListener('resize', place)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.visualViewport?.removeEventListener('resize', place)
    }
  }, [anchor, onClose, place])

  return createPortal(
    <div ref={ref} className="popover" tabIndex={-1} style={{ ...pos, width }}>
      <motion.div className="popover-body" initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.22, ease: EASE }}>{children}</motion.div>
    </div>, document.body)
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
      <span>{shortDate(value)}</span>
      <input type="date" aria-label={label} value={value ?? ''}
        onClick={e => { try { e.currentTarget.showPicker() } catch { /* typing still works */ } }}
        onChange={e => onCommit(e.target.value || null)} />
    </label>
  )
}

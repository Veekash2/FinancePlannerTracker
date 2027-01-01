import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cloud, CloudOff, Download, MoreHorizontal, Upload } from 'lucide-react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react'
import { ALL, MONTHS, parseBackup, quarterOf, removeRow, restoreRow, today, viewTotals } from './model'
import { EASE } from './motion'
import { useStore } from './useStore'
import { Amount, BigAmount, Popover } from './components/ui'
import GithubDialog from './components/GithubDialog'
import { useGithub } from './useGithub'
import Scene from './components/Scene'
import Months from './components/Months'
import Goals from './components/Goals'
import Ledger from './components/Ledger'
import TaxTable from './components/TaxTable'
import MonthPage from './components/MonthPage'

const SAVE_LABEL = { idle: 'Checking GitHub', saving: 'Saving', saved: 'Saved to GitHub', error: 'Not saved yet' }

// #/month/1 to #/month/12 open a month; anything else is the tracker
function monthFromHash() {
  const n = Number(window.location.hash.match(/^#\/month\/(\d+)$/)?.[1])
  return n >= 1 && n <= 12 ? n - 1 : null
}

export default function App() {
  const store = useStore()
  const { state, setState, apply, saveError } = store
  const github = useGithub(state, setState)
  const [connecting, setConnecting] = useState(false)
  const closeDialog = useCallback(() => setConnecting(false), [])
  const [month, setMonth] = useState(monthFromHash)
  const [view, setView] = useState(() => quarterOf(new Date().getMonth()))
  const trackerScroll = useRef(0)
  const [toast, setToast] = useState(null) // { text, undo }
  const [menu, setMenu] = useState(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const fileInput = useRef(null)

  useEffect(() => {
    const onHash = () => {
      const next = monthFromHash()
      setMonth(now => {
        if (now === null && next !== null) trackerScroll.current = window.scrollY
        return next
      })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Opening a month starts at its top; going back returns to where you were
  useLayoutEffect(() => { window.scrollTo(0, month === null ? trackerScroll.current : 0) }, [month])

  useEffect(() => {
    document.title = month === null ? 'Personal Finance Tracker' : `${MONTHS[month]} | Personal Finance Tracker`
  }, [month])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(timer)
  }, [toast])

  const deleteRow = (kind, id) => {
    const before = state
    const row = before[kind].find(r => r.id === id)
    const name = row?.source || row?.name || (kind === 'goals' ? 'Goal' : 'Entry')
    apply(removeRow, kind, id)
    setToast({ text: `${name} deleted`, undo: () => apply(restoreRow, before, kind, id) })
  }

  const exportBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: `finance-tracker-${today()}.json` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    closeMenu()
  }

  const importBackup = async e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const next = parseBackup(await file.text())
      const before = state
      setState(next)
      setToast({ text: 'Backup loaded, replacing what was here', undo: () => setState(before) })
    } catch (err) {
      setToast({ text: err.message })
    }
  }

  const totals = viewTotals(state, view)

  const label = github.config ? SAVE_LABEL[github.status.name] : 'Save to GitHub'
  const SaveIcon = github.config && github.status.name !== 'error' ? Cloud : CloudOff
  const saveStatus = (
    <button className={`save-status ${github.status.name}`} title={github.status.error || undefined} onClick={() => setConnecting(true)}>
      <SaveIcon size={16} aria-hidden /> <span role="status">{label}</span>
    </button>
  )

  return (
    <MotionConfig reducedMotion="user">
    <LayoutGroup>
      {saveError && <div className="banner" role="alert">Your browser would not save the last change. Export a backup before closing this page.</div>}

      {month !== null ? <MonthPage key={month} month={month} store={store} onDelete={deleteRow} saveStatus={saveStatus} /> : (
        <main className="page" data-q={view}>
          <header className="hero">
            <Scene view={view} />
            <div className="page-menu">{saveStatus}
            <button className="icon-btn" aria-label="Backup menu" onClick={e => setMenu(menu ? null : e.currentTarget)}><MoreHorizontal size={18} /></button></div>
            <h1>Personal Finance Tracker</h1>
            <dl className="totals">
              <div className="total-net"><dt>Net, {view === ALL ? 'all months' : view}</dt><dd><BigAmount value={totals.net} /></dd></div>
              <div><dt>Income</dt><dd><Amount value={totals.income} /></dd></div>
              <div><dt>Expenses</dt><dd><Amount value={totals.expenses} /></dd></div>
            </dl>
          </header>
          <Months state={state} view={view} onView={setView} />
          <Goals store={store} onDelete={deleteRow} />
          <div className="columns">
            <Ledger kind="income" title="Income" store={store} onDelete={deleteRow} />
            <Ledger kind="expenses" title="Expenses" store={store} onDelete={deleteRow} />
          </div>
          <TaxTable store={store} />
        </main>
      )}

      <input ref={fileInput} type="file" accept="application/json,.json" aria-label="Backup file" hidden onChange={importBackup} />
      {menu && (
        <Popover anchor={menu} onClose={closeMenu} width={210}>
          <button className="option" onClick={exportBackup}><Download size={14} /> Export backup</button>
          <button className="option" onClick={() => { closeMenu(); fileInput.current.click() }}><Upload size={14} /> Import backup</button>
        </Popover>
      )}
      {connecting && <GithubDialog github={github} onClose={closeDialog} />}
      <AnimatePresence>
      {toast && (
        <motion.div key="toast" className="toast" role="status" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, transition: { duration: 0.18 } }} transition={{ duration: 0.45, ease: EASE }}>
          {toast.text}
          {toast.undo && <button onClick={() => { toast.undo(); setToast(null) }}>Undo</button>}
        </motion.div>
      )}
      </AnimatePresence>
    </LayoutGroup>
    </MotionConfig>
  )
}

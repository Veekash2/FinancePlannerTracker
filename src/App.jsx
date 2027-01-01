import { useCallback, useEffect, useRef, useState } from 'react'
import { Banknote, Download, MoreHorizontal, Upload } from 'lucide-react'
import { MONTHS, parseBackup, removeRow, restoreRow, today } from './model'
import { useStore } from './useStore'
import { Popover } from './components/ui'
import Months from './components/Months'
import Ledger from './components/Ledger'
import TaxTable from './components/TaxTable'
import MonthPage from './components/MonthPage'

// #/month/1 to #/month/12 open a month; anything else is the tracker
function monthFromHash() {
  const n = Number(window.location.hash.match(/^#\/month\/(\d+)$/)?.[1])
  return n >= 1 && n <= 12 ? n - 1 : null
}

export default function App() {
  const store = useStore()
  const { state, setState, apply, saveError } = store
  const [month, setMonth] = useState(monthFromHash)
  const [toast, setToast] = useState(null) // { text, undo }
  const [menu, setMenu] = useState(null)
  const closeMenu = useCallback(() => setMenu(null), [])
  const fileInput = useRef(null)

  useEffect(() => {
    const onHash = () => { setMonth(monthFromHash()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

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
    const name = before[kind].find(r => r.id === id)?.source || 'Entry'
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

  return (
    <>
      {saveError && <div className="banner" role="alert">Your browser would not save the last change. Export a backup before closing this page.</div>}

      {month !== null ? <MonthPage key={month} month={month} store={store} onDelete={deleteRow} /> : (
        <main className="page">
          <div className="page-menu">
            <button className="icon-btn" aria-label="Backup menu" onClick={e => setMenu(menu ? null : e.currentTarget)}><MoreHorizontal size={18} /></button>
          </div>
          <Banknote size={60} strokeWidth={1.4} aria-hidden />
          <h1>Personal Finance Tracker</h1>
          <Months state={state} />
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
      {toast && (
        <div className="toast" role="status">
          {toast.text}
          {toast.undo && <button onClick={() => { toast.undo(); setToast(null) }}>Undo</button>}
        </div>
      )}
    </>
  )
}

// Pure data model: no React, no browser APIs except crypto for ids.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const QUARTERS = { Q1: [0, 1, 2], Q2: [3, 4, 5], Q3: [6, 7, 8], Q4: [9, 10, 11] }
export const ALL = 'All Months'
export const VIEWS = [...Object.keys(QUARTERS), ALL]
export const TAX_RATE = 0.25
const TAXABLE_TAGS = ['freelance', 'side hustle']
const TAG_COLORS = ['pink', 'green', 'red', 'blue', 'orange', 'purple', 'yellow']

export const monthsInView = view => QUARTERS[view] ?? MONTHS.map((_, i) => i)
export const quarterOf = month => Object.keys(QUARTERS)[Math.floor(month / 3)]
export const newId = () => crypto.randomUUID()

const tags = names => names.map(name => ({ name, color: 'gray' }))

export const emptyState = () => ({
  version: 1,
  income: [],    // { id, source, amount, tag, date, month }
  expenses: [],  // same shape
  tax: [],       // { id, name, incomeId }
  tags: {
    income: tags(['Salary', 'Bonus', 'Freelance', 'Dividends', 'Interest', 'Side Hustle']),
    expenses: tags(['Rent/Mortgage', 'Utilities', 'Groceries', 'Dining Out', 'Healthcare', 'Transportation', 'Insurance', 'Entertainment']),
  },
  budgets: {},   // { [month]: { [tag]: limit } }
  goals: [],     // { id, name, target, saved }
  notes: {},     // { [month]: text }
})

// ── Formatting and parsing ───────────────────────────────────────────────
const number = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const signed = (n, prefix, f) => `${n < 0 ? '-' : ''}${prefix}${f.format(Math.abs(n))}`

export const money = n => (n == null ? '' : signed(n, 'ZAR ', number))

// Accepts "1 200,50", "1,200.50", "R1200", "-300". Returns null for blank, undefined if not a number.
export function parseAmount(text) {
  let s = String(text).replace(/zar|r/gi, '').replace(/[\s\u00a0]/g, '')
  if (!s) return null
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.')
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '')
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return undefined
  return Math.round(Number(s) * 100) / 100
}

const pad = n => String(n).padStart(2, '0')
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const shortDate = iso => iso
  ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  : ''

// ── Calculations ─────────────────────────────────────────────────────────
const sum = rows => Math.round(rows.reduce((t, r) => t + (r.amount ?? 0), 0) * 100) / 100

export function monthTotals(state, month) {
  const income = sum(state.income.filter(r => r.month === month))
  const expenses = sum(state.expenses.filter(r => r.month === month))
  return { income, expenses, net: Math.round((income - expenses) * 100) / 100 }
}

export function viewTotals(state, view) {
  const all = monthsInView(view).map(m => monthTotals(state, m))
  const add = key => Math.round(all.reduce((t, m) => t + m[key], 0) * 100) / 100
  return { income: add('income'), expenses: add('expenses'), net: add('net') }
}

export const spentOnTag = (state, month, tag) =>
  sum(state.expenses.filter(r => r.month === month && r.tag === tag))

export const estimatedTax = amount => Math.round((amount ?? 0) * TAX_RATE * 100) / 100

export function visibleRows(rows, { month, search, tag, sort }) {
  const q = search.trim().toLowerCase()
  const dir = sort.dir === 'asc' ? 1 : -1
  return rows
    .filter(r => r.month === month
      && (!tag || r.tag === tag)
      && (!q || `${r.source} ${r.tag ?? ''} ${r.amount ?? ''}`.toLowerCase().includes(q)))
    .sort((a, b) => {
      const x = a[sort.by], y = b[sort.by]
      const blankX = x == null || x === '', blankY = y == null || y === ''
      if (blankX || blankY) return blankX - blankY // blanks always last
      return dir * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y)))
    })
}

// ── Changes (each returns a new state) ───────────────────────────────────
export function addRow(state, kind, month, id = newId()) {
  // Automation: a new row gets today's date
  const row = { id, source: '', amount: null, tag: null, date: today(), month }
  return { ...state, [kind]: [...state[kind], row] }
}

export function updateRow(state, kind, id, patch) {
  const next = { ...state, [kind]: state[kind].map(r => (r.id === id ? { ...r, ...patch } : r)) }
  // Automation: income tagged Freelance or Side Hustle gets a tax row, once
  const taxable = kind === 'income' && patch.tag && TAXABLE_TAGS.includes(patch.tag.toLowerCase())
  if (taxable && !state.tax.some(t => t.incomeId === id)) {
    next.tax = [...state.tax, { id: newId(), name: 'Tax liability', incomeId: id }]
  }
  return next
}

export function removeRow(state, kind, id) {
  const next = { ...state, [kind]: state[kind].filter(r => r.id !== id) }
  if (kind === 'income') next.tax = state.tax.filter(t => t.incomeId !== id)
  return next
}

// Puts back whatever `before` had that `removeRow` took out, keeping later edits
export function restoreRow(state, before, kind, id) {
  const putBack = (now, old, match) => [...now, ...old.filter(r => match(r) && !now.some(n => n.id === r.id))]
  const next = { ...state, [kind]: putBack(state[kind], before[kind], r => r.id === id) }
  if (kind === 'income') next.tax = putBack(state.tax, before.tax, t => t.incomeId === id)
  return next
}

export function addTag(state, kind, name) {
  const list = state.tags[kind]
  if (list.some(t => t.name.toLowerCase() === name.toLowerCase())) return state
  const color = TAG_COLORS[list.length % TAG_COLORS.length]
  return { ...state, tags: { ...state.tags, [kind]: [...list, { name, color }] } }
}

export const tagInUse = (state, kind, name) =>
  state[kind].some(r => r.tag === name)
  || (kind === 'expenses' && Object.values(state.budgets).some(b => name in b))

export const removeTag = (state, kind, name) =>
  ({ ...state, tags: { ...state.tags, [kind]: state.tags[kind].filter(t => t.name !== name) } })

// ── Savings goals ────────────────────────────────────────────────────────
export const addGoal = (state, id = newId()) =>
  ({ ...state, goals: [...state.goals, { id, name: '', target: null, saved: null }] })

// A negative amount takes money out
export const addToGoal = (state, id, amount) =>
  ({ ...state, goals: state.goals.map(g => (g.id === id ? { ...g, saved: Math.round(((g.saved ?? 0) + amount) * 100) / 100 } : g)) })

export function goalProgress({ target, saved }) {
  const have = saved ?? 0
  return {
    share: target ? Math.max(0, Math.min(1, have / target)) : 0,
    left: target ? Math.round((target - have) * 100) / 100 : null,
  }
}

export function setBudget(state, month, tag, limit) {
  const forMonth = { ...state.budgets[month] }
  if (limit === undefined) delete forMonth[tag]
  else forMonth[tag] = limit
  return { ...state, budgets: { ...state.budgets, [month]: forMonth } }
}

// ── Backup files ─────────────────────────────────────────────────────────
// Throws with a readable message rather than loading something half-valid.
export function parseBackup(text) {
  let data
  try { data = JSON.parse(text) } catch { throw new Error('That file is not valid JSON.') }
  const base = emptyState()
  const isRow = r => r && typeof r.id === 'string' && typeof r.source === 'string'
    && (r.amount === null || Number.isFinite(r.amount))
    && Number.isInteger(r.month) && r.month >= 0 && r.month < 12
    && (!r.date || /^\d{4}-\d{2}-\d{2}$/.test(r.date))
  const isGoal = g => g && typeof g.id === 'string' && typeof g.name === 'string'
    && [g.target, g.saved].every(n => n === null || Number.isFinite(n))
  const isTag = t => t && typeof t.name === 'string'
  const ok = data?.version === 1
    && ['income', 'expenses'].every(k => Array.isArray(data[k]) && data[k].every(isRow)
      && Array.isArray(data.tags?.[k]) && data.tags[k].every(isTag))
    && Array.isArray(data.tax) && data.tax.every(t => t && typeof t.id === 'string')
    && (data.goals === undefined || (Array.isArray(data.goals) && data.goals.every(isGoal))) // older backups have no goals
  if (!ok) throw new Error('That file is not a Personal Finance Tracker backup.')
  return { ...base, ...data, budgets: data.budgets ?? {}, notes: data.notes ?? {} }
}

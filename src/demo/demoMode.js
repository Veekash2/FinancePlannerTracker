// Development-only demo mode: no Google sign-in, all data in this browser's localStorage.
// Only ever loaded via dynamic import behind import.meta.env.DEV, so it is not in production builds.
import { api } from '../storage'
import { addAccount, getAccounts } from '../utils/accounts'

const avatar = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#6366f1"/><text x="24" y="32" font-family="sans-serif" font-size="24" fill="#fff" text-anchor="middle">D</text></svg>`

export const DEMO_USER = {
  email: 'demo@localhost',
  name: 'Demo User',
  picture: `data:image/svg+xml,${encodeURIComponent(avatar)}`,
}

const storeKey = table => `fp_demo_${table}`
const read = table => JSON.parse(localStorage.getItem(storeKey(table)) || '[]')
const write = (table, rows) => localStorage.setItem(storeKey(table), JSON.stringify(rows))

function insert(table, body) {
  const row = { ...body, id: crypto.randomUUID(), user_email: DEMO_USER.email, created_at: new Date().toISOString() }
  write(table, [...read(table), row])
  return row
}

function update(table, id, body) {
  write(table, read(table).map(r => (r.id === id ? { ...r, ...body } : r)))
  return { ok: true }
}

function remove(table, id) {
  write(table, read(table).filter(r => r.id !== id))
  return { ok: true }
}

const ascending = field => (a, b) => (a[field] ?? '').localeCompare(b[field] ?? '')
const descending = field => (a, b) => ascending(field)(b, a)

// Same methods as `api` in storage.js; getSummary is inherited because it is built on these.
const demoApi = {
  getTransactions: async () => read('transactions').sort(descending('date')),
  addTransaction: async body => insert('transactions', body),
  updateTransaction: async (id, body) => update('transactions', id, body),
  deleteTransaction: async id => remove('transactions', id),

  getGoals: async () => read('goals').sort(descending('created_at')),
  addGoal: async body => insert('goals', { current_amount: 0, color: '#6366f1', ...body }),
  updateGoal: async (id, body) => update('goals', id, body),
  deleteGoal: async id => remove('goals', id),

  getSubscriptions: async () => read('subscriptions').sort(ascending('next_billing_date')),
  addSubscription: async body => insert('subscriptions', { color: '#6366f1', ...body }),
  updateSubscription: async (id, body) => update('subscriptions', id, body),
  deleteSubscription: async id => remove('subscriptions', id),

  async getDailyTokensUsed() {
    const today = new Date().toISOString().slice(0, 10)
    return JSON.parse(localStorage.getItem(storeKey('tokens')) || '{}')[today] ?? 0
  },
  async addDailyTokens(count) {
    const today = new Date().toISOString().slice(0, 10)
    const used = await demoApi.getDailyTokensUsed()
    localStorage.setItem(storeKey('tokens'), JSON.stringify({ [today]: used + count }))
  },
}

const pad = n => String(n).padStart(2, '0')
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

function seed() {
  const now = new Date()
  const today = isoDate(now)
  const dateAt = (monthOffset, day) => isoDate(new Date(now.getFullYear(), now.getMonth() + monthOffset, day))

  // [day of month, description, amount, category, type]
  const monthly = [
    [1, 'Monthly salary', 32000, 'Salary', 'income'],
    [1, 'Rent', 9500, 'Bills', 'expense'],
    [3, 'Grocery shop', 1850, 'Food', 'expense'],
    [6, 'Fuel', 950, 'Transport', 'expense'],
    [10, 'Electricity', 1200, 'Bills', 'expense'],
    [14, 'Dinner out', 620, 'Food', 'expense'],
    [17, 'Pharmacy', 340, 'Health', 'expense'],
    [20, 'Freelance project', 4500, 'Freelance', 'income'],
    [22, 'Clothing', 1100, 'Shopping', 'expense'],
    [25, 'Movie night', 280, 'Entertainment', 'expense'],
  ]
  for (const offset of [-2, -1, 0]) {
    for (const [day, description, amount, category, type] of monthly) {
      const date = dateAt(offset, day)
      // Vary expenses a little between months so the trend charts aren't flat
      const value = type === 'expense' && category !== 'Bills' ? Math.round(amount * (1 + offset * 0.08)) : amount
      if (date <= today) insert('transactions', { description, amount: value, category, type, date })
    }
  }

  insert('goals', { name: 'Emergency fund', target_amount: 60000, current_amount: 24000, color: '#22c55e', deadline: dateAt(8, 1) })
  insert('goals', { name: 'Holiday', target_amount: 20000, current_amount: 6500, color: '#f59e0b', deadline: dateAt(5, 1) })

  const inDays = n => isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n))
  insert('subscriptions', { name: 'Video streaming', amount: 199, billing_cycle: 'monthly', category: 'Streaming', next_billing_date: inDays(5), color: '#ef4444' })
  insert('subscriptions', { name: 'Music', amount: 65, billing_cycle: 'monthly', category: 'Music', next_billing_date: inDays(12), color: '#22c55e' })
  insert('subscriptions', { name: 'Cloud storage', amount: 1200, billing_cycle: 'yearly', category: 'Cloud', next_billing_date: inDays(90), color: '#3b82f6' })

  if (!getAccounts(DEMO_USER.email).length) {
    const cheque = addAccount(DEMO_USER.email, { name: 'Everyday account', type: 'cheque', balance: 14500 })
    addAccount(DEMO_USER.email, { name: 'Savings', type: 'savings', balance: 30500 })
    // addAccount ids are millisecond timestamps, so these can collide when created back to back
    const accounts = getAccounts(DEMO_USER.email).map((a, i) => ({ ...a, id: `${cheque.id}${i}` }))
    localStorage.setItem(`fp_accounts_${DEMO_USER.email}`, JSON.stringify(accounts))
  }
}

export function startDemo() {
  Object.assign(api, demoApi)
  // Seed once; an emptied list stays empty
  if (localStorage.getItem(storeKey('transactions')) === null) seed()
  return DEMO_USER
}

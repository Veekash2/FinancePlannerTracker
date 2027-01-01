// Three-way merge, so changes made on two devices are both kept.
// base: what was last saved to GitHub. Anything ours changed since then wins; the rest follows theirs.
import { emptyState } from './model.js'

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function mergeMap(base, ours, theirs, both = (b, o) => o) {
  const out = {}
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
    const b = base[key], o = ours[key], t = theirs[key]
    const value = same(o, b) ? t : same(t, b) ? o : both(b, o, t)
    if (value !== undefined) out[key] = value
  }
  return out
}

// The "k" prefix stops number-like keys from being reordered
const mergeList = (base, ours, theirs, key) => {
  const byKey = list => Object.fromEntries(list.map(x => [`k${x[key]}`, x]))
  return Object.values(mergeMap(byKey(base), byKey(ours), byKey(theirs)))
}

export function mergeStates(base, ours, theirs) {
  const b = base ?? emptyState()
  const tags = kind => mergeList(b.tags[kind], ours.tags[kind], theirs.tags[kind], 'name')
  const income = mergeList(b.income, ours.income, theirs.income, 'id')
  return {
    ...theirs,
    income,
    expenses: mergeList(b.expenses, ours.expenses, theirs.expenses, 'id'),
    tax: mergeList(b.tax, ours.tax, theirs.tax, 'id').filter(t => !t.incomeId || income.some(i => i.id === t.incomeId)),
    goals: mergeList(b.goals ?? [], ours.goals ?? [], theirs.goals ?? [], 'id'),
    tags: { income: tags('income'), expenses: tags('expenses') },
    budgets: mergeMap(b.budgets, ours.budgets, theirs.budgets, (x, o, t) => mergeMap(x ?? {}, o ?? {}, t ?? {})),
    notes: mergeMap(b.notes, ours.notes, theirs.notes),
  }
}

export const sameState = same

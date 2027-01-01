import test from 'node:test'
import assert from 'node:assert/strict'
import * as m from '../src/model.js'

test('parses amounts the way people type them', () => {
  const cases = { '1200': 1200, 'R1 200,50': 1200.5, '1,200.50': 1200.5, 'ZAR 2,626.00': 2626, '-300': -300, '-ZAR 300.00': -300, '12,5': 12.5, '': null }
  for (const [text, n] of Object.entries(cases)) assert.equal(m.parseAmount(text), n, text)
  for (const bad of ['abc', '1.2.3', '1,2,3', '--5', '-']) assert.equal(m.parseAmount(bad), undefined, bad)
})

test('formats money', () => {
  assert.equal(m.money(-300), '-ZAR 300.00')
  assert.equal(m.money(null), '')
})

test('totals follow the chosen month, not the date, and avoid float drift', () => {
  let s = m.addRow(m.emptyState(), 'income', 1, 'a')
  s = m.updateRow(s, 'income', 'a', { amount: 0.1, date: '2024-03-10' })
  s = m.updateRow(m.addRow(s, 'income', 1, 'b'), 'income', 'b', { amount: 0.2 })
  s = m.updateRow(m.addRow(s, 'expenses', 1, 'c'), 'expenses', 'c', { amount: 1 })
  assert.deepEqual(m.monthTotals(s, 1), { income: 0.3, expenses: 1, net: -0.7 })
  assert.equal(m.monthTotals(s, 2).income, 0)
})

test('new rows get today\'s date', () => {
  assert.equal(m.addRow(m.emptyState(), 'expenses', 0).expenses[0].date, m.today())
})

test('taxable tags create one tax row; expenses and other tags do not', () => {
  let s = m.addRow(m.addRow(m.emptyState(), 'income', 0, 'a'), 'expenses', 0, 'x')
  s = m.updateRow(s, 'income', 'a', { tag: 'Salary' })
  s = m.updateRow(s, 'expenses', 'x', { tag: 'Freelance' })
  assert.equal(s.tax.length, 0)
  s = m.updateRow(s, 'income', 'a', { tag: 'Side Hustle' })
  s = m.updateRow(s, 'income', 'a', { tag: 'Freelance' })
  assert.equal(s.tax.length, 1)
  assert.equal(m.estimatedTax(200), 50)
})

test('undoing a delete restores the row and its tax entry, keeping later edits', () => {
  let s = m.updateRow(m.addRow(m.emptyState(), 'income', 0, 'a'), 'income', 'a', { tag: 'Freelance' })
  const before = s
  s = m.removeRow(s, 'income', 'a')
  assert.deepEqual([s.income.length, s.tax.length], [0, 0])
  s = m.restoreRow(m.addRow(s, 'income', 0, 'later'), before, 'income', 'a')
  assert.deepEqual([s.income.length, s.tax.length], [2, 1])
})

test('blank values sort last in both directions', () => {
  const rows = [null, '2025-01-01', '2024-01-01'].map((date, i) => ({ id: i, source: '', month: 0, date }))
  const ids = dir => m.visibleRows(rows, { month: 0, search: '', tag: '', sort: { by: 'date', dir } }).map(r => r.id)
  assert.deepEqual(ids('asc'), [2, 1, 0])
  assert.deepEqual(ids('desc'), [1, 2, 0])
})

test('backups round-trip and bad files are refused', () => {
  const s = m.addRow(m.emptyState(), 'income', 3)
  assert.deepEqual(m.parseBackup(JSON.stringify(s)), s)
  for (const bad of ['nope', 'null', '{}', JSON.stringify({ ...s, income: [{ id: 'x' }] })]) assert.throws(() => m.parseBackup(bad))
})

test('a view adds up its months, and All Months adds up the year', () => {
  let s = m.emptyState()
  for (const [kind, month, amount] of [['income', 0, 100.1], ['income', 2, 50.2], ['expenses', 1, 30.3], ['income', 11, 10]]) {
    s = m.addRow(s, kind, month, `${kind}${month}`)
    s = m.updateRow(s, kind, `${kind}${month}`, { amount })
  }
  assert.deepEqual(m.viewTotals(s, 'Q1'), { income: 150.3, expenses: 30.3, net: 120 })
  assert.deepEqual(m.viewTotals(s, 'All Months'), { income: 160.3, expenses: 30.3, net: 130 })
})

test('savings goals add up, cap at 100%, and can be restored', () => {
  let s = m.addGoal(m.emptyState(), 'g')
  assert.deepEqual(m.goalProgress(s.goals[0]), { share: 0, left: null })
  s = m.updateRow(s, 'goals', 'g', { name: 'Car', target: 1000 })
  s = m.addToGoal(m.addToGoal(s, 'g', 250.1), 'g', 0.2)
  assert.deepEqual(m.goalProgress(s.goals[0]), { share: 0.2503, left: 749.7 })
  assert.equal(m.goalProgress({ target: 100, saved: 150 }).share, 1)
  assert.deepEqual(m.restoreRow(m.removeRow(s, 'goals', 'g'), s, 'goals', 'g'), s)
})

test('backups made before goals existed still load', () => {
  const old = m.emptyState()
  delete old.goals
  assert.deepEqual(m.parseBackup(JSON.stringify(old)).goals, [])
  assert.throws(() => m.parseBackup(JSON.stringify({ ...old, goals: [{ id: 1 }] })))
})

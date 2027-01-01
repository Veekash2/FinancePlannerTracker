import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import * as m from '../src/model.js'
import { mergeStates } from '../src/merge.js'
import { readRemote } from '../src/github.js'
import { syncOnce } from '../src/sync.js'

const config = { repo: 'me/data', token: 'test' }
const put = (s, kind, id, patch) => m.updateRow(m.addRow(s, kind, 0, id), kind, id, patch)

// A stand-in for GitHub's file API
let hub
beforeEach(() => {
  hub = { private: true, file: null, sha: null, commits: 0, conflict: null, stale: null, auth: [] }
  const reply = (status, body) => ({ status, ok: status < 300, json: async () => body })
  globalThis.fetch = async (url, { method = 'GET', body, headers }) => {
    hub.auth.push([new URL(url).origin, headers.Authorization])
    if (!url.includes('/contents/')) return reply(200, { private: hub.private })
    if (method === 'GET') {
      const seen = hub.stale ?? hub
      hub.stale = null
      return seen.file ? reply(200, { sha: seen.sha, content: seen.file }) : reply(404, {})
    }
    hub.conflict?.(); hub.conflict = null
    const sent = JSON.parse(body)
    if ((sent.sha ?? null) !== hub.sha) return reply(409, {})
    Object.assign(hub, { file: sent.content, sha: `v${++hub.commits}` })
    return reply(200, { content: { sha: hub.sha } })
  }
})

test('first save creates the file, and an unchanged sync makes no commit', async () => {
  const s = put(m.emptyState(), 'income', 'a', { source: 'Café ☕', amount: 10 })
  const meta = await syncOnce(config, s, null)
  assert.equal(hub.commits, 1)
  assert.deepEqual((await readRemote(config)).state, s)
  await syncOnce(config, s, meta)
  assert.equal(hub.commits, 1)
})

test('a new browser receives the saved data without overwriting it', async () => {
  const s = put(m.emptyState(), 'income', 'a', { amount: 10 })
  await syncOnce(config, s, null)
  const meta = await syncOnce(config, m.emptyState(), null)
  assert.deepEqual(meta.base, s)
  assert.equal(hub.commits, 1)
})

test('changes from two devices are both kept', async () => {
  const start = put(put(m.emptyState(), 'income', 'a', { amount: 1 }), 'expenses', 'x', { amount: 5 })
  const meta = await syncOnce(config, start, null)
  const phone = m.setBudget(m.removeRow(start, 'expenses', 'x'), 0, 'Groceries', 100)
  const laptop = m.setBudget(put(start, 'income', 'b', { amount: 2 }), 0, 'Utilities', 50)
  hub.conflict = () => Object.assign(hub, { sha: 'other', file: btoa(JSON.stringify(phone)) })
  const { base } = await syncOnce(config, laptop, meta)
  assert.deepEqual(base.income.map(r => r.id), ['a', 'b'])
  assert.deepEqual(base.expenses, [])
  assert.deepEqual(base.budgets[0], { Groceries: 100, Utilities: 50 })
})

test('an old version served after a save does not undo newer changes', async () => {
  const one = put(m.emptyState(), 'income', 'a', { amount: 1 })
  const first = await syncOnce(config, one, null)
  const old = { file: hub.file, sha: hub.sha }
  const two = m.updateRow(one, 'income', 'a', { amount: 2 })
  const second = await syncOnce(config, two, first)
  hub.stale = old
  assert.equal((await syncOnce(config, two, second)).base.income[0].amount, 2)
})

test('refuses a public repo, and leaves an unreadable file alone', async () => {
  hub.private = false
  await assert.rejects(syncOnce(config, m.emptyState(), null), /public/)
  Object.assign(hub, { private: true, file: btoa('broken'), sha: 'x' })
  await assert.rejects(syncOnce(config, m.emptyState(), null), /left alone/)
  assert.equal(hub.commits, 0)
  assert.ok(hub.auth.every(([origin]) => origin === 'https://api.github.com'))
})

test('tax rows go when their income was deleted on another device', () => {
  const base = put(m.emptyState(), 'income', 'a', { tag: 'Freelance' })
  const renamed = { ...base, tax: base.tax.map(t => ({ ...t, name: 'Mine' })) }
  assert.deepEqual(mergeStates(base, renamed, m.removeRow(base, 'income', 'a')).tax, [])
})

test('goals from two devices are both kept, even if the last save had none', () => {
  const base = m.emptyState()
  delete base.goals
  const merged = mergeStates(base, m.addGoal(m.emptyState(), 'a'), m.addGoal(m.emptyState(), 'b'))
  assert.deepEqual(merged.goals.map(g => g.id).sort(), ['a', 'b'])
})

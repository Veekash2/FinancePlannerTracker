import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Trash2 } from 'lucide-react'
import { addGoal, addToGoal, goalProgress, money, newId, parseAmount, updateRow } from '../model'
import { EASE } from '../motion'
import { Amount, TextCell } from './ui'

const notNegative = text => { const n = parseAmount(text); return n < 0 ? undefined : n }

function AddMoney({ goal, apply }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const name = goal.name || 'this goal'

  const submit = e => {
    e.preventDefault()
    const amount = parseAmount(text)
    if (!amount) { setError('Type an amount, like 250.'); return }
    if ((goal.saved ?? 0) + amount < 0) { setError('That is more than you have saved.'); return }
    apply(addToGoal, goal.id, amount)
    setText(''); setError('')
  }

  return (
    <form className="goal-add" onSubmit={submit}>
      <input aria-label={`Add money to ${name}`} placeholder="Add money" inputMode="text" value={text} aria-invalid={error ? true : undefined}
        onChange={e => { setText(e.target.value); setError('') }} />
      <button className="btn-new" aria-label={`Add to ${name}`}>Add</button>
      {error && <small className="danger" role="alert">{error}</small>}
    </form>
  )
}

function goalText({ share, left }, goal) {
  if (!goal.target) return 'Set a target to see your progress'
  if (left <= 0) return 'Goal reached'
  return `${Math.floor(share * 100)}% saved, ${money(left)} to go`
}

export default function Goals({ store, onDelete }) {
  const { state, apply } = store
  const [focusId, setFocusId] = useState(null)

  const add = () => {
    const id = newId()
    setFocusId(id)
    apply(addGoal, id)
  }

  return (
    <section aria-labelledby="goals-title" data-q="All Months">
      <div className="toolbar">
        <h2 id="goals-title">Savings goals</h2>
        <button className="btn-new" aria-label="New savings goal" onClick={add}>New</button>
      </div>
      {state.goals.length === 0 && <p className="muted">Nothing to save for yet. Choose New to add your first goal.</p>}
      <div className="goals">
        <AnimatePresence mode="popLayout" initial={false}>
          {state.goals.map(goal => {
            const progress = goalProgress(goal)
            const name = goal.name || 'untitled goal'
            return (
              <motion.article key={goal.id} className="goal" layout="position" aria-label={name}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.6, ease: EASE }}>
                <div className="goal-head">
                  <TextCell className="goal-name" label={`Goal name, ${name}`} placeholder="Name this goal" value={goal.name} autoFocus={goal.id === focusId}
                    onCommit={text => apply(updateRow, 'goals', goal.id, { name: text.trim() })} />
                  <button className="icon-btn" aria-label={`Delete ${name}`} onClick={() => onDelete('goals', goal.id)}><Trash2 size={16} /></button>
                </div>
                <div className="goal-saved"><Amount value={goal.saved ?? 0} /></div>
                <span className="bar"><motion.span initial={false} animate={{ scaleX: progress.share }} transition={{ duration: 0.9, ease: EASE }} /></span>
                <small>{goalText(progress, goal)}</small>
                <div className="goal-fields">
                  <label>Saved<TextCell label={`Saved for ${name}`} value={goal.saved} placeholder="0" format={money} parse={notNegative} onCommit={saved => apply(updateRow, 'goals', goal.id, { saved })} /></label>
                  <label>Target<TextCell label={`Target for ${name}`} value={goal.target} placeholder="Set a target" format={money} parse={notNegative} onCommit={target => apply(updateRow, 'goals', goal.id, { target })} /></label>
                </div>
                <AddMoney goal={goal} apply={apply} />
              </motion.article>
            )
          })}
        </AnimatePresence>
      </div>
    </section>
  )
}

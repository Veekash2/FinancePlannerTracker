import { useCallback, useState } from 'react'
import { X } from 'lucide-react'
import { addTag, removeTag, tagInUse } from '../model'
import { Popover, Tag } from './ui'

export default function TagCell({ kind, value, store, onCommit, label }) {
  const { state, apply } = store
  const [anchor, setAnchor] = useState(null)
  const [query, setQuery] = useState('')
  const close = useCallback(() => { setAnchor(null); setQuery('') }, [])

  const tags = state.tags[kind]
  const name = query.trim()
  const matches = tags.filter(t => t.name.toLowerCase().includes(name.toLowerCase()))
  // Enter only picks tags that start with the text, so "Car" makes a new tag instead of picking Healthcare
  const startsWith = matches.find(t => t.name.toLowerCase().startsWith(name.toLowerCase()))
  const exact = tags.find(t => t.name.toLowerCase() === name.toLowerCase())

  const choose = tag => { onCommit(tag); close(); anchor.focus() }
  const create = () => { apply(addTag, kind, name); choose(name) }

  return (
    <>
      <button className="tag-cell" aria-label={label} aria-haspopup="listbox" onClick={e => setAnchor(anchor ? null : e.currentTarget)}>
        {value && <Tag name={value} tags={tags} />}
      </button>
      {anchor && (
        <Popover anchor={anchor} onClose={close}>
          <input className="popover-search" placeholder="Search for an option..." aria-label="Search tags"
            value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key !== 'Enter' || !name) return
              if (exact) choose(exact.name)
              else if (startsWith) choose(startsWith.name)
              else create()
            }} />
          <div className="popover-hint">Select an option or create one</div>
          <div className="options">
            {value && !name && <button className="option muted" onClick={() => choose(null)}>Clear tag</button>}
            {matches.map(t => (
              <div key={t.name} className="option-row">
                <button className="option" onClick={() => choose(t.name)}><Tag name={t.name} tags={tags} /></button>
                {!tagInUse(state, kind, t.name) && (
                  <button className="icon-btn" aria-label={`Delete tag ${t.name}`} onClick={() => apply(removeTag, kind, t.name)}><X size={13} /></button>
                )}
              </div>
            ))}
            {name && !exact && <button className="option" onClick={create}>Create <span className="tag tag-gray">{name}</span></button>}
          </div>
        </Popover>
      )}
    </>
  )
}

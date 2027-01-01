import { useCallback, useEffect, useState } from 'react'
import { emptyState, parseBackup } from './model'

const KEY = 'pft_data_v1'

function load() {
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptyState()
  try {
    return parseBackup(raw)
  } catch {
    // Never overwrite data we could not read
    localStorage.setItem(`${KEY}_unreadable_${Date.now()}`, raw)
    return emptyState()
  }
}

export function useStore() {
  const [state, setState] = useState(load)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    const json = JSON.stringify(state)
    if (json === localStorage.getItem(KEY)) return
    try {
      localStorage.setItem(KEY, json)
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [state])

  // Keep two open tabs in step instead of letting one overwrite the other
  useEffect(() => {
    const onStorage = e => { if (e.key === KEY && e.newValue) setState(load()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const apply = useCallback((change, ...args) => setState(s => change(s, ...args)), [])
  return { state, setState, apply, saveError }
}

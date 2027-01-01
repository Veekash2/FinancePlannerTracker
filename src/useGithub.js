import { useCallback, useEffect, useRef, useState } from 'react'
import { mergeStates, sameState } from './merge'
import { readRemote } from './github'
import { syncOnce, wait } from './sync'

const CONFIG = 'pft_github'      // { repo, token }
const META = 'pft_github_saved'  // { repo, base, sha, old }: what GitHub last had
const read = key => { try { return JSON.parse(localStorage.getItem(key)) } catch { return null } }

export function useGithub(state, setState) {
  const [config, setConfig] = useState(() => read(CONFIG))
  const [status, setStatus] = useState({ name: 'idle', error: '' }) // idle | saving | saved | error
  const latest = useRef(state)
  const running = useRef(false)
  useEffect(() => { latest.current = state }, [state])

  const sync = useCallback(async () => {
    if (!config || running.current) return
    running.current = true
    try {
      let ours
      do {
        ours = latest.current
        const found = read(META)
        const meta = found?.repo === config.repo ? found : null
        if (!sameState(ours, meta?.base)) setStatus({ name: 'saving', error: '' })
        const next = await syncOnce(config, ours, meta)
        if (!sameState(next.base, ours)) {
          // Keep anything typed while the request was under way
          const before = ours
          setState(now => mergeStates(before, now, next.base))
        }
        localStorage.setItem(META, JSON.stringify({ ...next, repo: config.repo }))
      } while (!sameState(latest.current, read(META)?.base) && !sameState(latest.current, ours) && await wait(1000).then(() => true))
      setStatus({ name: 'saved', error: '' })
    } catch (err) {
      setStatus({ name: 'error', error: err.message })
    } finally {
      running.current = false
    }
  }, [config, setState])

  // Save shortly after the last change, so typing a note is one commit and not fifty
  useEffect(() => {
    if (!config) return
    const meta = read(META)
    if (meta?.repo === config.repo && sameState(state, meta.base)) return
    const timer = setTimeout(sync, 1200)
    return () => clearTimeout(timer)
  }, [state, config, sync])

  // Pick up changes from other devices, and retry after a failure
  useEffect(() => {
    if (!config) return
    const start = setTimeout(sync, 0)
    const onShow = () => { if (document.visibilityState === 'visible') sync() }
    const retry = setInterval(onShow, 60000)
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', onShow)
    return () => {
      clearTimeout(start)
      clearInterval(retry)
      window.removeEventListener('online', sync)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [config, sync])

  const connect = useCallback(async next => {
    await readRemote(next) // throws with a readable reason
    localStorage.setItem(CONFIG, JSON.stringify(next))
    setConfig(next)
  }, [])

  const disconnect = useCallback(() => {
    localStorage.removeItem(CONFIG)
    localStorage.removeItem(META)
    setConfig(null)
    setStatus({ name: 'idle', error: '' })
  }, [])

  return { config, status, connect, disconnect, sync }
}

import { mergeStates, sameState } from './merge.js'
import { readRemote, writeRemote } from './github.js'

export const wait = ms => new Promise(done => setTimeout(done, ms))

export async function syncOnce(config, ours, meta) {
  for (let attempt = 0; attempt < 4; attempt++) {
    let { sha, state: theirs } = await readRemote(config)
    // GitHub can briefly serve an older version after a save; that must not undo newer changes
    if (sha !== meta?.sha && meta?.old.includes(sha)) ({ sha, base: theirs } = meta)
    const merged = theirs ? mergeStates(meta?.base, ours, theirs) : ours
    if (theirs && sameState(merged, theirs)) return { ...meta, base: merged, sha, old: meta?.old ?? [] }
    const saved = await writeRemote(config, merged, sha)
    if (saved) return { base: merged, sha: saved, old: [...(meta?.old ?? []), sha].filter(Boolean).slice(-30) }
    await wait(600 * (attempt + 1))
  }
  throw new Error('Another device is saving at the same time. Trying again shortly.')
}

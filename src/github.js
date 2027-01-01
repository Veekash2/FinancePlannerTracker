// Reads and writes one JSON file in a private GitHub repo, one commit per save.
import { parseBackup } from './model.js'

export const FILE = 'finance-data.json'

const encode = text => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''))
const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)))

async function call({ token }, path, options = {}) {
  let res
  try {
    res = await fetch(`https://api.github.com${path}`, {
      cache: 'no-store', ...options,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error('Could not reach GitHub. Your changes are kept here and will be saved when you are back online.')
  }
  if (res.status === 401) throw new Error('GitHub did not accept the access key. It may have expired.')
  return res
}

export async function readRemote(config) {
  const [repo, file] = await Promise.all([
    call(config, `/repos/${config.repo}`),
    call(config, `/repos/${config.repo}/contents/${FILE}`),
  ])
  if (repo.status === 404) throw new Error(`Could not find ${config.repo}. Check the name, and that the access key covers it.`)
  if (!repo.ok) throw new Error(`GitHub refused to open ${config.repo} (error ${repo.status}).`)
  if (!(await repo.json()).private) throw new Error(`${config.repo} is public, so anyone could read your finances. Nothing was saved. Use a private repo.`)
  if (file.status === 404) return { sha: null, state: null }
  if (!file.ok) throw new Error(`GitHub could not open your saved data (error ${file.status}).`)
  const body = await file.json()
  let state
  try { state = parseBackup(decode(body.content)) } catch { throw new Error(`${FILE} in ${config.repo} could not be read, so it was left alone.`) }
  delete state.savedAt
  return { sha: body.sha, state }
}

// Returns the new version's id, or null if someone else saved first
export async function writeRemote(config, state, sha) {
  const savedAt = new Date().toISOString() // also makes every version unique
  const res = await call(config, `/repos/${config.repo}/contents/${FILE}`, {
    method: 'PUT',
    body: JSON.stringify({ message: `Update finances ${savedAt}`, content: encode(JSON.stringify({ ...state, savedAt }, null, 2)), ...(sha && { sha }) }),
  })
  if (res.status === 409 || res.status === 422) return null
  if (res.status === 403 || res.status === 404) throw new Error('The access key cannot write to this repo. Give it "Contents: Read and write".')
  if (!res.ok) throw new Error(`GitHub could not save your changes (error ${res.status}).`)
  return (await res.json()).content.sha
}

import { useEffect, useRef, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'

const NEW_REPO = 'https://github.com/new?name=finance-data&visibility=private'
const NEW_KEY = 'https://github.com/settings/personal-access-tokens/new?name=Finance+tracker&description=Lets+the+finance+tracker+save+its+data&contents=write'

export default function GithubDialog({ github, onClose }) {
  const { config, status, connect, disconnect, sync } = github
  const dialog = useRef(null)
  const [repo, setRepo] = useState(config?.repo ?? 'Veekash2/finance-data')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { dialog.current.showModal() }, [])

  const submit = async e => {
    e.preventDefault()
    const name = repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, '')
    if (!/^[\w.-]+\/[\w.-]+$/.test(name)) { setError('Write the repo as owner/name, for example Veekash2/finance-data.'); return }
    setBusy(true); setError('')
    try {
      await connect({ repo: name, token: token.trim() })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="github-title" onClose={onClose} onClick={e => { if (e.target === dialog.current) dialog.current.close() }}>
      <div className="dialog-body">
        <button className="icon-btn dialog-close" aria-label="Close" onClick={() => dialog.current.close()}><X size={18} /></button>
        <h2 id="github-title">Save to GitHub</h2>
        {config ? (
          <>
            <p>Every change is saved to <a className="link" href={`https://github.com/${config.repo}`} target="_blank" rel="noreferrer">{config.repo}</a>.</p>
            {status.error && <p className="danger" role="alert">{status.error}</p>}
            <div className="dialog-actions">
              <button className="btn-quiet" onClick={disconnect}>Disconnect this browser</button>
              <button className="btn-new" onClick={sync}>Save now</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <p>You do this once in each browser. After that, every change is saved to your repo.</p>
            <ol>
              <li><a className="link" href={NEW_REPO} target="_blank" rel="noreferrer">Create a private repo <ExternalLink size={13} aria-hidden /></a> called finance-data.</li>
              <li><a className="link" href={NEW_KEY} target="_blank" rel="noreferrer">Create an access key <ExternalLink size={13} aria-hidden /></a>. Choose “Only select repositories”, pick finance-data, and check that Contents is set to “Read and write”.</li>
              <li>Paste the key here.</li>
            </ol>
            <label>Private repo<input value={repo} onChange={e => setRepo(e.target.value)} required autoCapitalize="none" spellCheck={false} /></label>
            <label>Access key<input type="password" value={token} onChange={e => setToken(e.target.value)} required autoComplete="off" /></label>
            <p className="muted small">The key stays in this browser and is only sent to GitHub. Don’t connect on a shared computer.</p>
            {error && <p className="danger" role="alert">{error}</p>}
            <div className="dialog-actions"><button className="btn-new" disabled={busy}>{busy ? 'Checking…' : 'Connect'}</button></div>
          </form>
        )}
      </div>
    </dialog>
  )
}

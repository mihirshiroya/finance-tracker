import { useState, type FormEvent } from 'react'
import { sessionFetch } from './api'

export default function PersonalData({ onExit }: { onExit: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function download() {
    setBusy(true)
    setError('')
    try {
      const response = await sessionFetch(new URL('/api/v1/me/export', location.origin))
      if (!response.ok) throw new Error()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(await response.blob())
      link.download = 'finance-tracker.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      setError('Could not download your personal data. Check your session and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function erase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const response = await sessionFetch(new URL('/api/v1/auth/delete-account', location.origin), {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ password: values.get('password'), confirmation: values.get('confirmation') }),
      })
      if (response.status === 204) onExit()
      else if (response.status === 409) setError('Shared ledgers must be resolved before deletion.')
      else setError('Could not delete the account. Check your session, password and confirmation.')
    } catch {
      setError('Deletion could not be confirmed. Reload to check your session.')
    } finally {
      setBusy(false)
    }
  }

  return <section>
    <h2>Your data</h2>
    <p>Download a JSON copy of your personal ledger and preferences. Keep it private.</p>
    <button disabled={busy} onClick={download}>Download my data</button>
    {!confirming ? <button disabled={busy} onClick={() => setConfirming(true)}>Delete account</button> :
      <form onSubmit={erase}>
        <p>Deletion immediately removes this account and all its records from the active database.
          All sessions end. This cannot be undone. Separate backups and legacy copies are unaffected.</p>
        <label>Current password<input name="password" required type="password" autoComplete="current-password" /></label>
        <label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off" /></label>
        <button type="button" disabled={busy} onClick={() => {setConfirming(false); setError('')}}>Cancel</button>
        <button disabled={busy}>Permanently delete my account</button>
      </form>}
    {error && <p role="alert">{error}</p>}
  </section>
}

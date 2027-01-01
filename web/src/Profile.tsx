import PersonalData from './PersonalData'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  type GetMeApiResponse, type PutMeApiArg, usePutMeMutation,
  useDeleteSessionMutation, useDeleteSessionsMutation, useGetPasskeysQuery,
  useGetSessionsQuery, useLogoutMutation,
} from './generated'
import { addPasskey, removePasskey, supportsPasskeys } from './passkeys'

function Passkeys() {
  const { data, isError, refetch } = useGetPasskeysQuery()
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function manage(id?: string) {
    setBusy(true)
    setFailed(false)
    try {
      if (id) await removePasskey(id)
      else {
        await addPasskey(label.trim())
        setLabel('')
      }
      refetch()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return <section>
    <h2>Passkeys</h2>
    {isError && <p role="alert">Could not load passkeys.</p>}
    {data?.map(key => <div className="item" key={key.id}>
      <span>{key.label}</span>
      <button disabled={busy} onClick={() => manage(key.id)}>Remove</button>
    </div>)}
    {supportsPasskeys ? <form onSubmit={event => {event.preventDefault(); manage()}}>
      <label>Passkey name
        <input required maxLength={32} value={label} onChange={event => setLabel(event.target.value)} />
      </label>
      <button disabled={busy || !label.trim()}>Add passkey</button>
    </form> : <p>Use a browser that supports passkeys over a secure connection to add a passkey.</p>}
    {failed && <p role="alert">The passkey change did not complete. Try again.</p>}
  </section>
}

function Sessions({ onExit }: { onExit: () => void }) {
  const { data, isError, refetch } = useGetSessionsQuery()
  const [logout] = useLogoutMutation()
  const [remove] = useDeleteSessionMutation()
  const [removeAll] = useDeleteSessionsMutation()
  const [failed, setFailed] = useState(false)

  async function end(id?: string) {
    setFailed(false)
    try {
      if (!id) await removeAll().unwrap()
      else if (id === 'current') await logout().unwrap()
      else {
        await remove({id}).unwrap()
        refetch()
        return
      }
      onExit()
    } catch {
      setFailed(true)
    }
  }
  return <section>
    <h2>Device sessions</h2>
    {isError && <p role="alert">Could not load sessions.</p>}
    {data?.map(session => <div className="item" key={session.id}>
      <span>{session.current ? 'This device' : 'Other device'}<br />
        <small>Last active {new Date(session.lastAccess).toLocaleString()}</small>
      </span>
      <button onClick={() => end(session.current ? 'current' : session.id)}>Sign out</button>
    </div>)}
    <button onClick={() => end()}>Sign out all devices</button>
    {failed && <p role="alert">Could not end session. Try again.</p>}
  </section>
}

export default function Profile({ me, refresh, onExit }: {
  me: GetMeApiResponse, refresh: () => void, onExit: () => void
}) {
  const [save] = usePutMeMutation()
  const [saved, setSaved] = useState(false)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<PutMeApiArg['body']>({
    defaultValues: { currency: me.currency, timeZone: me.timeZone, theme: me.theme },
  })
  const submit = handleSubmit(async body => {
    setSaved(false)
    try {
      await save({ body }).unwrap()
      refresh()
      setSaved(true)
    } catch {
      setError('root', {message: 'Could not update preferences. Please try again.'})
    }
  })
  return <div className="profile">
    <section>
      <h2>Profile</h2>
      <p>{me.email}</p>
      <form onSubmit={submit} onChange={() => setSaved(false)}>
        <label>Currency
          <select {...register('currency')}>
            {Intl.supportedValuesOf('currency').map(code => <option key={code}>{code}</option>)}
          </select>
        </label>
        <small>Changing your preferred currency does not convert existing balances.</small>
        <label>Time zone
          <select {...register('timeZone')}>
            {['UTC', ...Intl.supportedValuesOf('timeZone')].map(zone => <option key={zone}>{zone}</option>)}
          </select>
        </label>
        <label>Appearance
          <select {...register('theme')}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        {errors.root && <p role="alert">{errors.root.message}</p>}
        {saved && <p role="status">Preferences saved.</p>}
        <button className="solid" disabled={isSubmitting}>Save changes</button>
      </form>
    </section>
    <Passkeys />
    <Sessions onExit={onExit} />
    <PersonalData onExit={onExit} />
  </div>
}

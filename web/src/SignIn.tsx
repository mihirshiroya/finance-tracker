import { useState } from 'react'
import { KeyRound, Layers } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  useForgotMutation, useLoginMutation, useRegisterMutation,
  useResetMutation, useVerifyMutation,
} from './generated'
import { signInWithPasskey, supportsPasskeys } from './passkeys'

const titles = {
  login: 'Sign in', register: 'Create account', verify: 'Verify your email',
  forgot: 'Forgot password', reset: 'Reset password',
}
type Step = keyof typeof titles

const newPassword = z.string().min(12, 'Use at least 12 characters.')
  .refine(value => new TextEncoder().encode(value).length <= 72, 'Use at most 72 bytes.')

export default function SignIn({ onSuccess }: { onSuccess: () => void }) {
  const [step, setStep] = useState<Step>('login')
  const [message, setMessage] = useState('')
  const [usingKey, setUsingKey] = useState(false)
  const [login] = useLoginMutation()
  const [create] = useRegisterMutation()
  const [forgot] = useForgotMutation()
  const [verify] = useVerifyMutation()
  const [resetPassword] = useResetMutation()

  const withToken = step === 'verify' || step === 'reset'
  const creating = step === 'register' || step === 'reset'
  const schema = z.object({
    email: withToken ? z.string() : z.string().trim().email('Enter a valid email address.'),
    password: creating ? newPassword : step === 'login' ? z.string().min(1) : z.string(),
    token: withToken ? z.string().trim().min(1) : z.string(),
  })
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset, getValues, setError } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', token: '' },
  })
  const busy = isSubmitting || usingKey
  function go(next: Step, notice = '') {
    reset({ email: getValues('email'), password: '', token: '' })
    setMessage(notice)
    setStep(next)
  }

  const submit = handleSubmit(async ({ email, password, token }) => {
    setMessage('')
    try {
      switch (step) {
        case 'login':
          await login({ body: { email, password } }).unwrap()
          onSuccess()
          break
        case 'register':
          await create({ body: { email, password } }).unwrap()
          go('verify', 'Check your inbox for a verification code. If you already have an account, sign in.')
          break
        case 'forgot':
          await forgot({ body: { email } }).unwrap()
          go('reset', 'If the account exists, a reset code is on its way.')
          break
        case 'verify':
          await verify({ body: { token } }).unwrap()
          go('login', 'Email verified. Sign in to continue.')
          break
        case 'reset':
          await resetPassword({ body: { token, password } }).unwrap()
          go('login', 'Password changed. Sign in with your new password.')
      }
    } catch (error) {
      const status = (error as {status: number}).status
      setError('root', { message: status === 429 ? 'Too many attempts. Please try again later.'
        : status === 401 ? 'Check your email, password and email verification.'
        : withToken ? 'Check your code or request a new one.'
        : 'Could not complete this request. Please try again.' })
    }
  })

  async function signInByKey() {
    setUsingKey(true)
    try {
      await signInWithPasskey()
      onSuccess()
    } catch {
      setError('root', {message: 'Passkey sign-in did not complete. Try again or use a password.'})
    } finally {
      setUsingKey(false)
    }
  }

  return (
    <main className="auth">
      <section>
        <div className="brand"><Layers />Finance Tracker</div>
        <h1>{titles[step]}</h1>
        {message && <p role="status">{message}</p>}
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {withToken ? <label>Verification code
              <input {...register('token')} autoComplete="one-time-code" required />
            </label> : <label>Email
              <input {...register('email')} type="email" autoComplete="username" required />
            </label>}
            {errors.email && <p role="alert">{errors.email.message}</p>}
            {errors.token && <p role="alert">{errors.token.message}</p>}
            {(creating || step === 'login') && <label>Password
              <input {...register('password')} type="password" autoComplete={creating ? 'new-password' : 'current-password'} required />
            </label>}
            {creating && <small>Use at least 12 characters, up to 72 bytes.</small>}
            {errors.password && <p role="alert">{errors.password.message}</p>}
            {errors.root && <p role="alert">{errors.root.message}</p>}
            <button className="solid">{step === 'forgot' ? 'Send reset code' : step === 'verify' ? 'Verify email' : titles[step]}</button>
            {step === 'login' && supportsPasskeys &&
              <button type="button" onClick={signInByKey}><KeyRound />Sign in with a passkey</button>}
          </fieldset>
        </form>
        <fieldset disabled={busy} className="links">
          {step === 'login' ? <>
            <button onClick={() => go('register')}>Create account</button>
            <button onClick={() => go('forgot')}>Forgot password?</button>
            <button onClick={() => go('verify')}>Enter verification code</button>
          </> : <button onClick={() => go('login')}>Back to sign in</button>}
          {step === 'forgot' && <button onClick={() => go('reset')}>Enter reset code</button>}
        </fieldset>
      </section>
    </main>
  )
}

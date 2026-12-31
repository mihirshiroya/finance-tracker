import { sessionFetch } from './api'

export const supportsPasskeys = Boolean(
  typeof window.PublicKeyCredential?.parseCreationOptionsFromJSON === "function" &&
  typeof window.PublicKeyCredential?.parseRequestOptionsFromJSON === "function",
)

async function post(path: string, body?: unknown) {
  const response = await sessionFetch(new URL(path, location.origin), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error('Passkey request failed.')
  return response.json()
}

export async function addPasskey(label: string) {
  const options = await post('/webauthn/register/options')
  const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(options)
  const credential = await navigator.credentials.create({ publicKey })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey cancelled.')
  const result = await post('/webauthn/register', { publicKey: { label, credential: credential.toJSON() } })
  if (!result.success) throw new Error('Could not save passkey.')
}

export async function signInWithPasskey() {
  const options = await post('/webauthn/authenticate/options')
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(options)
  const credential = await navigator.credentials.get({ publicKey })
  if (!(credential instanceof PublicKeyCredential)) throw new Error('Passkey cancelled.')
  await post('/login/webauthn', credential.toJSON())
}

export async function removePasskey(id: string) {
  const response = await sessionFetch(new URL('/webauthn/register/' + encodeURIComponent(id), location.origin), {
    method: 'DELETE',
  })
  if (!response.ok) throw new Error('Could not remove passkey.')
}

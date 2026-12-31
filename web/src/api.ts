import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { GetCsrfApiResponse } from './generated'

export async function sessionFetch(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init)
  if (new URL(request.url).origin !== window.location.origin) {
    throw new Error('Session requests must be same-origin.')
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    const csrf = await fetch('/api/v1/auth/csrf', { cache: 'no-store' })
    if (!csrf.ok) throw new Error('Could not start a secure session.')
    const { token }: GetCsrfApiResponse = await csrf.json()
    request.headers.set('X-CSRF-TOKEN', token)
  }
  return fetch(request)
}

export const api = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: window.location.origin, fetchFn: sessionFetch }),
  endpoints: () => ({}),
})

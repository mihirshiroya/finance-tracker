import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import App from './App'
import { createStore } from './store'

const request = vi.fn<typeof fetch>()
const userProfile = { email: 'test@example.com', timeZone: 'UTC', theme: 'light', currency: 'USD' }
beforeEach(() => {
  vi.stubGlobal('fetch', request.mockReset().mockImplementation(async input => {
    if (input === '/api/v1/auth/csrf') return Response.json({token: 'csrf'})
    const path = new URL((input as Request).url).pathname
    if (path.endsWith('/me')) return Response.json(userProfile)
    if (path.endsWith('/migration/status')) return Response.json({pending: false})
    if (path.endsWith('/status')) return Response.json({status:'ok'})
    return Response.json([])
  }))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

function renderApp() {
  render(<Provider store={createStore()}><MemoryRouter><App /></MemoryRouter></Provider>)
  return userEvent.setup()
}

test('hides private routes until sign-in and attaches the session CSRF token', async () => {
  request.mockResolvedValueOnce(Response.json({}, {status: 401}))
  const user = renderApp()
  await user.type(await screen.findByLabelText('Email'), 'test@example.com')
  expect(screen.queryByText('Overview')).toBeNull()
  await user.type(screen.getByLabelText('Password'), 'long-password')
  await user.click(screen.getByRole('button', {name: 'Sign in'}))
  await screen.findByText('Connected')
  const login = request.mock.calls.find(([r]) => (r as Request).url?.endsWith('/login'))![0] as Request
  expect(login.headers.get('X-CSRF-TOKEN')).toBe('csrf')
})

test('queries the service and supports manual retry', async () => {
  request.mockResolvedValueOnce(Response.json(userProfile)).mockResolvedValueOnce(Response.json({pending:false})).mockResolvedValueOnce(Response.json({}, {status: 503}))
  const user = renderApp()
  await screen.findByText('Offline')
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    method: 'GET', url: window.location.origin + '/api/v1/status',
  }))
  await user.click(screen.getByRole('button', {name: 'Retry'}))
  await screen.findByText('Connected')
})

test('navigates to accounts and back', async () => {
  const user = renderApp()
  await user.click(await screen.findByRole('link', {name: 'View accounts'}))
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Accounts')
  await user.click(screen.getByRole('link', {name: 'Overview'}))
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Overview')
})

test('loads the server theme and saves changed settings', async () => {
  const user = renderApp()
  await user.click(await screen.findByRole('link', {name: 'Settings'}))
  const choice = screen.getByLabelText('Appearance')
  expect(choice).toHaveValue('light')
  await user.selectOptions(choice, 'dark')
  await user.click(screen.getByRole('button', {name: 'Save changes'}))
  await screen.findByText('Preferences saved.')
  expect(request).toHaveBeenCalledWith(expect.objectContaining({method: 'PUT'}))
})

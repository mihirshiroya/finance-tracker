import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import App from './App'
import { createStore } from './store'

const request = vi.fn<typeof fetch>()
beforeEach(() => {
  vi.stubGlobal('fetch', request.mockReset().mockImplementation(async () => Response.json({status: 'ok'})))
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

function renderApp() {
  render(<Provider store={createStore()}><MemoryRouter><App /></MemoryRouter></Provider>)
  return userEvent.setup()
}

test('queries the service and supports manual retry', async () => {
  request.mockResolvedValueOnce(Response.json({}, {status: 503}))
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
  await user.click(screen.getByRole('link', {name: 'View accounts'}))
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Accounts')
  await user.click(screen.getByRole('link', {name: 'Overview'}))
  expect(screen.getByRole('heading', {level: 1})).toHaveTextContent('Overview')
})

test('shares the saved theme between the header and settings', async () => {
  localStorage.setItem('theme', 'dark')
  const user = renderApp()
  await user.click(screen.getByRole('button', {name: 'Switch to light mode'}))
  expect(document.documentElement.dataset.theme).toEqual('light')
  await user.click(screen.getByRole('link', {name: 'Settings'}))
  const choice = screen.getByLabelText('Appearance')
  expect(choice).toHaveValue('light')
  await user.selectOptions(choice, 'dark')
  expect(localStorage.getItem('theme')).toEqual('dark')
})

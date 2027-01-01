import './dialogTest'
import { expect, test, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { createStore } from './store'
import Bills from './Bills'

test('previews the three dates and submits the exact signed decimal with a retry key', async () => {
  let saved: Request | undefined
  vi.stubGlobal('fetch', async (input: Request | string) => {
    if (typeof input === 'string') return Response.json({token:'csrf'})
    const path = new URL(input.url).pathname
    if (path.endsWith('/accounts')) return Response.json([{id:'a', alias:'Cash', currency:'USD'}])
    if (path.endsWith('/categories')) return Response.json([{id:'c', name:'Housing'}])
    if (path.endsWith('/preview')) return Response.json(['2028-01-31', '2028-02-29', '2028-03-31'])
    if (path.endsWith('/schedules') && input.method === 'POST') saved = input
    return Response.json([])
  })
  const user = userEvent.setup()
  render(<Provider store={createStore()}><MemoryRouter><Bills timeZone="UTC" /></MemoryRouter></Provider>)
  await user.click(await screen.findByRole('button', {name:'Add schedule'}))
  await user.type(screen.getByLabelText('Name'), 'Rent')
  await user.type(screen.getByLabelText('Amount'), '19.90')
  fireEvent.change(screen.getByLabelText('Start date'), {target:{value:'2028-01-31'}})
  await screen.findByText(/2028-01-31, 2028-02-29, 2028-03-31/)
  await user.click(screen.getByRole('button', {name:'Save schedule'}))
  await waitFor(() => expect(saved).toBeDefined())
  expect(saved!.headers.get('Idempotency-Key')).toBeTruthy()
  expect(await saved!.json()).toEqual({
    name:'Rent', accountId:'a', categoryId:'c', frequency:'MONTHLY',
    amount:'-19.90', anchor:'2028-01-31', tentative:false,
  })
})

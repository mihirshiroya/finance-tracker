import { expect, test, vi } from 'vitest'
import { confirmBalance, createKeyFactory, matches } from './ledger'

test('reuses keys for retries and changes keys for different payloads', () => {
  const key = createKeyFactory()
  const first = key({ amount: '19.90' })
  expect(key({ amount: '19.90' })).toEqual(first)
  expect(key({ amount: '29.90' })).not.toEqual(first)
})

test.each([true, false])('retries a low balance only when confirmed (%s)', async decision => {
  vi.stubGlobal('confirm', () => decision)
  const post = vi.fn().mockRejectedValueOnce({ data: { code: 'LOW_BALANCE' } }).mockResolvedValue({})
  expect(await confirmBalance(post)).toEqual(decision)
  expect(post.mock.calls).toEqual(decision ? [[false], [true]] : [[false]])
})

test('filters the ledger by account, category, direction and tags', () => {
  const entry = { id: '1', version: 0, merchant: 'Metro', postedOn: '2026-05-10', amount: '-12.50',
    accountId: 'bank', categoryId: 'travel', tags: ['Trip'], notes: 'commute' }
  expect(matches(entry, 'trip', 'bank', 'travel', 'expense')).toBe(true)
  expect(matches(entry, 'metro', 'bank', '', 'income')).toBe(false)
  expect(matches(entry, 'commute', 'cash', '', '')).toBe(false)
})

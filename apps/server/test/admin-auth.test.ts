import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { AdminAuth } from '../src/admin/admin-auth.ts'
import { tempDir } from './helpers.ts'

test('PIN: dibuat sekali, tersimpan sebagai hash, terkunci setelah 5 kali salah', (t) => {
  const dir = tempDir(t)
  let now = 0
  const auth = new AdminAuth(dir, () => now)
  assert.throws(() => auth.setup('12'), { code: 'INVALID' })
  assert.ok(auth.isValid(auth.setup('4821')))
  assert.throws(() => auth.setup('9999'), { code: 'INVALID' })
  assert.ok(!fs.readFileSync(path.join(dir, 'admin.json'), 'utf8').includes('4821'))

  const reopened = new AdminAuth(dir, () => now)
  for (let i = 0; i < 5; i++) assert.throws(() => reopened.login('0000'), { code: 'PIN_WRONG' })
  assert.throws(() => reopened.login('4821'), { code: 'PIN_LOCKED' })
  now += 31_000
  const token = reopened.login('4821')
  assert.ok(reopened.isValid(token))
  now += 16 * 60_000
  assert.ok(!reopened.isValid(token), 'token kedaluwarsa')
})

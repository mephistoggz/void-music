import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtemp, rm, cp } from 'node:fs/promises'
import { createTranslator } from '../src/local-translation.cjs'
import assert from 'node:assert/strict'
const dir = await mkdtemp(join(tmpdir(), 'void-translation-check-'))
const root = join(dir, 'Void Music # Türkçe')
await cp('dist/translate', root, { recursive: true })
const engine = await createTranslator(root, join(tmpdir(), 'void-languages'))
try {
  const lines = await engine.translate(['The weather is beautiful today.'], 'en', 'tr')
  assert.match(lines[0], /hava/i)
  console.log('PASS translation from application path containing spaces, # and Turkish letters')
} finally {
  engine.dispose()
  await rm(dir, { recursive: true, force: true })
}

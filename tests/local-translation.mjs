import { createTranslator } from '../src/local-translation.cjs'
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
const engine = await createTranslator(
  resolve('dist/translate'),
  process.env.MODELS || resolve(tmpdir(), 'void-languages'),
)
try {
  for (const [from, to, text] of [
    ['en', 'tr', 'The weather is beautiful today.'],
    ['tr', 'en', 'Bugün hava çok güzel.'],
    ['de', 'tr', 'Das Wetter ist heute schön.'],
  ]) {
    const result = await engine.translate([text, '', text], from, to)
    console.log(from, to, result)
    assert.equal(result.length, 3)
    assert.equal(result[0], result[2])
    assert.notEqual(result[0], text)
  }
  const rows = await engine.translate(
    ['I hope', "you'll come back to me", '', 'I cannot sleep', 'without you', 'We ran out of time.'],
    'en',
    'tr',
  )
  assert.equal(rows.length, 6)
  assert.equal(rows[2], '')
  assert.match(rows[0], /umarım/i)
  assert.match(rows.slice(3, 5).join(' '), /sensiz/i)
  assert.match(rows[5], /zamanımız/i)
  console.log('PASS phrase context, pronouns, time alignment', rows)
} finally {
  engine.dispose()
}

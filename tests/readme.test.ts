import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const README = readFileSync(
  resolve(import.meta.dirname, '../README.md'),
  'utf8'
)
const VERSION = /\d+\.\d+|[<>]=? ?\d+/gu

describe('the README', () => {
  it('should leave each version to package.json', () => {
    expect(README.match(VERSION)).toBeNull()
  })
})

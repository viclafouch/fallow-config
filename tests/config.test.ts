import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import registry from 'fallow/rule-registry.json' with { type: 'json' }
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')

const MANIFEST = {
  name: 'project',
  private: true,
  scripts: { start: 'node src/index.ts', fallow: 'fallow' },
  devDependencies: { '@viclafouch/fallow-config': '^1.0.0', fallow: '^4.0.0' }
}

const CART_TOTAL = `export const sumCart = (prices: readonly number[]) => {
  let total = 0
  for (const price of prices) {
    if (price > 100) {
      total += price * 0.9
    } else if (price > 50) {
      total += price * 0.95
    } else {
      total += price
    }
  }
  const shipping = total > 200 ? 0 : 15
  const taxes = Math.round(total * 0.2)
  return total + shipping + taxes
}
`

const SUM_BOTH = `import { sumCart } from './cart.ts'
import { sumOrder } from './order.ts'

process.stdout.write(String(sumCart([1]) + sumOrder([1])))
`

let projectDir: string

type RunParams = {
  files: Record<string, string>
  command?: readonly string[]
  manifest?: Record<string, unknown>
}

async function run({ files, command = [], manifest = {} }: RunParams) {
  const allFiles = {
    '.fallowrc.jsonc': JSON.stringify({ extends: '../../config.jsonc' }),
    'package.json': JSON.stringify({ ...MANIFEST, ...manifest }),
    ...files
  }
  await Promise.all(
    Object.entries(allFiles).map(async ([name, code]) => {
      const path = join(projectDir, name)
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, code)
    })
  )

  return spawnSync('fallow', [...command, '--no-cache', '--format', 'json'], {
    cwd: projectDir,
    encoding: 'utf8'
  })
}

describe('config', () => {
  beforeEach(async () => {
    projectDir = await mkdtemp(join(ROOT, 'tests', '.project-'))
  })

  afterEach(async () => {
    await rm(projectDir, { recursive: true })
  })

  it('passes a clean project', async () => {
    const { status } = await run({
      files: { 'src/index.ts': "process.stdout.write('Victor')\n" }
    })

    expect(status).toBe(0)
  })

  it.each<RunParams & { rule: string }>([
    {
      rule: 'unused-export',
      files: { 'src/index.ts': "export const name = 'Victor'\n" }
    },
    {
      rule: 'code-duplication',
      files: {
        'src/index.ts': SUM_BOTH,
        'src/cart.ts': CART_TOTAL,
        'src/order.ts': CART_TOTAL.replaceAll('sumCart', 'sumOrder')
          .replaceAll('total', 'amount')
          .replaceAll('price', 'cost')
      }
    },
    {
      rule: 'policy-violation',
      manifest: { devDependencies: { knip: '^6.0.0' } },
      files: { 'src/index.ts': "process.stdout.write('Victor')\n" }
    },
    {
      rule: 'ssrf',
      command: ['security'],
      files: {
        'src/index.ts':
          "const read = async (url: string) => {\n  return fetch(url)\n}\n\nawait read('https://fallow.tools')\n"
      }
    }
  ])('rejects $rule', async ({ rule, ...params }) => {
    const { status, stdout } = await run(params)

    expect(stdout).toContain(`"rule":"${rule}"`)
    expect(status).toBe(1)
  })
})

describe('the rules', () => {
  it('takes a decision on every rule of Fallow', async () => {
    const config = await readFile(join(ROOT, 'config.jsonc'), 'utf8')
    const [, rules = ''] = config.split(/^ {2}"(?:rules|framework)": [[{]$/mu)
    const declared = Array.from(
      rules.matchAll(/^ {4}"([\w-]+)":/gmu),
      ([, rule]) => {
        return rule
      }
    )
    const configurable = registry.rules
      .filter((rule) => {
        return rule.configurable
      })
      .map((rule) => {
        return rule.id
      })

    expect(new Set(declared)).toStrictEqual(new Set(configurable))
  })
})

import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

const ROOT = resolve(import.meta.dirname, '..')

const MANIFEST = {
  name: 'project',
  private: true,
  scripts: { start: 'node src/index.ts', fallow: 'fallow' },
  devDependencies: { '@viclafouch/fallow-config': '^1.0.0', fallow: '^4.0.1' }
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

const WITH_VITEST = {
  devDependencies: { ...MANIFEST.devDependencies, vitest: '^5.1.2' }
}

const TYPE_THAT_ONLY_A_TEST_IMPORTS = {
  'src/index.ts':
    "import { greet } from './greet.ts'\n\ngreet({ name: 'Victor' })\n",
  'src/greet.ts':
    'export type Person = { name: string }\n\nexport const greet = ({ name }: Person) => {\n  process.stdout.write(name)\n}\n',
  'src/greet.test.ts':
    "import { expect, it } from 'vitest'\nimport type { Person } from './greet.ts'\n\nit('names a person', () => {\n  const person: Person = { name: 'Victor' }\n\n  expect(person.name).toBe('Victor')\n})\n"
}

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

  it.each<RunParams & { title: string }>([
    {
      title: 'an export with no caller',
      files: { 'src/index.ts': "export const name = 'Victor'\n" }
    },
    {
      title: 'a type that only the tests import',
      manifest: WITH_VITEST,
      files: TYPE_THAT_ONLY_A_TEST_IMPORTS
    }
  ])('passes $title in a published package', async ({ files, ...params }) => {
    const { status } = await run({
      ...params,
      files: {
        '.fallowrc.jsonc': JSON.stringify({
          extends: '../../published.jsonc'
        }),
        ...files
      }
    })

    expect(status).toBe(0)
  })

  it('rejects a complexity exception that no function needs', async () => {
    const { status } = await run({
      command: ['health'],
      files: {
        '.fallowrc.jsonc': JSON.stringify({
          extends: '../../config.jsonc',
          health: {
            thresholdOverrides: [
              {
                files: ['src/index.ts'],
                maxCognitive: 40,
                reason: 'It reads every format'
              }
            ]
          }
        }),
        'src/index.ts':
          "const greet = () => {\n  process.stdout.write('Victor')\n}\n\ngreet()\n"
      }
    })

    expect(status).toBe(1)
  })

  it.each<RunParams & { rule: string }>([
    {
      rule: 'unused-export',
      files: { 'src/index.ts': "export const name = 'Victor'\n" }
    },
    {
      rule: 'test-only-export',
      manifest: WITH_VITEST,
      files: TYPE_THAT_ONLY_A_TEST_IMPORTS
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

const HELD_BY_OXLINT_OR_TYPESCRIPT = {
  'circular-dependency': 'off',
  're-export-cycle': 'off',
  'namespace-escape': 'off',
  'dynamic-module-load': 'off',
  'deprecated-export-in-use': 'off',
  'dom-document-write': 'off',
  'unused-component-prop': 'off',
  'high-cyclomatic-complexity': 'off',
  'long-file': 'off',
  'unused-enum-member': 'off',
  'unused-namespace-member': 'off'
}

const FRAMEWORKS_NO_PROJECT_USES = {
  'unused-store-member': 'warn',
  'unprovided-inject': 'warn',
  'unrendered-component': 'warn',
  'unused-component-emit': 'warn',
  'unused-component-input': 'warn',
  'unused-component-output': 'warn',
  'unused-svelte-event': 'warn',
  'unused-load-data-key': 'warn',
  'unused-effect-layer': 'warn',
  'unused-tagged-error': 'warn',
  'unproduced-catch-tag': 'warn'
}

const RULES_THAT_DO_NOT_FAIL = {
  ...HELD_BY_OXLINT_OR_TYPESCRIPT,
  ...FRAMEWORKS_NO_PROJECT_USES,
  'private-type-leak': 'off',
  'high-crap-score': 'off',
  'untested-file': 'off',
  'untested-export': 'off',
  'feature-flag': 'off',
  'css-token-drift': 'warn',
  'css-selector-complexity': 'warn',
  'css-dead-surface': 'warn',
  'added-dependency': 'warn',
  'weakened-test': 'warn'
}

describe('the rules', () => {
  it('fails on every rule of Fallow, but for the ones decided here', () => {
    const { stdout } = spawnSync('fallow', ['config', 'show', '--quiet'], {
      cwd: ROOT,
      encoding: 'utf8'
    })
    const { rules } = z
      .object({ rules: z.record(z.string(), z.string()) })
      .parse(JSON.parse(stdout))
    const exceptions = Object.entries(rules).filter(([, severity]) => {
      return severity !== 'error'
    })

    expect(Object.fromEntries(exceptions)).toStrictEqual(RULES_THAT_DO_NOT_FAIL)
  })
})

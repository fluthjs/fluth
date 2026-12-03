import { spawnSync } from 'node:child_process'
import console from 'node:console'
import process from 'node:process'

const cases = [
  {
    id: 'H1',
    desc: 'paused stream next(Promise.reject(e)) surfaces unhandledRejection to host',
    expected: ['H1_ERR'],
    code: `
      import { $ } from 'fluth'
      const reasons = []
      process.on('unhandledRejection', (r) => reasons.push(r instanceof Error ? r.message : String(r)))
      const s$ = $()
      s$.pause()
      s$.next(Promise.reject(new Error('H1_ERR')))
      setTimeout(() => {
        console.log(JSON.stringify(reasons))
        process.exit(0)
      }, 30)
    `,
  },
  {
    id: 'H2',
    desc: 'completed stream next(Promise.reject(e)) surfaces unhandledRejection to host',
    expected: ['H2_ERR'],
    code: `
      import { $ } from 'fluth'
      const reasons = []
      process.on('unhandledRejection', (r) => reasons.push(r instanceof Error ? r.message : String(r)))
      const s$ = $()
      s$.complete()
      s$.next(Promise.reject(new Error('H2_ERR')))
      setTimeout(() => {
        console.log(JSON.stringify(reasons))
        process.exit(0)
      }, 30)
    `,
  },
  {
    id: 'H3',
    desc: 'paused next(p) -> restart -> next(p) still surfaces unhandledRejection to host',
    expected: ['H3_ERR'],
    code: `
      import { $ } from 'fluth'
      const reasons = []
      process.on('unhandledRejection', (r) => reasons.push(r instanceof Error ? r.message : String(r)))
      const s$ = $()
      const p = Promise.reject(new Error('H3_ERR'))
      s$.pause()
      s$.next(p)
      s$.restart()
      s$.next(p)
      setTimeout(() => {
        console.log(JSON.stringify(reasons))
        process.exit(0)
      }, 30)
    `,
  },
  {
    id: 'H4',
    desc: 'paused stream next(caller-handled rejected promise) does not surface unhandledRejection',
    expected: [],
    code: `
      import { $ } from 'fluth'
      const reasons = []
      process.on('unhandledRejection', (r) => reasons.push(r instanceof Error ? r.message : String(r)))
      const s$ = $()
      const p = Promise.reject(new Error('H4_ERR'))
      p.catch(() => undefined)
      s$.pause()
      s$.next(p)
      setTimeout(() => {
        console.log(JSON.stringify(reasons))
        process.exit(0)
      }, 30)
    `,
  },
  {
    id: 'H5',
    desc: 'control group: O1 / R1 / P2 owned rejections do not surface unhandledRejection',
    expected: [],
    code: `
      import { $, merge } from 'fluth'
      const reasons = []
      process.on('unhandledRejection', (r) => reasons.push(r instanceof Error ? r.message : String(r)))

      // O1
      const a$ = $()
      const m$ = merge(a$)
      m$.pause()
      a$.next(Promise.reject(new Error('H5_O1')))

      // R1
      const r$ = $()
      r$.then((v) => {
        if (v === 1) {
          r$.next(2)
          return Promise.reject(new Error('H5_R1'))
        }
        return v
      })
      r$.next(1)

      // P2
      const p$ = $()
      p$.then(() => Promise.reject(new Error('H5_P2'))).use({ execute: () => 'ok' })
      p$.next(1)

      setTimeout(() => {
        console.log(JSON.stringify(reasons))
        process.exit(0)
      }, 30)
    `,
  },
]

let failed = 0
for (const c of cases) {
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', c.code], {
    encoding: 'utf8',
    timeout: 5000,
  })
  const stdout = (res.stdout || '').trim()
  const stderr = (res.stderr || '').trim()
  let actual = null
  try {
    actual = JSON.parse(stdout)
  } catch {
    // non-JSON output
  }
  const ok = res.status === 0 && JSON.stringify(actual) === JSON.stringify(c.expected)
  if (!ok) {
    failed += 1
    console.error(
      `FAIL ${c.id} (${c.desc}): status=${res.status} expected=${JSON.stringify(c.expected)} actual=${stdout} stderr=${stderr}`,
    )
  } else {
    console.log(`PASS ${c.id}: ${c.desc}`)
  }
}

if (failed > 0) {
  process.exit(1)
}

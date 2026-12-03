import vm from 'node:vm'
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  $,
  combine,
  merge,
  concat,
  finish,
  fork,
  partition,
  promiseAll,
  promiseRace,
  PromiseStatus,
} from '../../index'

const flushRealTimers = () => new Promise((resolve) => setTimeout(resolve, 25))

describe('unhandledRejection ownership and regression tests', () => {
  let unhandledReasons: unknown[] = []
  const onUnhandledRejection = (reason: unknown) => {
    unhandledReasons.push(reason)
  }

  beforeEach(() => {
    vi.useRealTimers()
    unhandledReasons = []
    process.on('unhandledRejection', onUnhandledRejection)
  })

  afterEach(() => {
    process.off('unhandledRejection', onUnhandledRejection)
  })

  test('O1: 8 combinator operators should not leak unhandledRejection when downstream is paused', async () => {
    // merge
    const m1$ = $<number>()
    const mOut$ = merge(m1$)
    mOut$.pause()
    m1$.next(Promise.reject(new Error('merge paused')))

    // combine
    const cb1$ = $<number>()
    const cb2$ = $<number>()
    const cbOut$ = combine(cb1$, cb2$)
    cbOut$.pause()
    cb1$.next(1)
    cb2$.next(Promise.reject(new Error('combine paused')))

    // concat
    const cc1$ = $<number>()
    const cc2$ = $<number>()
    const ccOut$ = concat(cc1$, cc2$)
    ccOut$.pause()
    cc1$.next(Promise.reject(new Error('concat paused')))

    // finish
    const f1$ = $<number>()
    const fOut$ = finish(f1$)
    fOut$.pause()
    f1$.next(Promise.reject(new Error('finish paused')), true)

    // fork
    const fk1$ = $<number>()
    const fkOut$ = fork(fk1$)
    fkOut$.pause()
    fk1$.next(Promise.reject(new Error('fork paused')))

    // partition (selected & unselected branches)
    const pt1$ = $<number>()
    const [ptSelectedPaused$] = partition(pt1$, () => true)
    ptSelectedPaused$.pause()
    pt1$.next(Promise.reject(new Error('partition selected paused')))

    const pt2$ = $<number>()
    const [, ptUnselectedPaused$] = partition(pt2$, () => false)
    ptUnselectedPaused$.pause()
    pt2$.next(Promise.reject(new Error('partition unselected paused')))

    // promiseAll
    const pa1$ = $<number>()
    const pa2$ = $<number>()
    const paOut$ = promiseAll(pa1$, pa2$)
    paOut$.pause()
    pa1$.next(1)
    pa2$.next(Promise.reject(new Error('promiseAll paused')))

    // promiseRace
    const pr1$ = $<number>()
    const pr2$ = $<number>()
    const prOut$ = promiseRace(pr1$, pr2$)
    prOut$.pause()
    pr1$.next(Promise.reject(new Error('promiseRace paused')))

    await flushRealTimers()
    expect(unhandledReasons).toEqual([])
  })

  test('O2: 8 combinator operators should not leak unhandledRejection when downstream is completed', async () => {
    // merge
    const m1$ = $<number>()
    const mOut$ = merge(m1$)
    mOut$.complete()
    m1$.next(Promise.reject(new Error('merge completed')))

    // combine
    const cb1$ = $<number>()
    const cb2$ = $<number>()
    const cbOut$ = combine(cb1$, cb2$)
    cbOut$.complete()
    cb1$.next(1)
    cb2$.next(Promise.reject(new Error('combine completed')))

    // concat
    const cc1$ = $<number>()
    const cc2$ = $<number>()
    const ccOut$ = concat(cc1$, cc2$)
    ccOut$.complete()
    cc1$.next(Promise.reject(new Error('concat completed')))

    // finish
    const f1$ = $<number>()
    const fOut$ = finish(f1$)
    fOut$.complete()
    f1$.next(Promise.reject(new Error('finish completed')), true)

    // fork
    const fk1$ = $<number>()
    const fkOut$ = fork(fk1$)
    fkOut$.complete()
    fk1$.next(Promise.reject(new Error('fork completed')))

    // partition (selected & unselected branches)
    const pt1$ = $<number>()
    const [ptSelectedCompleted$] = partition(pt1$, () => true)
    ptSelectedCompleted$.complete()
    pt1$.next(Promise.reject(new Error('partition selected completed')))

    const pt2$ = $<number>()
    const [, ptUnselectedCompleted$] = partition(pt2$, () => false)
    ptUnselectedCompleted$.complete()
    pt2$.next(Promise.reject(new Error('partition unselected completed')))

    // promiseAll
    const pa1$ = $<number>()
    const pa2$ = $<number>()
    const paOut$ = promiseAll(pa1$, pa2$)
    paOut$.complete()
    pa1$.next(1)
    pa2$.next(Promise.reject(new Error('promiseAll completed')))

    // promiseRace
    const pr1$ = $<number>()
    const pr2$ = $<number>()
    const prOut$ = promiseRace(pr1$, pr2$)
    prOut$.complete()
    pr1$.next(Promise.reject(new Error('promiseRace completed')))

    await flushRealTimers()
    expect(unhandledReasons).toEqual([])
  })

  test('O3: 8 combinator operators should deliver rejections normally to downstream catch', async () => {
    const errMerge = new Error('err-merge')
    const mergeCaught: unknown[] = []
    const m1$ = $<number>()
    merge(m1$).catch((e) => mergeCaught.push(e))
    m1$.next(Promise.reject(errMerge))

    const errCombine = new Error('err-combine')
    const combineCaught: unknown[] = []
    const cb1$ = $<number>()
    const cb2$ = $<number>()
    combine(cb1$, cb2$).catch((e) => combineCaught.push(e))
    cb1$.next(1)
    cb2$.next(Promise.reject(errCombine))

    const errConcat = new Error('err-concat')
    const concatCaught: unknown[] = []
    const cc1$ = $<number>()
    const cc2$ = $<number>()
    concat(cc1$, cc2$).catch((e) => concatCaught.push(e))
    cc1$.next(Promise.reject(errConcat))

    const errFinish = new Error('err-finish')
    const finishCaught: unknown[] = []
    const f1$ = $<number>()
    finish(f1$).catch((e) => finishCaught.push(e))
    f1$.next(Promise.reject(errFinish), true)

    const errFork = new Error('err-fork')
    const forkCaught: unknown[] = []
    const fk1$ = $<number>()
    fork(fk1$).catch((e) => forkCaught.push(e))
    fk1$.next(Promise.reject(errFork))

    const errPartSel = new Error('err-part-sel')
    const partSelCaught: unknown[] = []
    const pt1$ = $<number>()
    const [sel$] = partition(pt1$, () => true)
    sel$.catch((e) => partSelCaught.push(e))
    pt1$.next(Promise.reject(errPartSel))

    const errPartUnsel = new Error('err-part-unsel')
    const partUnselCaught: unknown[] = []
    const pt2$ = $<number>()
    const [, unsel$] = partition(pt2$, () => false)
    unsel$.catch((e) => partUnselCaught.push(e))
    pt2$.next(Promise.reject(errPartUnsel))

    const errAll = new Error('err-all')
    const allCaught: unknown[] = []
    const pa1$ = $<number>()
    const pa2$ = $<number>()
    promiseAll(pa1$, pa2$).catch((e) => allCaught.push(e))
    pa1$.next(1)
    pa2$.next(Promise.reject(errAll))

    const errRace = new Error('err-race')
    const raceCaught: unknown[] = []
    const pr1$ = $<number>()
    const pr2$ = $<number>()
    promiseRace(pr1$, pr2$).catch((e) => raceCaught.push(e))
    pr1$.next(Promise.reject(errRace))

    await flushRealTimers()
    expect(mergeCaught).toEqual([errMerge])
    expect(combineCaught).toEqual([[1, errCombine]])
    expect(concatCaught).toEqual([errConcat])
    expect(finishCaught).toEqual([[errFinish]])
    expect(forkCaught).toEqual([errFork])
    expect(partSelCaught).toEqual([errPartSel])
    expect(partUnselCaught).toEqual([errPartUnsel])
    expect(allCaught).toEqual([[1, errAll]])
    expect(raceCaught).toEqual([errRace])
    expect(unhandledReasons).toEqual([])
  })

  test('O4: paused combinator receiving reject then restarted and receiving normal value', async () => {
    const a$ = $<number>()
    const m$ = merge(a$)
    const values: unknown[] = []
    const errors: unknown[] = []
    m$.then(
      (v) => values.push(v),
      (e) => errors.push(e),
    )

    m$.pause()
    a$.next(Promise.reject(new Error('paused reject')))
    await flushRealTimers()

    m$.restart()
    a$.next(42)
    await flushRealTimers()

    expect(values).toEqual([42])
    expect(errors).toEqual([])
    expect(unhandledReasons).toEqual([])
  })

  test('C1: pause -> next(handledPromise, true) -> restart -> next(2) ignores next(2) because finish is locked', async () => {
    const s$ = $<number>()
    const values: unknown[] = []
    s$.then((v) => values.push(v))

    const p = Promise.reject<number>(new Error('caller-handled'))
    p.catch(() => undefined)

    s$.pause()
    s$.next(p, true)
    s$.restart()
    s$.next(2)

    await flushRealTimers()
    expect(values).toEqual([])
    expect(unhandledReasons).toEqual([])
  })

  test('C2: in-flight slow promise is superseded when paused and next(q) is called', async () => {
    let resolveSlow!: (v: number) => void
    const slow = new Promise<number>((resolve) => {
      resolveSlow = resolve
    })

    const s$ = $<number>()
    let afterSetCount = 0
    s$.afterSetValue(() => {
      afterSetCount += 1
    })

    s$.next(slow)
    s$.pause()
    s$.next(Promise.resolve(99))

    resolveSlow(1)
    await flushRealTimers()

    expect(s$.value).toBeUndefined()
    expect(s$.status).toBe(PromiseStatus.PENDING)
    expect(afterSetCount).toBe(0)
    expect(unhandledReasons).toEqual([])
  })

  test('C3: execute() after restart() does not replay _rootPromise written while paused', async () => {
    const s$ = $<number>()
    const values: unknown[] = []
    s$.then((v) => values.push(v))

    s$.next(1)
    s$.pause()
    s$.next(2)
    s$.restart()
    s$.execute()

    await flushRealTimers()
    expect(values).toEqual([1])
    expect(unhandledReasons).toEqual([])
  })

  test('C4: duplicate next(p) when not paused triggers catch only once', async () => {
    let rejectP!: (reason: unknown) => void
    const p = new Promise<number>((_, reject) => {
      rejectP = reject
    })

    const s$ = $<number>()
    const caught: unknown[] = []
    s$.catch((e) => caught.push(e))

    s$.next(p)
    s$.next(p)

    const err = new Error('dup-reject')
    rejectP(err)
    await flushRealTimers()

    expect(caught).toEqual([err])
    expect(unhandledReasons).toEqual([])
  })

  test('V1: normal stream next(Promise.reject(e)) delivers e to catch', async () => {
    const s$ = $<number>()
    const err = new Error('normal-reject')
    const caught: unknown[] = []
    s$.catch((e) => caught.push(e))

    s$.next(Promise.reject(err))
    await flushRealTimers()

    expect(caught).toEqual([err])
    expect(unhandledReasons).toEqual([])
  })

  test('P1: node execute plugin replacing sync-throwing node result', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const s$ = $<number>()
      const received: unknown[] = []

      s$
        .then(() => {
          throw new Error('sync boom')
        })
        .use({
          execute: () => 'recovered',
        })
        .then((v) => received.push(v))

      s$.next(1)
      await flushRealTimers()

      expect(received).toEqual(['recovered'])
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(unhandledReasons).toEqual([])
    } finally {
      errorSpy.mockRestore()
    }
  })

  test('P2: node execute plugin replacing rejected promise result', async () => {
    const s$ = $<number>()
    const received: unknown[] = []

    s$
      .then(() => Promise.reject(new Error('rejected result')))
      .use({
        execute: () => 'recovered-p2',
      })
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual(['recovered-p2'])
    expect(unhandledReasons).toEqual([])
  })

  test('P3: root executeAll replacing child rejected promise result', async () => {
    const s$ = $<number>()
    const received: unknown[] = []

    s$.use({
      executeAll: ({ root, result }) => (root ? result : 'recovered-p3'),
    })

    s$
      .then(() => Promise.reject(new Error('child rejected')))
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual(['recovered-p3'])
    expect(unhandledReasons).toEqual([])
  })

  test('P4: executeAll and node execute both replacing results sequentially', async () => {
    const s$ = $<number>()
    const received: unknown[] = []

    s$.use({
      executeAll: ({ root, result }) =>
        root ? result : Promise.reject(new Error('intermediate reject')),
    })

    s$
      .then(() => Promise.reject(new Error('initial reject')))
      .use({
        execute: () => 'final-value',
      })
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual(['final-value'])
    expect(unhandledReasons).toEqual([])
  })

  test('P5: plugin replacing old result with a new rejected promise', async () => {
    const s$ = $<number>()
    const caught: unknown[] = []
    const newErr = new Error('replacement reject')

    s$
      .then(() => Promise.reject(new Error('old reject')))
      .use({
        execute: () => Promise.reject(newErr),
      })
      .catch((e) => caught.push(e))

    s$.next(1)
    await flushRealTimers()

    expect(caught).toEqual([newErr])
    expect(unhandledReasons).toEqual([])
  })

  test('P6: plugin returning undefined preserves original rejection to downstream catch', async () => {
    const s$ = $<number>()
    const caught: unknown[] = []
    const origErr = new Error('keep original')

    s$
      .then(() => Promise.reject(origErr))
      .use({
        execute: () => undefined,
      })
      .catch((e) => caught.push(e))

    s$.next(1)
    await flushRealTimers()

    expect(caught).toEqual([origErr])
    expect(unhandledReasons).toEqual([])
  })

  test('R1: child callback reentering root.next(2) and returning Promise.reject(e)', async () => {
    const s$ = $<number>()
    const received: unknown[] = []
    const caught: unknown[] = []

    s$
      .then((v) => {
        if (v === 1) {
          s$.next(2)
          return Promise.reject(new Error('abandoned by reentrant next'))
        }
        return v * 10
      })
      .then(
        (v) => received.push(v),
        (e) => caught.push(e),
      )

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual([20])
    expect(caught).toEqual([])
    expect(unhandledReasons).toEqual([])
  })

  test('R2: execute plugin reentering root.next(2) and returning rejected promise', async () => {
    const s$ = $<number>()
    const received: unknown[] = []
    const caught: unknown[] = []

    s$
      .then((v) => v)
      .use({
        execute: ({ result }) => {
          if (result === 1) {
            s$.next(2)
            return Promise.reject(new Error('abandoned plugin reject'))
          }
          return result * 10
        },
      })
      .then(
        (v) => received.push(v),
        (e) => caught.push(e),
      )

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual([20])
    expect(caught).toEqual([])
    expect(unhandledReasons).toEqual([])
  })

  test('R3: child callback reentering root.next(2) then throwing synchronously', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const s$ = $<number>()
      const received: unknown[] = []

      s$
        .then((v) => {
          if (v === 1) {
            s$.next(2)
            throw new Error('sync throw after reentrant next')
          }
          return v * 10
        })
        .then((v) => received.push(v))

      s$.next(1)
      await flushRealTimers()

      expect(received).toEqual([20])
      expect(errorSpy).toHaveBeenCalledTimes(1)
      expect(unhandledReasons).toEqual([])
    } finally {
      errorSpy.mockRestore()
    }
  })

  test('X1: cross-realm rejected promise abandoned by reentrant next should not leak unhandledRejection', async () => {
    const s$ = $<number>()
    const received: unknown[] = []

    s$
      .then((v) => {
        if (v === 1) {
          s$.next(2)
          return vm.runInNewContext('Promise.reject(new Error("cross-realm-reject"))')
        }
        return v * 10
      })
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual([20])
    expect(unhandledReasons).toEqual([])
  })

  test('L1: lazy thenable pushed to paused or completed stream should never invoke then', async () => {
    let thenCalls = 0
    const lazyThenable: PromiseLike<number> = {
      then(onFulfilled) {
        thenCalls += 1
        onFulfilled?.(1)
        return lazyThenable as any
      },
    }

    const paused$ = $<number>()
    paused$.pause()
    paused$.next(lazyThenable)

    const completed$ = $<number>()
    completed$.complete()
    completed$.next(lazyThenable)

    await flushRealTimers()
    expect(thenCalls).toBe(0)
    expect(unhandledReasons).toEqual([])
  })

  test('L2: lazy thenable replaced by execute plugin should never invoke then', async () => {
    let thenCalls = 0
    const lazyThenable: PromiseLike<number> = {
      then(onFulfilled) {
        thenCalls += 1
        onFulfilled?.(1)
        return lazyThenable as any
      },
    }

    const s$ = $<number>()
    const received: unknown[] = []
    s$
      .then(() => lazyThenable)
      .use({
        execute: () => 'replaced',
      })
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual(['replaced'])
    expect(thenCalls).toBe(0)
    expect(unhandledReasons).toEqual([])
  })

  test('L3: lazy thenable abandoned by reentrant next should never invoke then', async () => {
    let thenCalls = 0
    const lazyThenable: PromiseLike<number> = {
      then(onFulfilled) {
        thenCalls += 1
        onFulfilled?.(1)
        return lazyThenable as any
      },
    }

    const s$ = $<number>()
    const received: unknown[] = []
    s$
      .then((v) => {
        if (v === 1) {
          s$.next(2)
          return lazyThenable
        }
        return v * 10
      })
      .then((v) => received.push(v))

    s$.next(1)
    await flushRealTimers()

    expect(received).toEqual([20])
    expect(thenCalls).toBe(0)
    expect(unhandledReasons).toEqual([])
  })

  test('L4: thenable whose then throws synchronously replaced in plugin chain does not enter catch branch', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const throwingThenable: PromiseLike<number> = {
        then() {
          throw new Error('then must not be called')
        },
      }

      const s$ = $<number>()
      const received: unknown[] = []
      s$
        .then(() => throwingThenable)
        .use({
          execute: () => 'safe-replacement',
        })
        .then((v) => received.push(v))

      s$.next(1)
      await flushRealTimers()

      expect(received).toEqual(['safe-replacement'])
      expect(errorSpy).not.toHaveBeenCalled()
      expect(unhandledReasons).toEqual([])
    } finally {
      errorSpy.mockRestore()
    }
  })
})

import vm from 'node:vm'
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest'
import { createHandledReject, suppressUnhandledRejection } from '../../src/utils'

const flushRealTimers = () => new Promise((resolve) => setTimeout(resolve, 25))

describe('U1: createHandledReject and suppressUnhandledRejection', () => {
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

  test('createHandledReject does not trigger unhandledRejection and stays observable via catch', async () => {
    const err1 = new Error('unused-handled-reject')
    createHandledReject(err1)

    const err2 = new Error('observed-handled-reject')
    const p2 = createHandledReject(err2)
    let caught: unknown = null
    p2.catch((e) => {
      caught = e
    })

    await flushRealTimers()
    expect(caught).toBe(err2)
    expect(unhandledReasons).toEqual([])
  })

  test('suppressUnhandledRejection marks native, cross-realm, and subclass promises as handled without invoking overridden then', async () => {
    // native promise
    suppressUnhandledRejection(Promise.reject(new Error('native-reject')))

    // native promise with overridden then
    const overridden = Promise.reject(new Error('overridden-then-reject'))
    let overriddenThenCalls = 0
    overridden.then = (() => {
      overriddenThenCalls += 1
      throw new Error('overridden then should not run')
    }) as any
    suppressUnhandledRejection(overridden)

    // cross-realm native promise
    const crossRealm = vm.runInNewContext('Promise.reject(new Error("cross-realm"))')
    suppressUnhandledRejection(crossRealm)

    // Promise subclass
    class SubPromise<T> extends Promise<T> {}
    const sub = SubPromise.reject(new Error('subclass-reject'))
    suppressUnhandledRejection(sub)

    await flushRealTimers()
    expect(overriddenThenCalls).toBe(0)
    expect(unhandledReasons).toEqual([])
  })

  test('suppressUnhandledRejection ignores non-native thenables, null, and primitives without invoking then or throwing', async () => {
    let lazyCalls = 0
    const lazyThenable = {
      then() {
        lazyCalls += 1
      },
    }
    const throwingThenable = {
      then() {
        throw new Error('must not be called')
      },
    }

    expect(() => suppressUnhandledRejection(lazyThenable)).not.toThrow()
    expect(() => suppressUnhandledRejection(throwingThenable)).not.toThrow()
    expect(() => suppressUnhandledRejection(null)).not.toThrow()
    expect(() => suppressUnhandledRejection(undefined)).not.toThrow()
    expect(() => suppressUnhandledRejection(123)).not.toThrow()
    expect(() => suppressUnhandledRejection('str')).not.toThrow()
    expect(() => suppressUnhandledRejection({})).not.toThrow()

    await flushRealTimers()
    expect(lazyCalls).toBe(0)
    expect(unhandledReasons).toEqual([])
  })
})

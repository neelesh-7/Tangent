import { afterEach, describe, expect, it } from 'vitest'
import { addSignOutGuard, canSignOut } from './signOutGuard'

const removals: (() => void)[] = []
const add = (guard: () => boolean, signingOut?: () => void) => {
  const remove = addSignOutGuard(guard, signingOut)
  removals.push(remove)
  return remove
}

afterEach(() => {
  for (const remove of removals.splice(0)) remove()
})

describe('sign-out guards', () => {
  it('lets a sign-out go ahead when nothing is registered', () => {
    expect(canSignOut()).toBe(true)
  })

  it('asks every registered check, and goes ahead when all agree', () => {
    const asked: string[] = []
    add(() => {
      asked.push('upload')
      return true
    })
    add(() => {
      asked.push('other')
      return true
    })
    expect(canSignOut()).toBe(true)
    expect(asked).toEqual(['upload', 'other'])
  })

  it('stays signed in when a check says no, and asks nothing after it', () => {
    const asked: string[] = []
    add(() => {
      asked.push('upload')
      return false
    })
    add(() => {
      asked.push('other')
      return true
    })
    expect(canSignOut()).toBe(false)
    expect(asked).toEqual(['upload'])
  })

  it('asks once per sign-out, and no more once the check is removed', () => {
    let asked = 0
    const remove = add(() => {
      asked++
      return false
    })
    expect(canSignOut()).toBe(false)
    expect(asked).toBe(1)
    remove()
    expect(canSignOut()).toBe(true)
    expect(asked).toBe(1)
  })

  it('runs what each one does on signing out once every check agreed, after all of them', () => {
    const steps: string[] = []
    const ask = (name: string) => () => {
      steps.push(`ask ${name}`)
      return true
    }
    const clear = (name: string) => () => {
      steps.push(`clear ${name}`)
    }
    add(ask('upload'), clear('upload'))
    add(ask('other'))
    add(ask('third'), clear('third'))
    expect(canSignOut()).toBe(true)
    expect(steps).toEqual(['ask upload', 'ask other', 'ask third', 'clear upload', 'clear third'])
  })

  it('runs none of it when a check says no, not even for the checks that agreed', () => {
    const steps: string[] = []
    const ask = (name: string, answer: boolean) => () => {
      steps.push(`ask ${name}`)
      return answer
    }
    const clear = (name: string) => () => {
      steps.push(`clear ${name}`)
    }
    add(ask('upload', true), clear('upload'))
    add(ask('other', false), clear('other'))
    expect(canSignOut()).toBe(false)
    expect(steps).toEqual(['ask upload', 'ask other'])
  })

  it('removing a check removes what it does on signing out', () => {
    let cleared = 0
    const remove = add(
      () => true,
      () => {
        cleared++
      },
    )
    expect(canSignOut()).toBe(true)
    remove()
    expect(canSignOut()).toBe(true)
    expect(cleared).toBe(1)
  })
})

import { afterEach, describe, expect, it } from 'vitest'
import { addSignOutGuard, canSignOut } from './signOutGuard'

const removals: (() => void)[] = []
const add = (guard: () => boolean) => {
  const remove = addSignOutGuard(guard)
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
})

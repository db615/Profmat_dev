import { describe, expect, it } from 'vitest'
import { navItems, paths, tabForPath } from './navigation'

describe('navigation paths', () => {
  it('gives every tab a unique address', () => {
    const list = Object.values(paths)
    expect(new Set(list).size).toBe(list.length)
    expect(list.every(path => path.startsWith('/'))).toBe(true)
  })

  it('covers every nav item', () => {
    for (const item of navItems) {
      expect(paths[item.id]).toBeTruthy()
    }
  })

  it('resolves nested record addresses to their tab', () => {
    expect(tabForPath('/desk')).toBe('dashboard')
    expect(tabForPath('/professors')).toBe('professors')
    expect(tabForPath('/professors/abc')).toBe('professors')
    expect(tabForPath('/universities/abc')).toBe('universities')
    expect(tabForPath('/applications/new')).toBe('applications')
  })

  it('leaves unknown and root addresses unresolved', () => {
    expect(tabForPath('/')).toBeNull()
    expect(tabForPath('/missing')).toBeNull()
  })
})

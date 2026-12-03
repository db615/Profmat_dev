import { describe, expect, it } from 'vitest'
import { APPLICATION_STAGES, DOCUMENT_TYPES, OUTREACH_STAGES, labelFor } from './constants'

describe('labelFor', () => {
  it('prints known API enums as prose', () => {
    expect(labelFor('PREPARING_DOCUMENTS')).toBe('Preparing documents')
    expect(labelFor('WAITING_FOR_REPLY')).toBe('Waiting for reply')
    expect(labelFor('TEST_SCORE')).toBe('Test score')
  })

  it('falls back to sentence case for unknown enums', () => {
    expect(labelFor('SOME_NEW_STATUS')).toBe('Some new status')
  })

  it('handles empty values without printing null', () => {
    expect(labelFor(null)).toBe('—')
    expect(labelFor(undefined)).toBe('—')
    expect(labelFor('')).toBe('—')
  })

  it('covers every stage the API can return', () => {
    for (const value of [...APPLICATION_STAGES, ...OUTREACH_STAGES, ...DOCUMENT_TYPES]) {
      expect(labelFor(value)).not.toMatch(/_/)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { depthOf, motionFor, nextTrail } from '~/utils/pageMotion'

describe('page transitions', () => {
  it('cross-fades between the main tabs, customer and staff', () => {
    expect(motionFor('/pockets', '/')).toBe('page-fade')
    expect(motionFor('/', '/settings')).toBe('page-fade')
    expect(motionFor('/cashier/queue', '/cashier')).toBe('page-fade')
  })

  it('slides forward going deeper or to the next step of a flow', () => {
    expect(motionFor('/cash-in', '/')).toBe('page-forward')
    expect(motionFor('/pockets/p1', '/pockets')).toBe('page-forward')
    expect(motionFor('/transfer/confirm', '/transfer/amount')).toBe('page-forward')
  })

  it('slides back to the page before, or to a shallower page', () => {
    expect(motionFor('/transfer/amount', '/transfer/confirm', '/transfer/amount')).toBe('page-back')
    expect(motionFor('/', '/transfer/TRX123')).toBe('page-back')
    expect(motionFor('/pockets', '/pockets/p1', '/pockets')).toBe('page-back')
  })

  it('keeps a trail of visited pages and steps back along it', () => {
    let trail = ['/']
    for (const to of ['/transfer', '/transfer/amount', '/transfer/confirm']) {
      trail = nextTrail(trail, to, motionFor(to, trail.at(-1)!, trail.at(-2)))
    }
    expect(trail).toEqual(['/', '/transfer', '/transfer/amount', '/transfer/confirm'])
    const back = motionFor('/transfer/amount', '/transfer/confirm', trail.at(-2))
    expect(back).toBe('page-back')
    trail = nextTrail(trail, '/transfer/amount', back)
    expect(trail).toEqual(['/', '/transfer', '/transfer/amount'])
    expect(nextTrail(Array.from({ length: 40 }, (_, i) => `/p${i}`), '/x', 'page-forward')).toHaveLength(30)
  })

  it('counts path depth', () => {
    expect(depthOf('/')).toBe(0)
    expect(depthOf('/cash-out/confirm')).toBe(2)
  })
})

import { resolvePremium } from './lesson-premium.util';

describe('resolvePremium', () => {
  it('the highest ancestor that sets a value overrides everything below it', () => {
    // levels are [own, parent, grandparent] — grandparent is the highest
    // ancestor here and wins even though "own" disagrees.
    expect(resolvePremium([false, true, true])).toBe(true);
    expect(resolvePremium([true, false, false])).toBe(false);
  });

  it('falls down to the next-highest ancestor once the one above it is unset', () => {
    expect(resolvePremium([true, false, null])).toBe(false); // parent decides, grandparent unset
    expect(resolvePremium([false, null, undefined])).toBe(false); // nothing above "own" is set
  });

  it('defaults to premium (true) when every level is unset', () => {
    expect(resolvePremium([null, null, null])).toBe(true);
    expect(resolvePremium([])).toBe(true);
  });
});

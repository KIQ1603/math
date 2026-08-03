import { resolvePremium } from './lesson-premium.util';

describe('resolvePremium', () => {
  it('uses the most specific (first) non-null level', () => {
    expect(resolvePremium([false, true, true, true])).toBe(false);
    expect(resolvePremium([true, false, false, false])).toBe(true);
  });

  it('falls through null/undefined levels to the next one', () => {
    expect(resolvePremium([null, false, true])).toBe(false);
    expect(resolvePremium([undefined, null, false])).toBe(false);
  });

  it('defaults to premium (true) when every level is unset', () => {
    expect(resolvePremium([null, null, null])).toBe(true);
    expect(resolvePremium([])).toBe(true);
  });
});

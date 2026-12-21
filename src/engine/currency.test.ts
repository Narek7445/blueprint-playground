import { describe, expect, it } from 'vitest';
import { getCurrencyAmounts, getCurrencyTotal } from './currency';

describe('currency state compatibility', () => {
  it('reads legacy bitAmount when no current bits slot exists', () => {
    expect(getCurrencyAmounts({ bitAmount: 12, currency_bytes: 3 })).toEqual({ bytes: 3, bits: 12 });
    expect(getCurrencyTotal({ bitAmount: 12, currency_bytes: 3 })).toBe(15);
  });

  it('treats the current bits slot as authoritative when legacy data is also present', () => {
    expect(getCurrencyAmounts({ bitAmount: 12, currency_bits: 8, currency_bytes: 3 })).toEqual({ bits: 8, bytes: 3 });
    expect(getCurrencyTotal({ bitAmount: 12, currency_bits: 8, currency_bytes: 3 })).toBe(11);
  });

  it('ignores negative and non-numeric currency values', () => {
    expect(getCurrencyAmounts({ currency_bits: -2, currency_bytes: 'invalid' })).toEqual({});
  });
});

import { describe, expect, it } from 'vitest';
import { formatNumber } from './formatNumber';

describe('formatNumber', () => {
  it.each([
    [0, '0'], [999, '999'], [1000, '1.000'], [10000, '10.000'],
    [100000, '100.000'], [999999, '999.999'], [1000000, '1M'], [999999999, '1B'],
    [1200000, '1.2M'], [1000000000, '1B'], [1200000000, '1.2B'],
    [1e12, '1T'], [1e15, '1Qi'], [1e18, '1Qa'], [1e21, '1Sx'],
    [1e24, '1Sp'], [1e27, '1Oc'], [1e30, '1No'], [1e33, '1Ud'],
    [1234.5, '1.234,5'], [-1000, '-1.000'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});

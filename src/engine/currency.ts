import type { ItemState } from './types';

/** Reads current currency slots and supports legacy bitAmount saves without double-counting. */
export function getCurrencyAmounts(state: ItemState): Record<string, number> {
  const amounts: Record<string, number> = {};
  for (const [key, value] of Object.entries(state)) {
    if (!key.startsWith('currency_')) continue;
    const amount = Math.max(0, Number(value) || 0);
    if (amount > 0) amounts[key.slice('currency_'.length)] = amount;
  }
  if (amounts.bits === undefined) {
    const legacyBits = Math.max(0, Number(state.bitAmount) || 0);
    if (legacyBits > 0) amounts.bits = legacyBits;
  }
  return amounts;
}

export function getCurrencyTotal(state: ItemState): number {
  return Object.values(getCurrencyAmounts(state)).reduce((total, amount) => total + amount, 0);
}

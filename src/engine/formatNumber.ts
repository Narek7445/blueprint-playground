const SUFFIXES = ['', 'M', 'B', 'T', 'Qi', 'Qa', 'Sx', 'Sp', 'Oc', 'No', 'Ud'];

function trimDecimal(value: string) {
  return value.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

/** Shared formatter for numeric labels throughout the game. */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const sign = value < 0 ? '-' : '';
  const absolute = Math.abs(value);
  if (absolute < 1_000_000) {
    const [integer, fraction] = absolute.toFixed(2).split('.');
    const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const decimal = fraction && Number(fraction) > 0 ? ',' + fraction.replace(/0+$/, '') : '';
    return sign + grouped + decimal;
  }
  let tier = Math.floor(Math.log10(absolute) / 3) - 2;
  tier = Math.min(tier, SUFFIXES.length - 1);
  let scaled = absolute / Math.pow(1000, tier + 1);
  const rounded = Number(scaled.toFixed(1));
  if (rounded >= 1000 && tier < SUFFIXES.length - 1) {
    tier++;
    scaled /= 1000;
  }
  return sign + trimDecimal(scaled.toFixed(1)) + SUFFIXES[tier + 1];
}

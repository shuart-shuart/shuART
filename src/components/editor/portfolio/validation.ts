const currencies = new Set(Intl.supportedValuesOf('currency'));
export function validMoney(value: string) {
  const match = /^([A-Z]{3}) ([0-9]{1,12})(?:\.([0-9]{1,3}))?$/.exec(value);
  if (!match || !currencies.has(match[1]) || !/[1-9]/.test(value)) return false;
  const places = new Intl.NumberFormat('en', { style: 'currency', currency: match[1] }).resolvedOptions()
    .maximumFractionDigits;
  return (match[3]?.length ?? 0) <= (places ?? 2);
}

// Source edition runs (e.g. "3 + AP") are not individual designations.
export function designation(value: string) {
  const key = value
    .trim()
    .toUpperCase()
    .replace(/\s*\/\s*/g, '/')
    .replace(/^(AP|PP|HC)\s+/, '$1');
  if (key === 'UNIQUE') return key;
  const m = /^(AP|PP|HC)?([1-9]\d{0,5})(?:\/([1-9]\d{0,5}))?$/.exec(key);
  return m && (m[1] || m[3]) && (!m[3] || Number(m[2]) <= Number(m[3])) ? key : '';
}

/**
 * Linear-time string helpers that avoid super-linear regex backtracking (Sonar javascript:S8786).
 */

export function stripTrailingChar(value, char = '/') {
  const str = String(value ?? '');
  if (!str || !char) return str;
  const code = char.charCodeAt(0);
  let end = str.length;
  while (end > 0 && str.charCodeAt(end - 1) === code) {
    end -= 1;
  }
  return str.slice(0, end);
}

export function stripEdgeChar(value, char = '-') {
  const str = String(value ?? '');
  if (!str || !char) return str;
  const code = char.charCodeAt(0);
  let start = 0;
  let end = str.length;
  while (start < end && str.charCodeAt(start) === code) {
    start += 1;
  }
  while (end > start && str.charCodeAt(end - 1) === code) {
    end -= 1;
  }
  return str.slice(start, end);
}

/**
 * Linear-time email syntax check (no whitespace, single '@', dotted domain with non-empty labels).
 */
export function isValidEmailAddress(value) {
  const str = String(value ?? '');
  if (str.length < 5 || str.length > 320) return false;
  for (let i = 0; i < str.length; i += 1) {
    if (str.charCodeAt(i) <= 32) return false;
  }
  const atIdx = str.indexOf('@');
  if (atIdx <= 0 || atIdx !== str.lastIndexOf('@')) return false;

  const domain = str.slice(atIdx + 1);
  const dotIdx = domain.indexOf('.');
  if (dotIdx <= 0 || domain.endsWith('.') || domain.includes('..')) {
    return false;
  }
  return true;
}

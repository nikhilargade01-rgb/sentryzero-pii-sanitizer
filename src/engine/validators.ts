/**
 * Verhoeff D5 Dihedral Group Multiplication Table (10x10)
 */
export const VERHOEFF_D: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

/**
 * Verhoeff D5 Permutation Table (8x10)
 */
export const VERHOEFF_P: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

/**
 * Verhoeff D5 Inverse Table
 */
export const VERHOEFF_INV: readonly number[] = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

/**
 * Official Indian Income Tax Department PAN 4th-character entity type map.
 */
export const PAN_ENTITY_TYPES: Record<string, string> = {
  P: 'Individual / Person',
  C: 'Company',
  H: 'Hindu Undivided Family (HUF)',
  F: 'Firm / Partnership',
  A: 'Association of Persons (AOP)',
  T: 'Trust',
  B: 'Body of Individuals (BOI)',
  L: 'Local Authority',
  J: 'Artificial Juridical Person',
  G: 'Government',
};

export function stripSeparators(value: string): string {
  return value.replace(/[\s-]/g, '');
}

/**
 * Validates any digit string using the full Verhoeff D5 dihedral checksum.
 * For Aadhaar validation, call `isValidAadhaar` (requires exactly 12 digits).
 */
export function isValidVerhoeff(value: string): boolean {
  const digits = stripSeparators(value);
  if (!/^\d{2,}$/.test(digits)) {
    return false;
  }

  let checksum = 0;
  for (let i = 0; i < digits.length; i++) {
    const digit = digits.charCodeAt(digits.length - 1 - i) - 48;
    checksum = VERHOEFF_D[checksum][VERHOEFF_P[i % 8][digit]];
  }
  return checksum === 0;
}

/**
 * Computes the trailing Verhoeff check digit for an 11-digit (or N-digit) base string.
 */
export function computeVerhoeffCheckDigit(baseDigits: string): number {
  if (!/^\d+$/.test(baseDigits)) {
    throw new Error('Verhoeff base must contain only digits');
  }
  let checksum = 0;
  for (let i = 0; i < baseDigits.length; i++) {
    const digit = baseDigits.charCodeAt(baseDigits.length - 1 - i) - 48;
    checksum = VERHOEFF_D[checksum][VERHOEFF_P[(i + 1) % 8][digit]];
  }
  return VERHOEFF_INV[checksum];
}

/**
 * Validates a 12-digit Indian Aadhaar format number via full Verhoeff D5 checksum
 * and rejects trivial repeated-digit sequences.
 */
export function isValidAadhaar(value: string): boolean {
  const digits = stripSeparators(value);
  if (!/^\d{12}$/.test(digits)) {
    return false;
  }
  if (/^(\d)\1{11}$/.test(digits)) {
    return false;
  }
  return isValidVerhoeff(digits);
}

/**
 * Validates a 13-19 digit payment card candidate using the Luhn mod-10 algorithm.
 * Rejects repeated single-digit sequences such as all zeros.
 */
export function isValidLuhn(value: string): boolean {
  const digits = stripSeparators(value);
  if (!/^\d{13,19}$/.test(digits)) {
    return false;
  }
  if (/^(\d)\1+$/.test(digits)) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Computes the trailing Luhn check digit for a partial card number.
 */
export function computeLuhnCheckDigit(partialDigits: string): number {
  if (!/^\d+$/.test(partialDigits)) {
    throw new Error('Luhn base must contain only digits');
  }

  let sum = 0;
  let shouldDouble = true;

  for (let i = partialDigits.length - 1; i >= 0; i--) {
    let digit = partialDigits.charCodeAt(i) - 48;
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return (10 - (sum % 10)) % 10;
}

export function detectCardBrand(value: string): string {
  const digits = stripSeparators(value);
  if (digits.startsWith('4')) return 'Visa';
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  if (/^(6011|65|64[4-9])/.test(digits)) return 'Discover';
  if (/^(60|6521|6522|81|82)/.test(digits)) return 'RuPay';
  return 'Card';
}

/**
 * Validates Indian PAN format `[A-Z]{5}[0-9]{4}[A-Z]` with strict 4th-character entity verification.
 */
export function validateIndianPan(pan: string): {
  valid: boolean;
  entityType?: string;
  reason?: string;
} {
  const normalized = pan.trim().toUpperCase();
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalized)) {
    return { valid: false, reason: 'Does not match [A-Z]{5}[0-9]{4}[A-Z] structure' };
  }

  const fourthChar = normalized[3];
  const entityType = PAN_ENTITY_TYPES[fourthChar];
  if (!entityType) {
    return {
      valid: false,
      reason: `Invalid 4th character '${fourthChar}' (must be one of P, C, H, F, A, T, B, L, J, G)`,
    };
  }

  return { valid: true, entityType };
}

export function isValidIndianPan(pan: string): boolean {
  return validateIndianPan(pan).valid;
}

export function isValidIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return true;
}

/**
 * Validates standard and compressed IPv6 addresses while rejecting time-of-day strings (e.g. 14:30:00).
 */
export function isValidIpv6(ip: string): boolean {
  if (!ip.includes(':')) return false;

  // Reject colon-only empty or 3+ consecutive colons
  if (/:::/.test(ip)) return false;

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return false;

  const hasCompression = doubleColonParts.length === 2;
  const leftGroups = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
  const rightGroups = hasCompression && doubleColonParts[1] ? doubleColonParts[1].split(':') : [];

  // Handle IPv4-mapped suffix in last segment (e.g. ::ffff:192.0.2.128)
  const checkHextet = (seg: string) => /^[0-9a-fA-F]{1,4}$/.test(seg);

  if (hasCompression) {
    const allGroups = [...leftGroups, ...rightGroups];
    if (allGroups.length === 0) return false; // "::" alone is unspecified placeholder, avoid false positive
    const last = allGroups[allGroups.length - 1];
    if (last.includes('.')) {
      if (!isValidIpv4(last)) return false;
      const hexOnly = allGroups.slice(0, -1);
      if (hexOnly.length > 5) return false;
      return hexOnly.every(checkHextet);
    }
    if (allGroups.length > 7) return false;
    return allGroups.every(checkHextet);
  }

  const groups = ip.split(':');
  const last = groups[groups.length - 1];
  if (last.includes('.')) {
    if (groups.length !== 7 || !isValidIpv4(last)) return false;
    return groups.slice(0, -1).every(checkHextet);
  }

  if (groups.length !== 8) return false;
  return groups.every(checkHextet);
}

import {
  ALL_CATEGORIES,
  type CompliancePreset,
  type CustomRule,
  type Detection,
  type EntityCategory,
  type PreservedDecoy,
  type ScanResult,
} from './types';
import {
  detectCardBrand,
  isValidAadhaar,
  isValidIpv4,
  isValidIpv6,
  isValidLuhn,
  validateIndianPan,
} from './validators';

export const PRESET_CATEGORIES: Record<CompliancePreset, EntityCategory[]> = {
  ALL: ['EMAIL', 'PHONE', 'CREDIT_CARD', 'PAN', 'AADHAAR', 'IP_ADDRESS', 'CUSTOM'],
  INDIA_DPDP: ['EMAIL', 'PHONE', 'PAN', 'AADHAAR', 'CUSTOM'],
  PCI_DSS: ['CREDIT_CARD', 'EMAIL', 'PHONE', 'IP_ADDRESS', 'CUSTOM'],
  GDPR: ['EMAIL', 'PHONE', 'IP_ADDRESS', 'CREDIT_CARD', 'CUSTOM'],
};

const CATEGORY_PRIORITY: Record<EntityCategory, number> = {
  CREDIT_CARD: 100,
  AADHAAR: 95,
  PAN: 90,
  EMAIL: 85,
  CUSTOM: 82,
  IP_ADDRESS: 75,
  PHONE: 70,
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function emptyCounts(): Record<EntityCategory, number> {
  return {
    EMAIL: 0,
    PHONE: 0,
    CREDIT_CARD: 0,
    PAN: 0,
    AADHAAR: 0,
    IP_ADDRESS: 0,
    CUSTOM: 0,
  };
}

function isPlausiblePhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (/\s{2,}|--/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) {
    return digits.length >= 10 && digits.length <= 15;
  }
  if (trimmed.includes('(')) {
    return digits.length >= 10 && digits.length <= 12;
  }
  if (/^\d{3}[-\s]\d{3}[-\s]\d{4}$/.test(trimmed)) {
    return digits.length === 10;
  }
  if (/^[6-9]\d{4}[-\s]?\d{5}$/.test(trimmed)) {
    return digits.length === 10;
  }
  return false;
}

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Resolves overlapping/nested detections by sorting highest priority first,
 * then longest span, then earliest offset, and returning strictly disjoint spans
 * ordered by `start` ascending so text indices remain invariant.
 */
export function resolveOverlaps(candidates: Detection[]): Detection[] {
  const orderedByPriority = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const lenDiff = b.end - b.start - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const accepted: Detection[] = [];
  for (const candidate of orderedByPriority) {
    if (candidate.end <= candidate.start) continue;
    const collides = accepted.some((existing) =>
      spansOverlap(candidate.start, candidate.end, existing.start, existing.end),
    );
    if (!collides) {
      accepted.push(candidate);
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

export interface ScanOptions {
  enabledCategories?: Set<EntityCategory> | EntityCategory[];
  customRules?: CustomRule[];
}

/**
 * Scans input text locally across all enabled PII scanners, runs mathematical
 * checksum validators (Luhn, Verhoeff D5, PAN 4th-char), resolves overlaps,
 * and logs rejected false-positive decoys safely left untouched.
 */
export function scanText(text: string, options: ScanOptions = {}): ScanResult {
  const enabledSet = options.enabledCategories
    ? new Set(options.enabledCategories)
    : new Set(ALL_CATEGORIES);
  const customRules = options.customRules ?? [];

  const candidates: Detection[] = [];
  const rawDecoys: PreservedDecoy[] = [];
  const ruleErrors: Record<string, string> = {};

  if (!text) {
    return {
      detections: [],
      decoys: [],
      counts: emptyCounts(),
      ruleErrors,
    };
  }

  // 1. Credit Card Scanner (13-19 digits + Luhn check)
  if (enabledSet.has('CREDIT_CARD')) {
    const cardRegex =
      /(?<![\dA-Za-z]|\d[ -])(?:\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,4})?|\d{4}[ -]\d{6}[ -]\d{5}|\d{13,19})(?![\dA-Za-z]|\.\d|[ -]\d)/g;
    for (const match of text.matchAll(cardRegex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (isValidLuhn(value)) {
        candidates.push({
          id: `CARD_${start}_${end}`,
          category: 'CREDIT_CARD',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.CREDIT_CARD,
          subtype: detectCardBrand(value),
          confidenceNote: 'Luhn mod-10 checksum verified',
        });
      } else {
        rawDecoys.push({
          id: `DECOY_CARD_${start}_${end}`,
          candidateType: 'CREDIT_CARD',
          value,
          start,
          end,
          reason: 'Rejected by Luhn mod-10 checksum (order/tracking ID)',
        });
      }
    }
  }

  // 2. Indian Aadhaar Scanner (12 digits + Verhoeff D5 checksum)
  if (enabledSet.has('AADHAAR')) {
    const aadhaarRegex =
      /(?<![\dA-Za-z]|\d[ -])(?:\d{4}[ -]\d{4}[ -]\d{4}|\d{12})(?![\dA-Za-z]|\.\d|[ -]\d)/g;
    for (const match of text.matchAll(aadhaarRegex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (isValidAadhaar(value)) {
        candidates.push({
          id: `AADHAAR_${start}_${end}`,
          category: 'AADHAAR',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.AADHAAR,
          confidenceNote: 'Verhoeff D5 dihedral checksum verified',
        });
      } else {
        rawDecoys.push({
          id: `DECOY_AADHAAR_${start}_${end}`,
          candidateType: 'AADHAAR',
          value,
          start,
          end,
          reason: 'Rejected by Verhoeff D5 checksum (12-digit timestamp/ref ID)',
        });
      }
    }
  }

  // 3. Indian PAN Scanner (Strict 4th-char check)
  if (enabledSet.has('PAN')) {
    const panRegex = /(?<![A-Za-z0-9])[A-Z]{5}[0-9]{4}[A-Z](?![A-Za-z0-9])/g;
    for (const match of text.matchAll(panRegex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      const check = validateIndianPan(value);
      if (check.valid) {
        candidates.push({
          id: `PAN_${start}_${end}`,
          category: 'PAN',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.PAN,
          subtype: check.entityType,
          confidenceNote: `Verified 4th-char entity code (${value[3]}: ${check.entityType})`,
        });
      } else {
        rawDecoys.push({
          id: `DECOY_PAN_${start}_${end}`,
          candidateType: 'PAN',
          value,
          start,
          end,
          reason: check.reason ?? 'Invalid PAN 4th character',
        });
      }
    }
  }

  // 4. Email Scanner
  if (enabledSet.has('EMAIL')) {
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    for (const match of text.matchAll(emailRegex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      candidates.push({
        id: `EMAIL_${start}_${end}`,
        category: 'EMAIL',
        value,
        start,
        end,
        priority: CATEGORY_PRIORITY.EMAIL,
        confidenceNote: 'RFC email address pattern',
      });
    }
  }

  // 5. IP Address Scanner (IPv4 + IPv6)
  if (enabledSet.has('IP_ADDRESS')) {
    const ipv4Regex =
      /(?<![\dA-Za-z.])(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(?![\dA-Za-z.])/g;
    for (const match of text.matchAll(ipv4Regex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (isValidIpv4(value)) {
        candidates.push({
          id: `IPV4_${start}_${end}`,
          category: 'IP_ADDRESS',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.IP_ADDRESS,
          subtype: 'IPv4',
          confidenceNote: 'Validated 4-octet IPv4 (0-255)',
        });
      }
    }

    const ipv6Regex = /(?<![\dA-Fa-f:])(?:[0-9A-Fa-f]{0,4}:){2,7}[0-9A-Fa-f]{0,4}(?:\.\d{1,3}){0,3}(?![\dA-Fa-f:])/g;
    for (const match of text.matchAll(ipv6Regex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (isValidIpv6(value)) {
        candidates.push({
          id: `IPV6_${start}_${end}`,
          category: 'IP_ADDRESS',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.IP_ADDRESS,
          subtype: 'IPv6',
          confidenceNote: 'Validated IPv6 address',
        });
      }
    }
  }

  // 6. Phone Number Scanner
  if (enabledSet.has('PHONE')) {
    const phoneRegex =
      /(?<![\dA-Za-z+])(?:\+\d{1,3}[\s.-]?(?:\(\d{2,5}\)[\s.-]?)?(?:\d[\s.-]?){7,13}\d|\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|[6-9]\d{4}[\s-]?\d{5}|\d{3}[-\s]\d{3}[-\s]\d{4})(?![\dA-Za-z])/g;
    for (const match of text.matchAll(phoneRegex)) {
      const value = match[0];
      const start = match.index ?? 0;
      const end = start + value.length;
      if (isPlausiblePhone(value)) {
        candidates.push({
          id: `PHONE_${start}_${end}`,
          category: 'PHONE',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.PHONE,
          confidenceNote: 'International / Indian phone format',
        });
      }
    }
  }

  // 7. Custom Keyword & Regex Rules
  if (enabledSet.has('CUSTOM') && customRules.length > 0) {
    for (const rule of customRules) {
      const rawPattern = rule.pattern.trim();
      if (!rawPattern) continue;

      let compiled: RegExp;
      try {
        if (rule.isRegex) {
          const flags = rule.caseSensitive ? 'g' : 'gi';
          compiled = new RegExp(rawPattern, flags);
        } else {
          const escaped = escapeRegExp(rawPattern);
          const flags = rule.caseSensitive ? 'g' : 'gi';
          compiled = new RegExp(escaped, flags);
        }
      } catch (err) {
        ruleErrors[rule.id] = err instanceof Error ? err.message : 'Invalid custom regex';
        continue;
      }

      let match: RegExpExecArray | null;
      let safetySteps = 0;
      while ((match = compiled.exec(text)) !== null) {
        safetySteps++;
        if (safetySteps > 5000) break;
        const value = match[0];
        if (value.length === 0) {
          compiled.lastIndex += 1;
          continue;
        }
        const start = match.index;
        const end = start + value.length;
        candidates.push({
          id: `CUSTOM_${rule.id}_${start}_${end}`,
          category: 'CUSTOM',
          value,
          start,
          end,
          priority: CATEGORY_PRIORITY.CUSTOM,
          subtype: rule.isRegex ? 'Custom Regex' : 'Custom Keyword',
          confidenceNote: `Matched rule: ${rawPattern}`,
        });
      }
    }
  }

  const detections = resolveOverlaps(candidates);

  // Filter out decoys that overlap an already accepted higher-priority PII span
  // (e.g., 12-digit tail inside a valid 16-digit Luhn card must NOT count as an Aadhaar decoy)
  const decoys: PreservedDecoy[] = [];
  for (const decoy of rawDecoys) {
    const overlapsRealPii = detections.some((d) =>
      spansOverlap(decoy.start, decoy.end, d.start, d.end),
    );
    const overlapsExistingDecoy = decoys.some((d) =>
      spansOverlap(decoy.start, decoy.end, d.start, d.end),
    );
    if (!overlapsRealPii && !overlapsExistingDecoy) {
      decoys.push(decoy);
    }
  }

  const counts = emptyCounts();
  for (const d of detections) {
    counts[d.category] += 1;
  }

  return {
    detections,
    decoys,
    counts,
    ruleErrors,
  };
}

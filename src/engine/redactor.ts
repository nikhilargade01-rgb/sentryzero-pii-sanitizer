import {
  CATEGORY_META,
  type Detection,
  type EntityCategory,
  type RedactedSpan,
  type RedactionMode,
  type RedactionResult,
  type VaultEntry,
} from './types';
import { stripSeparators } from './validators';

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

function getFullMaskToken(category: EntityCategory): string {
  switch (category) {
    case 'EMAIL':
      return '[EMAIL_REDACTED]';
    case 'PHONE':
      return '[PHONE_REDACTED]';
    case 'CREDIT_CARD':
      return '[CARD_REDACTED]';
    case 'PAN':
      return '[PAN_REDACTED]';
    case 'AADHAAR':
      return '[AADHAAR_REDACTED]';
    case 'IP_ADDRESS':
      return '[IP_REDACTED]';
    case 'CUSTOM':
      return '[CUSTOM_REDACTED]';
  }
}

export function getPartialMaskValue(category: EntityCategory, original: string): string {
  switch (category) {
    case 'EMAIL': {
      const atIdx = original.indexOf('@');
      if (atIdx <= 0) return '***';
      const local = original.slice(0, atIdx);
      const domain = original.slice(atIdx);
      const visible = local.length > 1 ? local[0] : '*';
      return `${visible}***${domain}`;
    }
    case 'PHONE': {
      const totalDigits = original.replace(/\D/g, '').length;
      let digitsSeen = 0;
      const keepStart = Math.max(0, totalDigits - 4);
      let out = '';
      for (const ch of original) {
        if (/\d/.test(ch)) {
          out += digitsSeen >= keepStart ? ch : '*';
          digitsSeen++;
        } else {
          out += ch;
        }
      }
      return out;
    }
    case 'CREDIT_CARD': {
      const totalDigits = stripSeparators(original).length;
      const keepStart = Math.max(0, totalDigits - 4);
      let digitsSeen = 0;
      let out = '';
      for (const ch of original) {
        if (/\d/.test(ch)) {
          out += digitsSeen >= keepStart ? ch : '*';
          digitsSeen++;
        } else {
          out += ch;
        }
      }
      return out;
    }
    case 'AADHAAR': {
      const totalDigits = stripSeparators(original).length;
      const keepStart = Math.max(0, totalDigits - 4);
      let digitsSeen = 0;
      let out = '';
      for (const ch of original) {
        if (/\d/.test(ch)) {
          out += digitsSeen >= keepStart ? ch : 'X';
          digitsSeen++;
        } else {
          out += ch;
        }
      }
      return out;
    }
    case 'PAN': {
      if (original.length !== 10) return '**********';
      return `${original.slice(0, 2)}******${original.slice(8)}`;
    }
    case 'IP_ADDRESS': {
      if (original.includes('.')) {
        const octets = original.split('.');
        if (octets.length === 4) {
          return `${octets[0]}.${octets[1]}.***.***`;
        }
      }
      const colonParts = original.split(':');
      if (colonParts.length >= 2) {
        return `${colonParts.slice(0, 2).join(':')}:****:****`;
      }
      return '[IP_MASKED]';
    }
    case 'CUSTOM': {
      if (original.length <= 2) return '***';
      return `${original[0]}${'*'.repeat(Math.min(6, original.length - 1))}`;
    }
  }
}

export interface RedactOptions {
  ignoredIds?: Set<string>;
  seedForwardMap?: Map<string, string>;
}

/**
 * Redacts detected PII spans using Full Mask, Partial Mask, or Consistent Map-based
 * Pseudonymization. Any ignored (whitelisted) detection passes through unchanged.
 */
export function redactText(
  text: string,
  detections: Detection[],
  mode: RedactionMode,
  options: RedactOptions = {},
): RedactionResult {
  const ignoredIds = options.ignoredIds ?? new Set<string>();
  const tokenMap = new Map<string, string>(options.seedForwardMap ?? []);
  const reverseMap = new Map<string, string>();
  const categoryCounters: Record<EntityCategory, number> = emptyCounts();
  const occurrenceCounts = new Map<string, number>();
  const tokenCategories = new Map<string, EntityCategory>();

  for (const [original, token] of tokenMap.entries()) {
    reverseMap.set(token, original);
    const prefix = token.split('_')[0];
    const matchCategory = (Object.keys(CATEGORY_META) as EntityCategory[]).find(
      (cat) => CATEGORY_META[cat].tokenPrefix === prefix,
    );
    if (matchCategory) {
      tokenCategories.set(token, matchCategory);
      const numericSuffix = Number(token.slice(prefix.length + 1));
      if (!Number.isNaN(numericSuffix)) {
        categoryCounters[matchCategory] = Math.max(categoryCounters[matchCategory], numericSuffix);
      }
    }
  }

  let output = '';
  let cursor = 0;
  let activeCount = 0;
  let ignoredCount = 0;
  const activeCounts = emptyCounts();
  const spans: RedactedSpan[] = [];

  for (const detection of detections) {
    if (detection.start < cursor) {
      // Defensive guard in case unsorted spans were ever passed directly
      continue;
    }

    output += text.slice(cursor, detection.start);
    const isIgnored = ignoredIds.has(detection.id);

    let replacement: string;
    if (isIgnored) {
      replacement = detection.value;
      ignoredCount += 1;
    } else {
      activeCount += 1;
      activeCounts[detection.category] += 1;

      if (mode === 'FULL_MASK') {
        replacement = getFullMaskToken(detection.category);
      } else if (mode === 'PARTIAL_MASK') {
        replacement = getPartialMaskValue(detection.category, detection.value);
      } else {
        let token = tokenMap.get(detection.value);
        if (!token) {
          categoryCounters[detection.category] += 1;
          const idxStr = String(categoryCounters[detection.category]).padStart(2, '0');
          const prefix = CATEGORY_META[detection.category].tokenPrefix;
          token = `${prefix}_${idxStr}`;
          while (reverseMap.has(token)) {
            categoryCounters[detection.category] += 1;
            const nextStr = String(categoryCounters[detection.category]).padStart(2, '0');
            token = `${prefix}_${nextStr}`;
          }
          tokenMap.set(detection.value, token);
          reverseMap.set(token, detection.value);
          tokenCategories.set(token, detection.category);
        }
        occurrenceCounts.set(token, (occurrenceCounts.get(token) ?? 0) + 1);
        replacement = token;
      }
    }

    const outStart = output.length;
    output += replacement;
    const outEnd = output.length;

    spans.push({
      detectionId: detection.id,
      category: detection.category,
      original: detection.value,
      replacement,
      origStart: detection.start,
      origEnd: detection.end,
      outStart,
      outEnd,
      ignored: isIgnored,
    });

    cursor = detection.end;
  }

  output += text.slice(cursor);

  const vaultEntries: VaultEntry[] = [];
  for (const [token, original] of reverseMap.entries()) {
    const category = tokenCategories.get(token) ?? 'CUSTOM';
    vaultEntries.push({
      token,
      original,
      category,
      occurrences: occurrenceCounts.get(token) ?? 0,
    });
  }

  return {
    sanitizedText: output,
    activeCount,
    ignoredCount,
    activeCounts,
    tokenMap,
    reverseMap,
    vaultEntries,
    spans,
  };
}

/**
 * Restores pseudonymized tokens back to their original values in a single O(N) pass
 * using the local in-memory `token -> original` Map.
 */
export function rehydrateText(
  sanitizedText: string,
  reverseMap: Map<string, string>,
): { rehydratedText: string; restoredCount: number; unknownTokens: string[] } {
  if (!sanitizedText) {
    return { rehydratedText: '', restoredCount: 0, unknownTokens: [] };
  }

  const tokenRegex = /\b(?:EMAIL|PHONE|CARD|PAN|AADHAAR|IP|CUSTOM)_\d{2,}\b/g;
  let restoredCount = 0;
  const unknownSet = new Set<string>();

  const rehydratedText = sanitizedText.replace(tokenRegex, (token) => {
    const original = reverseMap.get(token);
    if (original !== undefined) {
      restoredCount += 1;
      return original;
    }
    unknownSet.add(token);
    return token;
  });

  return {
    rehydratedText,
    restoredCount,
    unknownTokens: Array.from(unknownSet),
  };
}

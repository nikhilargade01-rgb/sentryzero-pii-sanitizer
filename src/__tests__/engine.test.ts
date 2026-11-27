import { describe, expect, it } from 'vitest';
import {
  computeLuhnCheckDigit,
  computeVerhoeffCheckDigit,
  isValidAadhaar,
  isValidIndianPan,
  isValidIpv4,
  isValidIpv6,
  isValidLuhn,
  isValidVerhoeff,
} from '../engine/validators';
import { resolveOverlaps, scanText } from '../engine/detector';
import { redactText, rehydrateText } from '../engine/redactor';
import { parseCsv, serializeCsv } from '../engine/csvParser';
import {
  generateDecoyOrder16,
  generateDecoyRef12,
  generateSampleDataset,
  generateSyntheticAadhaar,
  generateSyntheticCard,
  generateSyntheticPan,
} from '../engine/sampleGenerator';
import { buildAuditCertificate, calculateRiskScore, computeSha256 } from '../engine/audit';
import { PRESET_CATEGORIES } from '../engine/detector';

describe('Mathematical Checksum Validators', () => {
  it('Luhn passes valid synthetic cards and rejects random 16-digit order IDs', () => {
    for (let i = 0; i < 15; i++) {
      const validCard = generateSyntheticCard(i % 2 === 0 ? 'visa' : 'mc', i % 3 === 0);
      expect(isValidLuhn(validCard)).toBe(true);

      const decoyOrder = generateDecoyOrder16(i % 2 === 0);
      expect(isValidLuhn(decoyOrder)).toBe(false);
    }

    // Known structural Luhn check
    const base15 = '453201511283036';
    const check = computeLuhnCheckDigit(base15);
    expect(isValidLuhn(`${base15}${check}`)).toBe(true);
    expect(isValidLuhn(`${base15}${(check + 1) % 10}`)).toBe(false);
    expect(isValidLuhn('0000000000000000')).toBe(false);
  });

  it('Verhoeff D5 passes dynamically generated valid 12-digit checksums and rejects invalid ones', () => {
    for (let i = 0; i < 20; i++) {
      const aadhaar = generateSyntheticAadhaar(i % 2 === 0 ? ' ' : '-');
      expect(isValidVerhoeff(aadhaar)).toBe(true);
      expect(isValidAadhaar(aadhaar)).toBe(true);

      // Single-digit corruption must always fail Verhoeff D5
      const raw = aadhaar.replace(/[\s-]/g, '');
      const pos = i % 12;
      const flippedDigit = String((Number(raw[pos]) + 3) % 10);
      const corrupted = raw.slice(0, pos) + flippedDigit + raw.slice(pos + 1);
      expect(isValidVerhoeff(corrupted)).toBe(false);
      expect(isValidAadhaar(corrupted)).toBe(false);

      // Adjacent transposition (where two digits differ) must always fail Verhoeff D5
      for (let j = 0; j < 11; j++) {
        if (raw[j] !== raw[j + 1]) {
          const transposed =
            raw.slice(0, j) + raw[j + 1] + raw[j] + raw.slice(j + 2);
          expect(isValidVerhoeff(transposed)).toBe(false);
          break;
        }
      }

      const decoyRef = generateDecoyRef12();
      expect(isValidAadhaar(decoyRef)).toBe(false);
    }

    // Dynamic base checksum verification
    const base = '23456789012';
    const check = computeVerhoeffCheckDigit(base);
    expect(isValidVerhoeff(base + String(check))).toBe(true);
  });

  it('Indian PAN validator enforces strict 4th-character entity codes', () => {
    const validChars = ['P', 'C', 'H', 'F', 'A', 'T', 'B', 'L', 'J', 'G'] as const;
    for (const ch of validChars) {
      const pan = generateSyntheticPan(ch);
      expect(isValidIndianPan(pan)).toBe(true);
    }

    const invalidChars = ['D', 'E', 'I', 'K', 'M', 'N', 'O', 'Q', 'R', 'S', 'U', 'V', 'W', 'X', 'Y', 'Z'];
    for (const ch of invalidChars) {
      expect(isValidIndianPan(`ABC${ch}E1234F`)).toBe(false);
    }

    expect(isValidIndianPan('ABCD12345F')).toBe(false);
  });

  it('IPv4 and IPv6 validators accept valid addresses and reject malformed strings', () => {
    expect(isValidIpv4('192.168.1.1')).toBe(true);
    expect(isValidIpv4('255.255.255.0')).toBe(true);
    expect(isValidIpv4('256.10.0.1')).toBe(false);
    expect(isValidIpv4('192.168.01.1')).toBe(false);

    expect(isValidIpv6('2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toBe(true);
    expect(isValidIpv6('2001:db8:42::109')).toBe(true);
    expect(isValidIpv6('::1')).toBe(true);
    expect(isValidIpv6('14:30:00')).toBe(false);
  });
});

describe('Detector & Overlap Resolver', () => {
  it('resolves adjacent, overlapping, and nested tokens cleanly without index corruption', () => {
    const resolved = resolveOverlaps([
      { id: 'low_prefix', category: 'PHONE', value: '123456789012', start: 8, end: 20, priority: 70 },
      { id: 'high_card', category: 'CREDIT_CARD', value: '4532123456789012', start: 10, end: 26, priority: 100 },
      { id: 'adjacent_email', category: 'EMAIL', value: 'a@b.co', start: 26, end: 32, priority: 85 },
      { id: 'nested_ip', category: 'IP_ADDRESS', value: '1.2.3.4', start: 12, end: 19, priority: 75 },
    ]);

    expect(resolved.map((d) => d.id)).toEqual(['high_card', 'adjacent_email']);
    expect(resolved[0].end).toBeLessThanOrEqual(resolved[1].start);
  });

  it('detects valid PII while preserving non-Luhn and non-Verhoeff decoys', () => {
    const card = generateSyntheticCard('visa', true);
    const decoyOrder = generateDecoyOrder16(false);
    const aadhaar = generateSyntheticAadhaar(' ');
    const decoyRef = generateDecoyRef12();
    const pan = generateSyntheticPan('P');
    const decoyPan = 'ORDXE1234Z';

    const input = [
      `Email: dev.ops@sentry.example`,
      `Phone: +91 98765 43210`,
      `Card: ${card}`,
      `Order: ${decoyOrder}`,
      `Aadhaar: ${aadhaar}`,
      `Ref: ${decoyRef}`,
      `PAN: ${pan}`,
      `Code: ${decoyPan}`,
      `IP: 10.20.30.40`,
    ].join(' | ');

    const scan = scanText(input);
    expect(scan.counts.EMAIL).toBe(1);
    expect(scan.counts.PHONE).toBe(1);
    expect(scan.counts.CREDIT_CARD).toBe(1);
    expect(scan.counts.AADHAAR).toBe(1);
    expect(scan.counts.PAN).toBe(1);
    expect(scan.counts.IP_ADDRESS).toBe(1);
    expect(scan.decoys.length).toBeGreaterThanOrEqual(3);

    const redaction = redactText(input, scan.detections, 'FULL_MASK');
    expect(redaction.sanitizedText).toContain(decoyOrder);
    expect(redaction.sanitizedText).toContain(decoyRef);
    expect(redaction.sanitizedText).toContain(decoyPan);
    expect(redaction.sanitizedText).not.toContain(card);
    expect(redaction.sanitizedText).not.toContain(aadhaar);
    expect(redaction.sanitizedText).not.toContain(pan);
  });

  it('does not slice a 12-digit Aadhaar match out of a 16-digit non-Luhn hyphenated order ID', () => {
    const validAadhaarPrefix = generateSyntheticAadhaar('-');
    // Construct a 16-digit hyphenated order ID whose first 12 digits ARE Verhoeff valid, but full 16 digits fail Luhn
    let suffix = '1111';
    if (isValidLuhn(`${validAadhaarPrefix}-${suffix}`)) {
      suffix = '1112';
    }
    const orderId = `ORD-${validAadhaarPrefix}-${suffix}`;
    const scan = scanText(`Tracking ref: ${orderId}`);
    expect(scan.counts.AADHAAR).toBe(0);
    expect(scan.counts.CREDIT_CARD).toBe(0);
    expect(scan.decoys.some((d) => d.candidateType === 'CREDIT_CARD')).toBe(true);
  });

  it('supports custom keyword & regex rules and respects whitelisted spans', () => {
    const text = 'Deploy Project-Aurora for alice@example.com and Project-Aurora backup';
    const scan = scanText(text, {
      customRules: [{ id: 'r1', pattern: 'Project-Aurora', isRegex: false }],
    });

    expect(scan.counts.CUSTOM).toBe(2);
    expect(scan.counts.EMAIL).toBe(1);

    const firstCustom = scan.detections.find((d) => d.category === 'CUSTOM')!;
    const result = redactText(text, scan.detections, 'FULL_MASK', {
      ignoredIds: new Set([firstCustom.id]),
    });

    expect(result.ignoredCount).toBe(1);
    expect(result.activeCount).toBe(2);
    expect(result.sanitizedText).toBe(
      'Deploy Project-Aurora for [EMAIL_REDACTED] and [CUSTOM_REDACTED] backup',
    );
  });
});

describe('Redaction Modes & Offline Re-Hydrator', () => {
  it('maps identical entities to the same deterministic token and restores exact original string', () => {
    const card = generateSyntheticCard('visa', false);
    const pan = generateSyntheticPan('C');
    const original =
      `Ticket for alice@acme.example (cc: ${card}) escalated by bob@acme.example. ` +
      `Reply to alice@acme.example with PAN ${pan}.`;

    const scan = scanText(original);
    const pseudo = redactText(original, scan.detections, 'PSEUDONYMIZE');

    expect(pseudo.sanitizedText).toBe(
      `Ticket for EMAIL_01 (cc: CARD_01) escalated by EMAIL_02. ` +
        `Reply to EMAIL_01 with PAN PAN_01.`,
    );
    expect(pseudo.reverseMap.get('EMAIL_01')).toBe('alice@acme.example');
    expect(pseudo.reverseMap.get('EMAIL_02')).toBe('bob@acme.example');
    expect(pseudo.reverseMap.get('CARD_01')).toBe(card);
    expect(pseudo.reverseMap.get('PAN_01')).toBe(pan);

    const restored = rehydrateText(pseudo.sanitizedText, pseudo.reverseMap);
    expect(restored.rehydratedText).toBe(original);
    expect(restored.restoredCount).toBe(5);
    expect(restored.unknownTokens).toEqual([]);
  });

  it('supports Partial Mask and Full Mask modes without losing surrounding structure', () => {
    const card = generateSyntheticCard('visa', true);
    const aadhaar = generateSyntheticAadhaar(' ');
    const text = `alice@domain.example | ${card} | ${aadhaar}`;
    const scan = scanText(text);

    const partial = redactText(text, scan.detections, 'PARTIAL_MASK');
    expect(partial.sanitizedText).toContain('a***@domain.example');
    expect(partial.sanitizedText).toContain(card.slice(-4));
    expect(partial.sanitizedText).toContain(`XXXX XXXX ${aadhaar.slice(-4)}`);

    const full = redactText(text, scan.detections, 'FULL_MASK');
    expect(full.sanitizedText).toBe('[EMAIL_REDACTED] | [CARD_REDACTED] | [AADHAAR_REDACTED]');
  });
});

describe('RFC-4180 CSV Parser & Runtime Sample Generator', () => {
  it('parses and serializes quoted commas, escaped quotes, and embedded line breaks', () => {
    const headers = ['ID', 'Name', 'Notes'];
    const rows = [
      ['101', 'Sharma, "Aarav"', 'Line 1\nLine 2, with comma'],
      ['102', 'Plain Name', 'Normal note'],
    ];

    const serialized = serializeCsv(headers, rows);
    const parsed = parseCsv(serialized);
    expect(parsed.headers).toEqual(headers);
    expect(parsed.rows).toEqual(rows);
  });

  it('dynamically generates all 3 sample datasets with valid PII and preserved decoys', () => {
    const support = generateSampleDataset('support');
    const hr = generateSampleDataset('hr');
    const csv = generateSampleDataset('csv');

    for (const sample of [support, hr, csv]) {
      const scan = scanText(sample.content);
      expect(scan.detections.length).toBeGreaterThanOrEqual(4);
      expect(scan.decoys.length).toBeGreaterThanOrEqual(2);
      expect(calculateRiskScore(scan.detections)).toBeGreaterThan(50);
    }

    const parsedCsv = parseCsv(csv.content);
    expect(parsedCsv.headers).toContain('Order_ID');
    expect(parsedCsv.rows.length).toBe(3);
  });

  it('computes SHA-256 digests locally, enforces compliance presets, and builds audit certificates', async () => {
    const input = 'Contact dev@corp.example with PAN ABCPE1234F and card ' + generateSyntheticCard('visa', false);
    const dpdpScan = scanText(input, { enabledCategories: PRESET_CATEGORIES.INDIA_DPDP });
    expect(dpdpScan.counts.EMAIL).toBe(1);
    expect(dpdpScan.counts.PAN).toBe(1);
    expect(dpdpScan.counts.CREDIT_CARD).toBe(0);

    const pciScan = scanText(input, { enabledCategories: PRESET_CATEGORIES.PCI_DSS });
    expect(pciScan.counts.CREDIT_CARD).toBe(1);
    expect(pciScan.counts.PAN).toBe(0);

    const redaction = redactText(input, pciScan.detections, 'PSEUDONYMIZE');
    const inHash = await computeSha256(input);
    const outHash = await computeSha256(redaction.sanitizedText);
    expect(inHash).toMatch(/^[0-9a-f]{64}$/);
    expect(outHash).toMatch(/^[0-9a-f]{64}$/);
    expect(inHash).not.toBe(outHash);

    const cert = buildAuditCertificate({
      compliancePreset: 'PCI_DSS',
      redactionMode: 'PSEUDONYMIZE',
      preRiskScore: calculateRiskScore(pciScan.detections),
      activeCounts: redaction.activeCounts,
      redactedEntities: redaction.activeCount,
      whitelistedEntities: redaction.ignoredCount,
      decoys: pciScan.decoys,
      inputHash: inHash,
      outputHash: outHash,
      outboundBytesSent: 0,
      externalRequests: 0,
    });
    expect(cert.json.postSanitizationRiskScore).toBe(0);
    expect(cert.json.networkAttestation.cspPolicy).toBe("connect-src 'none'");
    expect(cert.text).toContain(inHash);
    expect(cert.text).toContain(outHash);
  });
});

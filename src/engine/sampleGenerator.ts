import {
  computeLuhnCheckDigit,
  computeVerhoeffCheckDigit,
  isValidLuhn,
  isValidVerhoeff,
  PAN_ENTITY_TYPES,
} from './validators';
import { serializeCsv } from './csvParser';

export type SampleDatasetId = 'support' | 'hr' | 'csv';

export interface SampleDataset {
  id: SampleDatasetId;
  label: string;
  badge: string;
  isCsv: boolean;
  description: string;
  suggestedCustomRule: string;
  content: string;
}

function randomInt(min: number, max: number): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return min + (arr[0] % (max - min + 1));
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDigits(count: number): string {
  let out = '';
  for (let i = 0; i < count; i++) {
    out += String(randomInt(0, 9));
  }
  return out;
}

function randomLetters(count: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < count; i++) {
    out += alphabet[randomInt(0, alphabet.length - 1)];
  }
  return out;
}

export function generateSyntheticCard(brand: 'visa' | 'mc' | 'rupay' = 'visa', spaced = true): string {
  const prefixes = {
    visa: '4532',
    mc: '5412',
    rupay: '6521',
  };
  const base15 = prefixes[brand] + randomDigits(11);
  const check = computeLuhnCheckDigit(base15);
  const full = base15 + String(check);
  if (!spaced) return full;
  return `${full.slice(0, 4)}-${full.slice(4, 8)}-${full.slice(8, 12)}-${full.slice(12, 16)}`;
}

export function generateDecoyOrder16(spaced = false): string {
  let candidate = `49${randomDigits(14)}`;
  if (isValidLuhn(candidate)) {
    const lastDigit = Number(candidate[15]);
    candidate = candidate.slice(0, 15) + String((lastDigit + 1) % 10);
  }
  if (!spaced) return candidate;
  return `${candidate.slice(0, 4)}-${candidate.slice(4, 8)}-${candidate.slice(8, 12)}-${candidate.slice(12, 16)}`;
}

export function generateSyntheticAadhaar(separator: ' ' | '-' | '' = ' '): string {
  const firstDigit = String(randomInt(2, 9));
  const base11 = firstDigit + randomDigits(10);
  const check = computeVerhoeffCheckDigit(base11);
  const full = base11 + String(check);
  if (!separator) return full;
  return `${full.slice(0, 4)}${separator}${full.slice(4, 8)}${separator}${full.slice(8, 12)}`;
}

export function generateDecoyRef12(): string {
  let candidate = `2026${randomDigits(8)}`;
  if (isValidVerhoeff(candidate)) {
    const lastDigit = Number(candidate[11]);
    candidate = candidate.slice(0, 11) + String((lastDigit + 1) % 10);
  }
  return candidate;
}

export function generateSyntheticPan(entityChar: keyof typeof PAN_ENTITY_TYPES = 'P'): string {
  return `${randomLetters(3)}${entityChar}${randomLetters(1)}${randomDigits(4)}${randomLetters(1)}`;
}

export function generateDecoyPan(): string {
  const invalidChars = ['X', 'Z', 'Q', 'D', 'K', 'M'];
  const badChar = invalidChars[randomInt(0, invalidChars.length - 1)];
  return `${randomLetters(3)}${badChar}${randomLetters(1)}${randomDigits(4)}${randomLetters(1)}`;
}

/**
 * Generates fresh runtime synthetic datasets mixing real-pattern checksummed PII
 * with non-Luhn 16-digit order IDs and non-Verhoeff 12-digit reference IDs.
 */
export function generateSampleDataset(id: SampleDatasetId): SampleDataset {
  const visaCard = generateSyntheticCard('visa', true);
  const mcCard = generateSyntheticCard('mc', false);
  const decoyOrderA = generateDecoyOrder16(false);
  const decoyOrderB = generateDecoyOrder16(true);
  const aadhaarPrimary = generateSyntheticAadhaar(' ');
  const aadhaarSecondary = generateSyntheticAadhaar('-');
  const decoyRefA = generateDecoyRef12();
  const decoyRefB = generateDecoyRef12();
  const panIndividual = generateSyntheticPan('P');
  const panCompany = generateSyntheticPan('C');
  const decoyCode = generateDecoyPan();

  if (id === 'support') {
    const content = [
      `[2026-11-27T06:42:18Z] INCIDENT #SZ-4091 — Payment Gateway & KYC Escalation`,
      `Reporter: ananya.mehta@finvault.example (Secondary contact: ananya.mehta@finvault.example)`,
      `Escalation Lead: rohan.kapoor@finvault.example | Phone: +91 98204 71530 | Backup: (415) 555-0194`,
      ``,
      `Trace Payload:`,
      `  • Verified Card Charged: ${visaCard} (Auth Status: 200 OK)`,
      `  • Backup Settlement Card: ${mcCard}`,
      `  • Merchant Order_ID (Non-Luhn Decoy): ${decoyOrderA}`,
      `  • Warehouse Tracking Ref (Non-Luhn Decoy): ORD-${decoyOrderB}`,
      `  • Customer PAN: ${panIndividual} | Corporate PAN: ${panCompany}`,
      `  • Internal Routing Code (Invalid PAN Decoy): ${decoyCode}`,
      `  • Client Source IP: 203.0.113.42 | Edge Node IPv6: 2001:0db8:85a3:0000:0000:8a2e:0370:7334`,
      `  • Correlation Trace ID (Non-Verhoeff 12-digit Decoy): ${decoyRefA}`,
      `  • Secret Codename: Project-Obsidian-Vault`,
      ``,
      `Follow-up Note: Please dispatch credit note to ananya.mehta@finvault.example and confirm on +91 98204 71530.`,
    ].join('\n');

    return {
      id: 'support',
      label: 'Support & Payment Log',
      badge: 'Luhn + IP + Repeated Email',
      isCsv: false,
      description:
        'Incident trace mixing valid Luhn cards, PANs, repeated emails, and decoy 16-digit order IDs.',
      suggestedCustomRule: 'Project-Obsidian-Vault',
      content,
    };
  }

  if (id === 'hr') {
    const content = [
      `CANDIDATE KYC & ONBOARDING DOSSIER — CONFIDENTIAL`,
      `==================================================`,
      `Candidate Name: Vikramaditya Rao`,
      `Primary Email: vikram.rao@protonmail.example`,
      `Personal Mobile: +91-98765-43210 | Alternate: 98112 64095`,
      `HRMS Applicant Reference (Non-Verhoeff Decoy): ${decoyRefB}`,
      `Background Check Batch (Non-Luhn 16-digit Decoy): ${decoyOrderA}`,
      ``,
      `Statutory Verification:`,
      `  - Aadhaar Number (Verhoeff D5 Valid): ${aadhaarPrimary}`,
      `  - Co-Applicant Aadhaar (Verhoeff D5 Valid): ${aadhaarSecondary}`,
      `  - Permanent Account Number (PAN): ${panIndividual}`,
      `  - Internal Badge Token (Invalid 4th-char Decoy): ${decoyCode}`,
      `  - Home Router IP (Onboarding Portal): 198.51.100.77`,
      ``,
      `Signed Declaration: I, Vikramaditya Rao (vikram.rao@protonmail.example), authorize verification`,
      `strictly under Project-Obsidian-Vault zero-retention onboarding policy.`,
    ].join('\n');

    return {
      id: 'hr',
      label: 'HR Resume & KYC',
      badge: 'Verhoeff D5 + PAN + DPDP',
      isCsv: false,
      description:
        'Candidate onboarding packet with Verhoeff-verified Aadhaar, PAN, and non-Verhoeff HRMS decoys.',
      suggestedCustomRule: 'Vikramaditya Rao',
      content,
    };
  }

  const csvHeaders = [
    'Record_ID',
    'Patient_Name',
    'Email',
    'Phone',
    'Aadhaar_KYC',
    'Card_On_File',
    'Order_ID',
    'Client_IP',
    'Clinical_Notes',
  ];

  const csvRows = [
    [
      decoyRefA,
      'Sharma, Aarav',
      'aarav.sharma@medcare.example',
      '+91 98201 44512',
      aadhaarPrimary,
      visaCard,
      decoyOrderA,
      '192.0.2.18',
      `Follow-up scheduled with aarav.sharma@medcare.example.\nSecondary contact +91 98201 44512; ward ref ${decoyRefB}.`,
    ],
    [
      decoyRefB,
      'Nair, Meera',
      'meera.nair@clinic.example',
      '(415) 555-0188',
      aadhaarSecondary,
      mcCard,
      decoyOrderB,
      '2001:db8:42::109',
      `Billing verified on PAN ${panIndividual}; ignore non-PAN token ${decoyCode} and order ${decoyOrderA}.`,
    ],
    [
      '990122334456', // check below: let's ensure this is also generated dynamically!
      'Desai, Kabir',
      'kabir.desai@healthnet.example',
      '98450-11223',
      generateSyntheticAadhaar(' '),
      generateSyntheticCard('rupay', true),
      generateDecoyOrder16(false),
      '198.51.100.204',
      `Telehealth portal login from 198.51.100.204; copy lab report to aarav.sharma@medcare.example.`,
    ],
  ];
  csvRows[2][0] = generateDecoyRef12();

  const content = serializeCsv(csvHeaders, csvRows);

  return {
    id: 'csv',
    label: 'Clinical & Audit CSV',
    badge: 'RFC-4180 + Quoted Newlines',
    isCsv: true,
    description:
      'Multi-column clinical & billing CSV featuring quoted commas, embedded line breaks, and decoy Order_IDs.',
    suggestedCustomRule: 'medcare.example',
    content,
  };
}

export type EntityCategory =
  | 'EMAIL'
  | 'PHONE'
  | 'CREDIT_CARD'
  | 'PAN'
  | 'AADHAAR'
  | 'IP_ADDRESS'
  | 'CUSTOM';

export type RedactionMode = 'FULL_MASK' | 'PARTIAL_MASK' | 'PSEUDONYMIZE';

export type CompliancePreset = 'ALL' | 'INDIA_DPDP' | 'PCI_DSS' | 'GDPR';

export interface CustomRule {
  id: string;
  pattern: string;
  isRegex: boolean;
  caseSensitive?: boolean;
}

export interface Detection {
  id: string;
  category: EntityCategory;
  value: string;
  start: number;
  end: number;
  priority: number;
  subtype?: string;
  confidenceNote?: string;
}

export interface PreservedDecoy {
  id: string;
  candidateType: 'CREDIT_CARD' | 'AADHAAR' | 'PAN';
  value: string;
  start: number;
  end: number;
  reason: string;
}

export interface ScanResult {
  detections: Detection[];
  decoys: PreservedDecoy[];
  counts: Record<EntityCategory, number>;
  ruleErrors: Record<string, string>;
}

export interface VaultEntry {
  token: string;
  original: string;
  category: EntityCategory;
  occurrences: number;
}

export interface RedactedSpan {
  detectionId: string;
  category: EntityCategory;
  original: string;
  replacement: string;
  origStart: number;
  origEnd: number;
  outStart: number;
  outEnd: number;
  ignored: boolean;
}

export interface RedactionResult {
  sanitizedText: string;
  activeCount: number;
  ignoredCount: number;
  activeCounts: Record<EntityCategory, number>;
  tokenMap: Map<string, string>;
  reverseMap: Map<string, string>;
  vaultEntries: VaultEntry[];
  spans: RedactedSpan[];
}

export interface CsvParseResult {
  headers: string[];
  rows: string[][];
}

export interface PromptLogEntry {
  id: string;
  timestamp: string;
  author: string;
  stage: string;
  prompt: string;
  outcome: string;
}

export interface CategoryMeta {
  category: EntityCategory;
  label: string;
  shortLabel: string;
  tokenPrefix: string;
  color: string;
  bgTint: string;
  borderTint: string;
  weight: number;
}

export const CATEGORY_META: Record<EntityCategory, CategoryMeta> = {
  EMAIL: {
    category: 'EMAIL',
    label: 'Email Address',
    shortLabel: 'Email',
    tokenPrefix: 'EMAIL',
    color: '#3B82F6',
    bgTint: 'rgba(59, 130, 246, 0.14)',
    borderTint: 'rgba(59, 130, 246, 0.45)',
    weight: 14,
  },
  PHONE: {
    category: 'PHONE',
    label: 'Phone Number',
    shortLabel: 'Phone',
    tokenPrefix: 'PHONE',
    color: '#F59E0B',
    bgTint: 'rgba(245, 158, 11, 0.14)',
    borderTint: 'rgba(245, 158, 11, 0.45)',
    weight: 14,
  },
  CREDIT_CARD: {
    category: 'CREDIT_CARD',
    label: 'Credit Card (Luhn)',
    shortLabel: 'Card',
    tokenPrefix: 'CARD',
    color: '#FF3B5C',
    bgTint: 'rgba(255, 59, 92, 0.15)',
    borderTint: 'rgba(255, 59, 92, 0.5)',
    weight: 30,
  },
  PAN: {
    category: 'PAN',
    label: 'Indian PAN',
    shortLabel: 'PAN',
    tokenPrefix: 'PAN',
    color: '#A855F7',
    bgTint: 'rgba(168, 85, 247, 0.15)',
    borderTint: 'rgba(168, 85, 247, 0.48)',
    weight: 26,
  },
  AADHAAR: {
    category: 'AADHAAR',
    label: 'Aadhaar (Verhoeff)',
    shortLabel: 'Aadhaar',
    tokenPrefix: 'AADHAAR',
    color: '#A855F7',
    bgTint: 'rgba(168, 85, 247, 0.15)',
    borderTint: 'rgba(168, 85, 247, 0.48)',
    weight: 30,
  },
  IP_ADDRESS: {
    category: 'IP_ADDRESS',
    label: 'IPv4 / IPv6',
    shortLabel: 'IP Addr',
    tokenPrefix: 'IP',
    color: '#14B8A6',
    bgTint: 'rgba(20, 184, 166, 0.15)',
    borderTint: 'rgba(20, 184, 166, 0.48)',
    weight: 12,
  },
  CUSTOM: {
    category: 'CUSTOM',
    label: 'Custom Rule',
    shortLabel: 'Custom',
    tokenPrefix: 'CUSTOM',
    color: '#EC4899',
    bgTint: 'rgba(236, 72, 153, 0.15)',
    borderTint: 'rgba(236, 72, 153, 0.48)',
    weight: 20,
  },
};

export const ALL_CATEGORIES: EntityCategory[] = [
  'EMAIL',
  'PHONE',
  'CREDIT_CARD',
  'PAN',
  'AADHAAR',
  'IP_ADDRESS',
  'CUSTOM',
];

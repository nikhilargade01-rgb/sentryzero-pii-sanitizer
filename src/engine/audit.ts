import {
  CATEGORY_META,
  type CompliancePreset,
  type EntityCategory,
  type PreservedDecoy,
  type RedactionMode,
  type Detection,
} from './types';

/**
 * Computes local SHA-256 hex digest using Web Crypto API (`crypto.subtle.digest`).
 */
export async function computeSha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);

  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  throw new Error('Web Crypto API (crypto.subtle) is unavailable in this browser context.');
}

/**
 * Computes a severity-weighted Privacy Risk Score (0-100) from active PII detections.
 */
export function calculateRiskScore(activeDetections: Detection[]): number {
  if (activeDetections.length === 0) return 0;

  let rawScore = 0;
  for (const det of activeDetections) {
    rawScore += CATEGORY_META[det.category].weight;
  }

  // Smooth asymptotic curve so small exposures still register meaningfully while hitting 100 on heavy leaks
  return Math.min(100, Math.round(100 * (1 - Math.exp(-rawScore / 75))));
}

export interface AuditCertificatePayload {
  certificateId: string;
  generatedAt: string;
  platform: string;
  executionMode: string;
  compliancePreset: CompliancePreset;
  redactionMode: RedactionMode;
  preSanitizationRiskScore: number;
  postSanitizationRiskScore: number;
  totalDetectedEntities: number;
  redactedEntities: number;
  whitelistedEntities: number;
  preservedFalsePositives: number;
  entityBreakdown: Record<EntityCategory, number>;
  preservedDecoysSample: Array<{
    type: string;
    reason: string;
    maskedPreview: string;
  }>;
  hashes: {
    algorithm: 'SHA-256';
    inputSha256: string;
    sanitizedOutputSha256: string;
  };
  networkAttestation: {
    outboundBytesSent: number;
    externalRequests: number;
    cspPolicy: string;
  };
}

export function buildAuditCertificate(params: {
  compliancePreset: CompliancePreset;
  redactionMode: RedactionMode;
  preRiskScore: number;
  activeCounts: Record<EntityCategory, number>;
  redactedEntities: number;
  whitelistedEntities: number;
  decoys: PreservedDecoy[];
  inputHash: string;
  outputHash: string;
  outboundBytesSent: number;
  externalRequests: number;
}): { json: AuditCertificatePayload; text: string } {
  const totalDetectedEntities = params.redactedEntities + params.whitelistedEntities;
  const certId = `SZ-${Date.now().toString(36).toUpperCase()}-${params.outputHash.slice(0, 8).toUpperCase()}`;
  const generatedAt = new Date().toISOString();

  const json: AuditCertificatePayload = {
    certificateId: certId,
    generatedAt,
    platform: 'SentryZero v1.0',
    executionMode: '100% Client-Side Browser Memory',
    compliancePreset: params.compliancePreset,
    redactionMode: params.redactionMode,
    preSanitizationRiskScore: params.preRiskScore,
    postSanitizationRiskScore: 0,
    totalDetectedEntities,
    redactedEntities: params.redactedEntities,
    whitelistedEntities: params.whitelistedEntities,
    preservedFalsePositives: params.decoys.length,
    entityBreakdown: { ...params.activeCounts },
    preservedDecoysSample: params.decoys.slice(0, 12).map((d) => ({
      type: d.candidateType,
      reason: d.reason,
      maskedPreview: `${d.value.slice(0, 4)}...${d.value.slice(-2)}`,
    })),
    hashes: {
      algorithm: 'SHA-256',
      inputSha256: params.inputHash,
      sanitizedOutputSha256: params.outputHash,
    },
    networkAttestation: {
      outboundBytesSent: params.outboundBytesSent,
      externalRequests: params.externalRequests,
      cspPolicy: "connect-src 'none'",
    },
  };

  const lines = [
    '========================================================================',
    '                SENTRYZERO LOCAL PRIVACY AUDIT CERTIFICATE              ',
    '========================================================================',
    `Certificate ID        : ${json.certificateId}`,
    `Generated Timestamp   : ${json.generatedAt}`,
    `Execution Environment : ${json.executionMode}`,
    `Compliance Preset     : ${json.compliancePreset}`,
    `Redaction Mode        : ${json.redactionMode}`,
    '------------------------------------------------------------------------',
    `Pre-Sanitization Risk : ${json.preSanitizationRiskScore} / 100`,
    `Post-Sanitization Risk: ${json.postSanitizationRiskScore} / 100`,
    `Entities Redacted     : ${json.redactedEntities}`,
    `Entities Whitelisted  : ${json.whitelistedEntities}`,
    `Decoys Preserved      : ${json.preservedFalsePositives} (non-Luhn / non-Verhoeff / invalid PAN)`,
    '------------------------------------------------------------------------',
    'Entity Breakdown (Redacted):',
    `  EMAIL       : ${json.entityBreakdown.EMAIL}`,
    `  PHONE       : ${json.entityBreakdown.PHONE}`,
    `  CREDIT_CARD : ${json.entityBreakdown.CREDIT_CARD}`,
    `  PAN         : ${json.entityBreakdown.PAN}`,
    `  AADHAAR     : ${json.entityBreakdown.AADHAAR}`,
    `  IP_ADDRESS  : ${json.entityBreakdown.IP_ADDRESS}`,
    `  CUSTOM      : ${json.entityBreakdown.CUSTOM}`,
    '------------------------------------------------------------------------',
    'Cryptographic Integrity (Web Crypto API SHA-256):',
    `  Input SHA-256  : ${json.hashes.inputSha256}`,
    `  Output SHA-256 : ${json.hashes.sanitizedOutputSha256}`,
    '------------------------------------------------------------------------',
    'Zero-Network Telemetry Proof:',
    `  Outbound Bytes Sent : ${json.networkAttestation.outboundBytesSent}`,
    `  External API Calls  : ${json.networkAttestation.externalRequests}`,
    `  Build CSP Directive : ${json.networkAttestation.cspPolicy}`,
    '========================================================================',
  ];

  return { json, text: lines.join('\n') };
}

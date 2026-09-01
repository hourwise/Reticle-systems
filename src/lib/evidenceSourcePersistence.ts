import {
  attachImageExtraction,
  attachTextExtraction,
  decodeNormalizedText,
  extractImageFactsForEvidence,
  extractHtmlFactsForEvidence,
  extractTextFactsForEvidence,
  attachHtmlExtraction,
} from '@evidence';
import type { EvidenceItem, ProjectSpec } from '@project-spec';
import {
  localEvidenceSourceStore,
  type EvidenceSourceStatus,
  type EvidenceSourceStore,
} from './evidenceSourceStore';

export interface RestoredEvidenceSources {
  textSources: Record<string, string>;
  statuses: Record<string, EvidenceSourceStatus>;
}

export interface LocalEvidenceReextractionResult {
  evidence: EvidenceItem;
  status: EvidenceSourceStatus;
  error?: string;
}

function requiresLocalSource(evidence: EvidenceItem): boolean {
  return Boolean(evidence.textFacts || evidence.imageFacts || evidence.htmlFacts);
}

/** Restore only ephemeral source projections; canonical ProjectSpec is not changed. */
export async function restoreLocalEvidenceSources(
  spec: ProjectSpec,
  store: EvidenceSourceStore = localEvidenceSourceStore
): Promise<RestoredEvidenceSources> {
  const entries = await Promise.all(
    spec.evidence.filter(requiresLocalSource).map(async (evidence) => {
      const result = await store.getEvidenceSource(evidence.hash).catch((error) => ({
        status: 'UNSUPPORTED' as const,
        error: error instanceof Error ? error.message : 'Evidence storage read failed.',
      }));
      if (
        result.status !== 'AVAILABLE' ||
        !result.source ||
        evidence.textFacts?.status !== 'EXTRACTED'
      ) {
        return { evidenceId: evidence.id, status: result.status, text: undefined };
      }
      try {
        return {
          evidenceId: evidence.id,
          status: 'AVAILABLE' as const,
          text: decodeNormalizedText(result.source.bytes),
        };
      } catch {
        return {
          evidenceId: evidence.id,
          status: 'CORRUPT' as const,
          text: undefined,
        };
      }
    })
  );

  return entries.reduce<RestoredEvidenceSources>(
    (restored, entry) => {
      restored.statuses[entry.evidenceId] = entry.status;
      if (entry.text !== undefined) restored.textSources[entry.evidenceId] = entry.text;
      return restored;
    },
    { textSources: {}, statuses: {} }
  );
}

/** Re-run the existing deterministic extractor from verified local source bytes. */
export async function reextractLocalEvidence(
  evidence: EvidenceItem,
  store: EvidenceSourceStore = localEvidenceSourceStore
): Promise<LocalEvidenceReextractionResult> {
  const result = await store.getEvidenceSource(evidence.hash).catch((error) => ({
    status: 'UNSUPPORTED' as const,
    error: error instanceof Error ? error.message : 'Evidence storage read failed.',
  }));
  if (result.status !== 'AVAILABLE' || !result.source) {
    return { evidence, status: result.status, error: result.error };
  }
  try {
    if (evidence.imageFacts) {
      const facts = await extractImageFactsForEvidence(evidence, result.source.bytes);
      return { evidence: attachImageExtraction(evidence, facts), status: 'AVAILABLE' };
    }
    if (evidence.htmlFacts) {
      const facts = await extractHtmlFactsForEvidence(evidence, result.source.bytes);
      return { evidence: attachHtmlExtraction(evidence, facts), status: 'AVAILABLE' };
    }
    if (evidence.textFacts) {
      const facts = await extractTextFactsForEvidence(
        evidence,
        result.source.bytes,
        evidence.textFacts.format
      );
      return { evidence: attachTextExtraction(evidence, facts), status: 'AVAILABLE' };
    }
    return {
      evidence,
      status: 'UNSUPPORTED',
      error: 'This evidence item has no deterministic extraction projection to re-run.',
    };
  } catch {
    return {
      evidence,
      status: 'CORRUPT',
      error: 'The local source could not be decoded or extracted safely.',
    };
  }
}

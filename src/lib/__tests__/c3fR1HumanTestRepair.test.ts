import { describe, expect, it } from 'vitest';
import { getNextQuestion, rebuildProjectFromAnswers } from '@question-engine';
import {
  attachImageExtraction,
  classifyEvidence,
  createEvidence,
  createWholeEvidenceCitation,
  hashBytes,
  promoteEvidenceToVisualDirection,
} from '@evidence';
import {
  canonicalDigest,
  createEmptyProjectSpec,
  parseProjectSpec,
  type ProjectSpec,
} from '@project-spec';
import { getProfileDefinition, profileQuestions } from '@profiles';
import { exportReticleContainer, importReticleContainer } from '@reticle-container';
import { createInMemoryEvidenceSourceStore } from '@/lib/evidenceSourceStore';

const WEBSITE_PURPOSE_LABELS = [
  'Share or present something',
  'Sell or offer something',
  'Help people do something',
  'Connect people',
  'Share information',
  'Promote a person, business or project',
];

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function projectStore(initial: ProjectSpec | null = null) {
  return {
    current: initial,
    async getProjectSpec() {
      return this.current;
    },
    async putProjectSpec(spec: ProjectSpec) {
      this.current = spec;
    },
  };
}

describe('C3F-R1 early profile divergence', () => {
  it('asks for a Game experience immediately after the project name', () => {
    const next = getNextQuestion(profileQuestions, { 'common.project-name': 'A game' }, 'GAME');

    expect(next?.id).toBe('game.experience');
    expect(next?.options?.map((option) => option.label)).toEqual([
      'Explore or discover',
      'Solve puzzles or problems',
      'Fight or compete',
      'Build or manage',
      'Survive or overcome challenges',
      'Tell or experience a story',
      'Race or move through challenges',
      'Play or cooperate with other people',
      'Something else',
    ]);
    expect(next?.options?.map((option) => option.label)).not.toEqual(
      expect.arrayContaining(WEBSITE_PURPOSE_LABELS)
    );
  });

  it('keeps Website and Mobile on their shared purpose question', () => {
    for (const profile of ['WEBSITE', 'MOBILE_APP'] as const) {
      const next = getNextQuestion(
        profileQuestions,
        { 'common.project-name': `A ${profile.toLowerCase()} project` },
        profile
      );
      expect(next?.id).toBe('common.primary-purpose');
      expect(next?.options?.map((option) => option.label)).toEqual(
        expect.arrayContaining(WEBSITE_PURPOSE_LABELS)
      );
    }
  });

  it('does not infer combat, multiplayer, or technology from Game experience', () => {
    const spec = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
      {
        'common.project-name': 'Combat-free story game',
        'common.audience': 'Anyone',
        'game.experience': 'combat',
      },
      'GAME',
      profileQuestions
    );

    expect(spec.project.summary).toBe('Make a game about: Fight or compete');
    expect(spec.goals.map((goal) => goal.text)).toContain('A game focused on Fight or compete.');
    expect(spec.requirements.some((item) => item.sourceIds.includes('game.combat'))).toBe(false);
    expect(spec.requirements.some((item) => item.sourceIds.includes('game.multiplayer'))).toBe(
      false
    );
    expect(spec.technologyDecisions).toEqual([]);
  });

  it('preserves an old Game purpose answer without treating it as new Game meaning', () => {
    const answers = {
      'common.project-name': 'Legacy game',
      'common.primary-purpose': 'tool-service',
      'common.audience': 'Anyone',
    };
    const spec = rebuildProjectFromAnswers(
      createEmptyProjectSpec({ name: 'Untitled project', type: 'GAME' }),
      answers,
      'GAME',
      profileQuestions
    );

    expect(spec.profile.answers['common.primary-purpose']).toBe('tool-service');
    expect(spec.project.summary).not.toContain('Help people do something');
    expect(getNextQuestion(profileQuestions, spec.profile.answers, 'GAME')?.id).toBe(
      'game.experience'
    );
    expect(parseProjectSpec(JSON.stringify(spec)).spec?.project.type).toBe('GAME');
  });

  it('removes the Website-shaped purpose from the Game shared-question contract', () => {
    expect(getProfileDefinition('GAME').sharedQuestionIds).not.toContain('common.primary-purpose');
    expect(getProfileDefinition('WEBSITE').sharedQuestionIds).toContain('common.primary-purpose');
    expect(getProfileDefinition('MOBILE_APP').sharedQuestionIds).toContain(
      'common.primary-purpose'
    );
  });

  it('round-trips an explicitly promoted image through the accepted .reticle container', async () => {
    const bytes = Uint8Array.from([17, 23, 42, 99, 128]);
    const hash = await hashBytes(asArrayBuffer(bytes));
    const source = createEvidence({
      type: 'IMAGE',
      source: 'human-reference.png',
      hash,
      metadata: { mimeType: 'image/png', size: bytes.byteLength },
    });
    const extracted = attachImageExtraction(source, {
      evidenceId: source.id,
      authority: 'EXTRACTED',
      extractorVersion: '1.0.0',
      sourceContentHash: hash,
      format: 'PNG',
      byteSize: bytes.byteLength,
      width: 2,
      height: 1,
      aspectRatio: { numerator: 2, denominator: 1 },
      palette: ['#183C40'],
      status: 'EXTRACTED',
      warnings: [],
    });
    const classified = classifyEvidence(extracted, 'LIKE', ['COMPOSITION']);
    const promotion = promoteEvidenceToVisualDirection(
      {
        ...createEmptyProjectSpec({ name: 'Portable reference', type: 'WEBSITE' }),
        evidence: [classified],
      },
      {
        target: 'VISUAL_DIRECTION_CANDIDATE',
        evidenceId: classified.id,
        citation: createWholeEvidenceCitation(classified),
        area: 'COMPOSITION',
        text: 'the colour scheme',
      }
    );
    expect(promotion.error).toBeNull();

    const sourceStore = createInMemoryEvidenceSourceStore();
    expect(
      (
        await sourceStore.putEvidenceSource(hash, bytes, {
          contentType: 'image/png',
          byteSize: bytes.byteLength,
        })
      ).status
    ).toBe('AVAILABLE');
    const exported = await exportReticleContainer(promotion.spec, sourceStore);
    expect(exported.status).toBe('COMPLETE');

    const importedStore = createInMemoryEvidenceSourceStore();
    const importedProject = projectStore();
    const imported = await importReticleContainer(exported.containerBytes!, {
      sourceStore: importedStore,
      projectStore: importedProject,
    });
    expect(imported.status).toBe('IMPORTED');
    expect(canonicalDigest(imported.projectSpec!)).toBe(canonicalDigest(promotion.spec));
    expect(imported.projectSpec?.visual.direction).toEqual(promotion.spec.visual.direction);
    expect(imported.projectSpec?.visual.direction[0]?.sourceCitations?.[0]).toEqual(
      promotion.spec.visual.direction[0]?.sourceCitations?.[0]
    );
    expect(imported.projectSpec?.evidence[0]?.relationships).toEqual(
      promotion.spec.evidence[0]?.relationships
    );
    expect(imported.projectSpec?.evidence[0]?.hash).toBe(hash);
    expect(imported.projectSpec?.evidence[0]?.classifications).toEqual(
      promotion.spec.evidence[0]?.classifications
    );
    expect(imported.projectSpec?.evidence[0]?.imageFacts).toEqual(
      promotion.spec.evidence[0]?.imageFacts
    );
  });
});

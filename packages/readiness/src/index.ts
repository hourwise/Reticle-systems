import {
  deriveRequirementPolarity,
  stableId,
  type Conflict,
  type Constraint,
  type ProjectSpec,
  type Requirement,
  type UnresolvedItem,
} from '../../project-spec/src/index';

function requiredProfileFields(spec: ProjectSpec): string[] {
  const answers = spec.profile.answers;
  const legacy =
    answers['common.primary-purpose'] === undefined &&
    answers['common.guidance'] === undefined &&
    answers['common.references'] === undefined &&
    (answers['common.project-summary'] !== undefined ||
      answers['website.pages'] !== undefined ||
      (answers['game.genre'] !== undefined && answers['game.platforms'] === undefined));
  if (legacy) {
    return spec.project.type === 'GAME'
      ? [
          'game.genre',
          'game.dimensions',
          'game.camera',
          'game.controls',
          'game.player-verbs',
          'game.multiplayer',
          'game.progression',
          'game.art-direction',
          'game.engine',
        ]
      : [
          'website.pages',
          'website.visitor-actions',
          'website.content-ownership',
          'website.auth',
          'website.data',
          'website.payments',
          'website.responsive',
          'website.accessibility',
          'website.seo',
          'website.hosting',
          'website.frontend',
        ];
  }
  const common = ['common.primary-purpose', 'common.guidance', 'common.references'];
  if (spec.project.type === 'GAME') {
    const fields = [
      ...common,
      'game.audience',
      'game.genre',
      'game.player-verbs',
      'game.dimensions',
      'game.camera',
      'game.controls',
      'game.multiplayer',
      'game.progression',
      'game.art-direction',
      'game.platforms',
      'game.challenge',
      'game.outcome',
      'game.world',
      'game.audio',
      'game.performance',
    ];
    const challenges = Array.isArray(spec.profile.answers['game.challenge'])
      ? spec.profile.answers['game.challenge'].map(String)
      : [];
    if (challenges.includes('combat')) fields.push('game.combat');
    if (
      ['Levels with a clear ending', 'Ongoing world or campaign'].includes(
        String(spec.profile.answers['game.progression'])
      )
    ) {
      fields.push('game.save');
    }
    if (spec.profile.answers['common.guidance'] === 'GUIDANCE_EXPERT') fields.push('game.engine');
    return fields;
  }

  if (spec.project.type === 'MOBILE_APP') {
    return [
      ...common,
      ...[
        'mobile.app-purpose',
        'mobile.devices',
        'mobile.platforms',
        'mobile.accounts',
        'mobile.offline',
        'mobile.device-features',
        'mobile.data',
        'mobile.notifications',
        'mobile.payments',
        'mobile.background',
        'mobile.external-service',
        'mobile.accessibility',
        'mobile.distribution',
      ],
    ];
  }

  const actions = Array.isArray(spec.profile.answers['website.visitor-actions'])
    ? spec.profile.answers['website.visitor-actions'].map(String)
    : [];
  const fields = [
    ...common,
    'website.visitor-actions',
    'website.page-proposal',
    'website.stored-data-proposal',
    'website.devices',
    'website.seo',
    'website.accessibility',
  ];
  if (
    actions.some((action) =>
      [
        'browse-content',
        'watch-media',
        'search',
        'filter-sort',
        'upload-something',
        'comment-interact',
        'share',
      ].includes(action)
    )
  ) {
    fields.push('website.content-types', 'website.content-ownership');
  }
  if (
    actions.some((action) =>
      ['contact-someone', 'upload-something', 'comment-interact'].includes(action)
    )
  ) {
    fields.push('website.forms');
  }
  if (
    actions.some((action) =>
      [
        'search',
        'upload-something',
        'save-favourites',
        'comment-interact',
        'contact-someone',
      ].includes(action)
    )
  ) {
    fields.push('website.external-service');
  }
  if (
    actions.some((action) =>
      ['upload-something', 'save-favourites', 'comment-interact', 'sign-in'].includes(action)
    )
  ) {
    fields.push('website.auth');
  }
  if (spec.profile.answers['common.primary-purpose'] === 'sell') fields.push('website.payments');
  if (spec.profile.answers['common.guidance'] === 'GUIDANCE_EXPERT') {
    fields.push('website.hosting', 'website.frontend');
  }
  return fields;
}

export type ReadinessCheckStatus = 'PASS' | 'BLOCKED' | 'WARNING';

export interface ReadinessCheck {
  id: string;
  status: ReadinessCheckStatus;
  label: string;
  message: string;
  relatedIds: string[];
}

export interface ReadinessReport {
  status: ProjectSpec['project']['lifecycle'];
  checks: ReadinessCheck[];
  blockingIssues: ReadinessCheck[];
  warnings: ReadinessCheck[];
  conflicts: Conflict[];
  unresolved: UnresolvedItem[];
}

function check(
  id: string,
  status: ReadinessCheckStatus,
  label: string,
  message: string,
  relatedIds: string[] = []
): ReadinessCheck {
  return { id, status, label, message, relatedIds: [...relatedIds].sort() };
}

function hasConstraint(
  constraints: Constraint[],
  kind: Constraint['kind'],
  mode: Constraint['mode']
): Constraint | undefined {
  return constraints.find((constraint) => constraint.kind === kind && constraint.mode === mode);
}

export function detectConflicts(spec: ProjectSpec): Conflict[] {
  const conflicts: Conflict[] = [];
  const addConflict = (kind: string, message: string, relatedIds: string[]) => {
    const stableRelatedIds = [...new Set(relatedIds)].sort();
    conflicts.push({
      id: stableId('conflict', kind, ...stableRelatedIds, message),
      status: 'CONFLICTING',
      authority: 'DERIVED',
      sourceIds: stableRelatedIds,
      kind,
      message,
      relatedIds: stableRelatedIds,
      blocking: true,
    });
  };

  const offline = hasConstraint(spec.constraints, 'OFFLINE', 'MUST');
  const remote = hasConstraint(spec.constraints, 'REMOTE_API', 'MUST');
  if (offline && remote) {
    addConflict(
      'OFFLINE_REMOTE_API',
      'The project must work offline but also requires continuous remote API availability.',
      [offline.id, remote.id]
    );
  }

  const noAccounts = hasConstraint(spec.constraints, 'ACCOUNTS', 'MUST_NOT');
  const privateCloud = hasConstraint(spec.constraints, 'PRIVATE_CLOUD_DATA', 'MUST');
  if (noAccounts && privateCloud) {
    addConflict(
      'ACCOUNT_CLOUD_DATA',
      'The project forbids user accounts but requires private per-user cloud data.',
      [noAccounts.id, privateCloud.id]
    );
  }

  const mustPlatforms = spec.constraints.filter(
    (constraint) => constraint.kind === 'PLATFORM' && constraint.mode === 'MUST'
  );
  const forbiddenTech = spec.implementationPreferences.filter(
    (preference) => preference.state === 'FORBIDDEN'
  );
  for (const platform of mustPlatforms) {
    if (
      /ios|android|mobile/i.test(platform.value) &&
      forbiddenTech.some((preference) => /mobile|native/i.test(preference.subject))
    ) {
      addConflict(
        'NATIVE_MOBILE_FORBIDDEN',
        `The project must support ${platform.value}, but a native/mobile technology is forbidden.`,
        [platform.id, ...forbiddenTech.map((preference) => preference.id)]
      );
    }
  }

  const mustRequirements = spec.requirements.filter(
    (requirement) => requirement.priority === 'MUST' && requirement.lifecycle !== 'REJECTED'
  );
  const conflictingRequirements = mustRequirements.filter(
    (requirement) => requirement.lifecycle === 'CONFLICTING'
  );
  for (const requirement of conflictingRequirements) {
    addConflict(
      'REQUIREMENT_CONFLICT',
      `Requirement ${requirement.id} is marked conflicting and must be resolved.`,
      [requirement.id]
    );
  }

  const positiveRequirements = mustRequirements.filter((requirement) => {
    const polarity = requirement.polarity ?? deriveRequirementPolarity(requirement.text).polarity;
    return polarity === 'POSITIVE';
  });
  const negativeRequirements = mustRequirements.filter((requirement) => {
    const polarity = requirement.polarity ?? deriveRequirementPolarity(requirement.text).polarity;
    return polarity === 'NEGATIVE';
  });
  for (const positive of positiveRequirements) {
    const positiveKey =
      positive.conflictKey ?? deriveRequirementPolarity(positive.text).conflictKey;
    if (!positiveKey) continue;
    const negative = negativeRequirements.find(
      (candidate) =>
        (candidate.conflictKey ?? deriveRequirementPolarity(candidate.text).conflictKey) ===
        positiveKey
    );
    if (negative) {
      addConflict(
        'REQUIREMENT_CONTRADICTION',
        `Requirements ${positive.id} and ${negative.id} state opposing rules for “${positiveKey}”.`,
        [positive.id, negative.id]
      );
    }
  }

  // Conflicts are derived from the current semantic state. Persisted conflict
  // records are intentionally not replayed, so removing their cause removes
  // the blocker as well.
  return conflicts.sort((left, right) => left.id.localeCompare(right.id));
}

function unresolvedForRequirement(requirement: Requirement): UnresolvedItem | null {
  if (requirement.lifecycle === 'CONFIRMED' || requirement.lifecycle === 'REJECTED') return null;
  return {
    id: stableId('unresolved', requirement.id),
    status: 'UNRESOLVED',
    authority: 'UNRESOLVED',
    sourceIds: [requirement.id],
    category: 'REQUIREMENT',
    prompt: `Confirm or clarify: ${requirement.text}`,
    blocking: requirement.priority === 'MUST',
    relatedIds: [requirement.id],
  };
}

function unresolvedKey(item: UnresolvedItem): string {
  return `${item.category}|${[...item.sourceIds].sort().join('|')}|${item.prompt}`;
}

export function lintProjectSpec(input: ProjectSpec): ReadinessReport {
  const spec = { ...input, conflicts: input.conflicts ?? [], unresolved: input.unresolved ?? [] };
  const conflicts = detectConflicts(spec);
  const generatedUnresolved = spec.requirements
    .map(unresolvedForRequirement)
    .filter(Boolean) as UnresolvedItem[];
  const unresolved = [...spec.unresolved, ...generatedUnresolved]
    .filter((item) => item.status !== 'SUPERSEDED' && item.authority !== 'SUPERSEDED')
    .filter(
      (item, index, items) =>
        items.findIndex((candidate) => unresolvedKey(candidate) === unresolvedKey(item)) === index
    )
    .sort((left, right) => left.id.localeCompare(right.id));
  const checks: ReadinessCheck[] = [];

  const hasName = spec.project.name.trim().length > 0;
  checks.push(
    check(
      'project-name',
      hasName ? 'PASS' : 'BLOCKED',
      'Project name',
      hasName ? 'A project name is defined.' : 'Add a project name.',
      ['project']
    )
  );
  const hasSummary = spec.project.summary.trim().length > 0;
  checks.push(
    check(
      'project-summary',
      hasSummary ? 'PASS' : 'BLOCKED',
      'Project purpose',
      hasSummary
        ? 'The intended product outcome is defined.'
        : 'Describe what the product is building.',
      ['project']
    )
  );
  const deferredQuestionIds = new Set(
    spec.unresolved.flatMap((item) => (item.blocking ? item.sourceIds : []))
  );
  const hasAudience =
    spec.audience.length > 0 &&
    !(['common.audience', 'game.audience'] as const).some((questionId) =>
      deferredQuestionIds.has(questionId)
    );
  checks.push(
    check(
      'audience',
      hasAudience ? 'PASS' : 'BLOCKED',
      'Audience',
      hasAudience ? 'A target audience is recorded.' : 'Define who will use the product.',
      spec.audience.map((item) => item.id)
    )
  );
  const hasPlatforms = spec.structure.targetPlatforms.length > 0;
  checks.push(
    check(
      'platforms',
      hasPlatforms ? 'PASS' : 'BLOCKED',
      'Target platforms',
      hasPlatforms ? 'Target platforms are defined.' : 'Choose at least one target platform.',
      ['structure']
    )
  );

  const hasProfileAnswer = (value: unknown): boolean =>
    Array.isArray(value)
      ? value.length > 0
      : value !== undefined && value !== null && String(value).trim().length > 0;
  const requiredFields = requiredProfileFields(spec);
  const missingProfileFields = requiredFields.filter(
    (field) => !hasProfileAnswer(spec.profile.answers[field]) || deferredQuestionIds.has(field)
  );
  checks.push(
    check(
      'profile-fields',
      missingProfileFields.length === 0 ? 'PASS' : 'BLOCKED',
      `${spec.project.type === 'WEBSITE' ? 'Website' : spec.project.type === 'GAME' ? 'Game' : 'Mobile app'} choices`,
      missingProfileFields.length === 0
        ? 'All required profile answers are resolved.'
        : `${missingProfileFields.length} required ${spec.project.type === 'WEBSITE' ? 'Website' : spec.project.type === 'GAME' ? 'Game' : 'Mobile app'} choice(s) still need an answer.`,
      missingProfileFields
    )
  );

  const musts = spec.requirements.filter(
    (requirement) => requirement.priority === 'MUST' && requirement.lifecycle !== 'REJECTED'
  );
  const unconfirmedMusts = musts.filter((requirement) => requirement.lifecycle !== 'CONFIRMED');
  checks.push(
    check(
      'must-requirements-confirmed',
      unconfirmedMusts.length === 0 ? 'PASS' : 'BLOCKED',
      'MUST requirements confirmed',
      unconfirmedMusts.length === 0
        ? 'All MUST requirements are confirmed.'
        : `${unconfirmedMusts.length} MUST requirement(s) still need human confirmation.`,
      unconfirmedMusts.map((requirement) => requirement.id)
    )
  );

  const criteriaMissing = musts.filter(
    (requirement) =>
      requirement.acceptanceCriteria.length === 0 ||
      requirement.acceptanceCriteria.some((criterion) => criterion.status !== 'CONFIRMED')
  );
  checks.push(
    check(
      'must-acceptance-criteria',
      criteriaMissing.length === 0 ? 'PASS' : 'BLOCKED',
      'MUST acceptance criteria',
      criteriaMissing.length === 0
        ? 'Every MUST requirement has confirmed acceptance criteria.'
        : `${criteriaMissing.length} MUST requirement(s) need deterministic acceptance criteria.`,
      criteriaMissing.map((requirement) => requirement.id)
    )
  );

  const decisionsMissing = spec.technologyDecisions.filter(
    (decision) => decision.status !== 'USER_CONFIRMED'
  );
  checks.push(
    check(
      'technology-decisions',
      decisionsMissing.length === 0 ? 'PASS' : 'BLOCKED',
      'Technology decisions resolved',
      decisionsMissing.length === 0
        ? 'Technology recommendations have been explicitly accepted.'
        : `${decisionsMissing.length} technology decision(s) need acceptance or rejection.`,
      decisionsMissing.map((decision) => decision.id)
    )
  );

  checks.push(
    check(
      'conflicts',
      conflicts.length === 0 ? 'PASS' : 'BLOCKED',
      'No blocking conflicts',
      conflicts.length === 0
        ? 'No contradictions were detected.'
        : `${conflicts.length} blocking conflict(s) need resolution or an explicit waiver.`,
      conflicts.map((conflict) => conflict.id)
    )
  );

  const blockingUnresolved = unresolved.filter((item) => item.blocking);
  checks.push(
    check(
      'unresolved',
      blockingUnresolved.length === 0 ? 'PASS' : 'BLOCKED',
      'Unresolved items classified',
      blockingUnresolved.length === 0
        ? 'No blocking unresolved items remain.'
        : `${blockingUnresolved.length} blocking unresolved item(s) remain.`,
      blockingUnresolved.map((item) => item.id)
    )
  );

  const warnings: ReadinessCheck[] = [];
  const unclassifiedEvidence = spec.evidence.filter((item) => item.classifications.length === 0);
  if (unclassifiedEvidence.length > 0) {
    warnings.push(
      check(
        'evidence-classification',
        'WARNING',
        'Evidence classification',
        'Some evidence has no explicit user classification; it must not be treated as an authoritative design decision.',
        unclassifiedEvidence.map((item) => item.id)
      )
    );
  }
  if (spec.assets.length === 0) {
    warnings.push(
      check(
        'assets',
        'WARNING',
        'Key assets',
        'No assets have been identified yet. Confirm that the project needs none, or add the required assets.'
      )
    );
  }

  const blockingIssues = checks.filter((item) => item.status === 'BLOCKED');
  let status: ProjectSpec['project']['lifecycle'] = 'READY_TO_BUILD';
  if (conflicts.length > 0) status = 'CONFLICTING';
  else if (
    !hasName ||
    !hasSummary ||
    !hasAudience ||
    !hasPlatforms ||
    spec.requirements.length === 0 ||
    spec.goals.length === 0
  ) {
    status = 'INCOMPLETE';
  } else if (blockingIssues.length > 0) status = 'NEEDS_DECISIONS';

  return {
    status,
    checks: [...checks, ...warnings],
    blockingIssues,
    warnings,
    conflicts,
    unresolved,
  };
}

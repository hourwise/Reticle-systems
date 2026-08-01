# ADR-0035: Evidence-Grounded Launch Studio, Dynamic Product Validation, and Governed Asset Generation

## Status

Accepted for implementation planning.

## Date

2026-07-12

## Context

Reticle Systems is a launch-readiness and product-assurance platform for AI-built applications.

Its core purpose is not merely to scan code or generate attractive output. Reticle must help users determine whether a product is ready to launch, identify risks, verify claims, and produce launch materials that accurately reflect what the product can actually do.

Recent product research and discussion identified several adjacent capabilities that fit Reticle's existing mission:

- generating App Store and Play Store screenshot sets from raw application screenshots;
- producing reusable launch assets from verified product capabilities;
- creating short product demonstration videos from screenshots and recordings;
- preserving visual and copy decisions in reusable manifests;
- testing running web applications through controlled browser interaction;
- scanning portable agent-skill packages before installation;
- detecting privacy, security, and accuracy problems inside promotional assets;
- preparing structured launch packages for later marketing and publishing systems.

These capabilities are valuable only if they remain grounded in evidence.

A generic design generator can make visually attractive screenshots while inventing features, exposing real customer data, showing outdated interfaces, or making unsupported claims. A generic browser agent can click through an application while crossing tenant boundaries or invoking destructive actions. A generic skill installer can execute hidden scripts or request excessive permissions.

Reticle therefore needs an architectural decision defining how launch media, dynamic testing, and skill inspection fit inside the product without turning Reticle into a general-purpose design suite, video editor, browser automation framework, or marketing platform.

## Decision

Reticle Systems will add an **Evidence-Grounded Launch Studio** as a distinct product capability.

The Launch Studio will generate and validate launch assets from verified product evidence. It will preserve reproducible manifests, separate generated claims from verified claims, and require controlled review before publishing or export.

Reticle will also define future controlled capabilities for:

1. dynamic browser-based product validation;
2. privacy and claim verification across generated assets;
3. portable agent-skill scanning;
4. structured handoff to external marketing and publishing systems.

Reticle will not become a general-purpose creative suite or autonomous campaign platform.

## Product Principle

> Reticle may improve how a product is presented, but it must not invent what the product is.

The launch layer must remain subordinate to product truth.

## 1. Launch Studio

The Launch Studio is a guided, evidence-backed workflow.

```text
Product evidence
      |
      v
Verified feature and risk model
      |
      v
Launch narrative proposal
      |
      v
Human review
      |
      v
Asset generation
      |
      v
Automated validation
      |
      v
Approval and export
```

### Initial modules

- Store Asset Studio
- Launch Pack Generator
- Demo Video Studio
- Claim and Privacy Validator
- Brand Manifest Manager

## 2. Store Asset Studio

The Store Asset Studio will turn raw screenshots into professional store-listing assets.

### Required workflow

1. Upload screenshots or connect a project/build.
2. Detect and group screens.
3. Identify likely feature narratives.
4. Match each claim to product evidence.
5. Propose captions and ordering.
6. Offer multiple visual directions.
7. Allow approval of one direction.
8. Render the full set.
9. Validate all generated assets.
10. Export required sizes.
11. Preserve a reusable manifest.

### Required controls

- screenshot ordering;
- caption editing;
- caption locking;
- source-image locking;
- protected regions;
- safe-area enforcement;
- device-frame selection;
- theme selection;
- before-and-after comparison;
- scene or asset regeneration;
- localisation;
- versioned export sets.

### Protected regions

Users must be able to mark regions as:

- do not crop;
- do not modify;
- preserve exact text;
- obscure personal data;
- replace test data;
- keep fully visible.

## 3. Reproducible Asset Manifests

Every generated set must be reproducible.

```json
{
  "projectId": "example-app",
  "buildId": "build-2026-07-12",
  "themeId": "dark-launch-v1",
  "target": "play-store",
  "captionStyle": {
    "tone": "direct",
    "maximumLength": 48
  },
  "layout": {
    "headlinePosition": "top",
    "safeMargin": 96
  },
  "assets": [
    {
      "source": "dashboard.png",
      "sourceHash": "sha256:...",
      "caption": "See the information that matters immediately",
      "verifiedClaimIds": ["claim-014"]
    }
  ]
}
```

### Manifest requirements

- stable schema version;
- project and build identity;
- source hashes;
- theme and layout choices;
- captions;
- claim references;
- export targets;
- generated asset hashes;
- approval state;
- creation timestamp;
- regeneration history.

A user must be able to regenerate future assets with the same visual system after application screens change.

## 4. Verified Claims

Every generated marketing claim must have a state.

```ts
export type ClaimState =
  | "verified"
  | "partially-verified"
  | "unverified"
  | "contradicted"
  | "expired";
```

```ts
export interface ProductClaim {
  id: string;
  text: string;
  state: ClaimState;
  evidenceRefs: string[];
  sourceBuildId?: string;
  lastVerifiedAt?: string;
  restrictions?: string[];
}
```

### Rules

- Unverified claims must not be presented as fact.
- Contradicted claims must be blocked from export by default.
- Claims tied to an older build must be marked stale.
- Marketing language may simplify wording but must preserve meaning.
- Claims such as "real-time", "secure", "private", "offline", "automatic", and "compliant" require explicit evidence.
- Generated copy must never silently upgrade a partial capability into a complete one.

## 5. Privacy and Secret Detection

All uploaded and generated assets must pass through a validation stage.

Checks should include:

- email addresses;
- phone numbers;
- customer names;
- addresses;
- API URLs;
- API keys and tokens;
- internal project names;
- test credentials;
- development banners;
- debug output;
- private filenames;
- hidden metadata where relevant.

Potential personal or secret data should be flagged before export.

Automatic redaction may be offered, but users must be shown what was changed.

## 6. Demo Video Studio

Reticle may provide a constrained product-demo workflow.

It must not attempt to replace a general-purpose video editor.

### Intended workflow

1. Choose audience and target channel.
2. Generate a storyboard from verified capabilities.
3. Import screenshots and recordings.
4. Generate captions and narration.
5. Review scene order.
6. Render target formats.
7. Validate claims, privacy, and visual coverage.
8. Export the video and source manifest.

### Initial editing controls

- reorder scenes;
- replace media;
- edit captions;
- change narration;
- change scene duration;
- approve or reject a scene;
- regenerate one scene;
- choose vertical, square, or landscape output;
- choose music or no music.

### Evidence requirements

Each scene must reference:

- source media;
- source build;
- caption;
- verified claim;
- generated narration;
- approval state.

## 7. Launch Pack Generator

The Launch Studio may later generate a structured launch pack containing:

- App Store screenshots;
- Play Store screenshots;
- website hero graphics;
- Open Graph image;
- GitHub social preview;
- Product Hunt gallery;
- social announcement graphics;
- short launch videos;
- feature cards;
- product descriptions;
- keyword suggestions;
- press-kit files;
- brand manifest;
- verified-claim manifest.

The launch pack must preserve evidence and asset provenance.

## 8. Dynamic Browser Validation

Reticle may add a controlled browser-validation capability for running web applications.

This capability is for testing and evidence gathering, not unrestricted automation.

### Permitted initial activities

- navigate routes;
- complete onboarding;
- submit valid and invalid forms;
- inspect validation messages;
- test keyboard navigation;
- capture screenshots;
- identify dead ends;
- test visible confirmation states;
- record page transitions;
- detect inaccessible controls.

### Governed action model

```text
Observe interface
      |
      v
Propose action
      |
      v
Classify risk
      |
      v
Approve where required
      |
      v
Execute exact action
      |
      v
Capture evidence
      |
      v
Return typed outcome
```

### Required action evidence

- page origin;
- route;
- control identity;
- visible label;
- intended effect;
- destructive or non-destructive classification;
- before-state evidence;
- after-state evidence;
- resulting route or message;
- tenant-scope result.

Reticle must not silently perform destructive or externally visible actions.

## 9. Skill Scanner

Reticle may scan portable agent-skill packages before installation.

### Checks

- hidden shell commands;
- remote script execution;
- broad filesystem access;
- undocumented network access;
- credential requests;
- package-install hooks;
- self-modifying behaviour;
- prompt-injection surfaces;
- missing licence;
- missing tests;
- conflicting instructions;
- unsafe defaults;
- obfuscated scripts;
- unpinned remote dependencies.

### Suggested trust states

```ts
export type SkillTrustState =
  | "verified"
  | "restricted"
  | "unreviewed"
  | "blocked";
```

The trust state is advisory unless integrated with a governed runtime such as Ananke.

## 10. Relationship to External Marketing Systems

Reticle will prepare launch-ready, evidence-backed assets and structured campaign inputs.

It will not own:

- campaign budgeting;
- channel selection;
- publishing schedules;
- social-account management;
- recurring content calendars;
- paid-ad optimisation;
- analytics-driven campaign automation.

### Handoff format

```json
{
  "product": {},
  "verifiedClaims": [],
  "restrictedClaims": [],
  "approvedAssets": [],
  "audiences": [],
  "brandManifest": {},
  "campaignSuggestions": []
}
```

This preserves a clean boundary between product assurance and campaign execution.

## 11. Source-of-Truth Requirements

The following remain authoritative:

- current project build;
- repository evidence;
- scan results;
- user-approved product facts;
- approved claim records;
- current brand manifest.

Generated images, videos, captions, and copy are derived outputs.

They must never overwrite product truth.

## 12. Storage Model

Suggested entities:

```ts
interface LaunchProject {
  id: string;
  ownerId: string;
  productProjectId: string;
  sourceBuildId: string;
  status: "draft" | "review" | "approved" | "exported" | "archived";
}

interface LaunchAsset {
  id: string;
  launchProjectId: string;
  type: "store-image" | "social-image" | "video" | "hero" | "open-graph";
  sourceRefs: string[];
  claimRefs: string[];
  manifestVersion: string;
  approvalState: "draft" | "approved" | "rejected";
}

interface AssetValidationResult {
  assetId: string;
  privacyFindings: string[];
  claimFindings: string[];
  visualFindings: string[];
  blocked: boolean;
}
```

All user-owned records and assets must remain tenant-scoped.

## 13. Security Requirements

- Raw uploads remain private by default.
- AI providers receive only required data.
- Secrets must not be sent to model providers.
- Temporary render files must have bounded retention.
- Export links must expire.
- Generated assets must not become public automatically.
- Asset access must be owner-checked server-side.
- Browser sessions must be isolated.
- Dynamic tests must use restricted credentials.
- Sensitive findings must be redacted from public reports.
- Third-party media and model licences must be recorded.

## 14. UX Requirements

The Launch Studio must remain guided and non-technical.

The default workflow should not expose a complex video timeline or design canvas.

Users should primarily:

- choose a goal;
- review proposed directions;
- approve or edit copy;
- reorder assets;
- replace sources;
- approve exports.

Advanced editing may be added later as an escape hatch.

## 15. Validation Requirements

### Store assets

- all exported dimensions are correct;
- safe areas are preserved;
- locked regions remain unchanged;
- source hashes match the selected build;
- claims reference evidence;
- stale assets are detected;
- private data is flagged.

### Video

- every scene has source provenance;
- captions match verified claims;
- narration is stored with the manifest;
- target duration is respected;
- scene regeneration does not alter approved scenes;
- output remains reproducible.

### Browser validation

- destructive controls require approval;
- origin changes are detected;
- tenant boundary failures are surfaced;
- before-and-after evidence is retained;
- tests terminate safely;
- browser credentials are cleared.

### Skill scanning

- malicious install hooks are detected;
- missing licences are reported;
- excessive permissions are flagged;
- remote dependencies are identified;
- hidden network use is surfaced.

## 16. Delivery Order

### Phase 1 — Store Asset Studio

- screenshot upload;
- caption proposals;
- visual themes;
- ordering;
- preview;
- export presets;
- reusable manifests.

### Phase 2 — Evidence and Privacy

- product-claim records;
- source-build linkage;
- secret and PII detection;
- stale-asset detection;
- repeatable regeneration.

### Phase 3 — Launch Pack

- social and website assets;
- product descriptions;
- Open Graph and GitHub previews;
- launch-pack export.

### Phase 4 — Demo Video

- storyboard generation;
- screen-recording import;
- narration;
- scene-level review;
- multi-format export.

### Phase 5 — Dynamic Validation and Skill Scanning

- browser test runner;
- evidence capture;
- guarded actions;
- agent-skill scanning;
- external governance integration.

## Consequences

### Positive

- Reticle expands naturally from launch readiness into launch execution.
- Generated assets remain grounded in evidence.
- Users gain a clear paid path after scanning.
- The product becomes visually demonstrable without abandoning its assurance mission.
- Reusable manifests support repeatable updates.
- Dynamic testing adds behavioural evidence beyond static scanning.
- Skill scanning creates a new trust-oriented developer feature.
- A structured handoff supports a future marketing platform without product overlap.

### Negative

- Media generation and rendering add infrastructure cost.
- Source-build tracking increases data-model complexity.
- Privacy and claim validation may slow exports.
- Dynamic browser testing introduces isolation and reliability challenges.
- Video generation risks expanding product scope.
- Third-party model and media licences require careful tracking.

### Risks

- Generated media may misrepresent the product.
- Users may upload sensitive customer data.
- Old screenshots may remain in active campaigns.
- Browser automation may trigger unintended actions.
- AI-generated captions may make legally sensitive claims.
- Rendering costs may exceed expected revenue.
- Reticle may drift toward a generic creative suite.

### Mitigations

- require evidence-linked claims;
- block contradicted claims;
- run privacy checks before export;
- preserve source hashes and build IDs;
- use bounded browser sessions;
- keep advanced editing optional;
- meter expensive generation;
- maintain explicit product-boundary rules;
- require approval before publication or handoff.

## Non-Goals

This ADR does not make Reticle:

- a general-purpose design application;
- a replacement for Canva;
- a replacement for CapCut or Premiere;
- an autonomous marketing platform;
- a general browser automation framework;
- a social publishing service;
- a generic agent framework;
- an unrestricted code execution environment.

## Binding Principles

1. Product truth precedes promotional output.
2. Every material claim must have a verification state.
3. Generated assets remain derived outputs.
4. Source build and provenance must remain traceable.
5. Sensitive data must be detected before export.
6. Reproducibility is preferred over one-off generation.
7. Dynamic actions are proposed and evidenced, not silently performed.
8. Reticle improves presentation without inventing capability.
9. Launch assets require human review before publication.
10. Reticle remains a launch-assurance platform, not a general creative suite.

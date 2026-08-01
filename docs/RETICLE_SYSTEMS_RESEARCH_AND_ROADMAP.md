> **Historical input.** This document is retained for provenance and is not the current source of truth. It served as research input for [ADR-0035](ADR-0035-EVIDENCE-GROUNDED-LAUNCH-STUDIO-AND-DYNAMIC-VALIDATION.md). See [ROADMAP.md](ROADMAP.md) for the current implementation sequence and [Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md) for the canonical build plan.

# Reticle Systems — Research Additions and Roadmap

## Product direction

Reticle should remain a launch-readiness, product-assurance, and evidence-backed improvement platform.

> **Inspect it. Fix it. Prove it. Launch it.**

It should not become a general design suite, video editor, browser automation platform, or marketing suite.

## Reticle Launch Studio

### Store Asset Studio

Turn raw screenshots into App Store and Play Store assets.

Core flow:
1. Upload screenshots or connect a build.
2. Detect and group screens.
3. Propose a product-story sequence.
4. Generate captions.
5. Offer several visual directions.
6. Approve one direction.
7. Render the complete set.
8. Export platform-ready files.
9. Save a reusable visual manifest.

Initial requirements:
- iOS and Android presets
- device frames and safe areas
- caption generation and locking
- screenshot locking
- reordering
- before/after comparison
- reusable themes
- versioned projects
- deterministic re-rendering

Example manifest:

```json
{
  "project": "example-app",
  "themeId": "dark-launch-v1",
  "captionStyle": { "tone": "direct", "maximumLength": 48 },
  "assets": [
    { "source": "dashboard.png", "caption": "See what matters immediately" }
  ]
}
```

### Launch Pack Generator

Later outputs may include:
- store screenshots
- website hero graphics
- Open Graph images
- GitHub social preview
- Product Hunt gallery
- social launch graphics
- short demo videos
- comparison cards
- press kit
- store descriptions and launch copy

All claims should be checked against the scanned product.

## Demo Video Studio

Reticle may use open-source video-editor technology internally, but should expose a constrained launch workflow rather than a full timeline editor.

Workflow:
1. Choose target audience.
2. Generate storyboard from verified capabilities.
3. Import screenshots or recordings.
4. Generate captions and voiceover.
5. Review scene by scene.
6. Export vertical, square, and landscape formats.

Checks should flag:
- unsupported feature claims
- real personal data
- development URLs or secrets
- old screenshots
- captions obscuring controls
- “real-time” claims where only polling exists
- offline claims without offline support

## Dynamic browser testing

A PageAgent-like module could test a running web app:
- complete onboarding
- navigate routes
- submit valid and invalid forms
- inspect validation messages
- test keyboard workflows
- detect dead ends
- capture evidence
- test tenant boundaries

Governance flow:

```text
Browser agent proposes action
        ↓
Risk and capability classification
        ↓
Approval where required
        ↓
Controlled execution
        ↓
Evidence capture and typed result
```

## Skill Scanner

Reticle should eventually scan Agent Skill packages before installation.

Checks:
- shell commands
- remote scripts
- broad file access
- undocumented network access
- secret requests
- install hooks
- self-modifying behaviour
- missing licence
- missing tests
- conflicting instructions

Trust states:
- verified
- restricted
- unreviewed
- blocked

## Marketing-platform boundary

Reticle owns:
- product truth
- technical launch checks
- verified claims
- privacy checks
- launch assets
- evidence-backed copy

The future marketing platform owns:
- campaign strategy
- budgets
- scheduling
- publishing
- analytics
- optimisation

## Delivery order

### Phase 1
- screenshot upload
- captions
- themes
- preview and ordering
- exports
- saved manifests

### Phase 2
- claim verification
- privacy redaction
- repository linkage
- repeatable regeneration
- social and website assets

### Phase 3
- demo videos
- voiceover
- launch-pack export
- dynamic browser tests

### Phase 4
- skill scanning
- governed browser actions
- marketing-platform handoff

## Differentiator

> Reticle creates launch assets and launch evidence from what the product can actually do.

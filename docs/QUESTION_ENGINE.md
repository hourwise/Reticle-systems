# Question Engine

Question definitions are declarative records with profile, category, prompt,
answer type, options, applicability conditions, dependencies, produced paths,
validation, and follow-up metadata. Optional presentation metadata separates
human-facing copy from semantic answer values. Options can expose a stable
`value`, a `humanLabel`, short help, and an explicit meaning such as `UNRESOLVED`,
`DELEGATED`, or `CUSTOM`.

`getNextQuestion()` filters by the selected profile, checks dependencies and
applicability, and returns the first unanswered required question. No language
model is involved in question selection.

The first definitions are in `packages/profiles`: common project questions plus
Website and Game profile questions. Profile-specific questions share the same
ProjectSpec core.

The guided flow is click-first for bounded choices. Descriptive questions retain
free text where the user is expressing project-specific content. An unresolved
choice is stored as a blocking `UnresolvedItem` and is not converted into a
requirement sentence. `DONT_MIND` is stored as an explicit delegation decision;
it is not treated as uncertainty and may be used by deterministic rules.

## C3C consumer journey

The default interaction hierarchy is: select, multi-select, confirm, modify, then type or paste
only where the information is genuinely descriptive. Fresh Website and Game journeys use bounded
choices for purpose, audience, capabilities, player verbs, presentation, controls, progression,
and platforms. The old free-text summary, goal essay, and comma-separated page list are retained
only as optional compatibility definitions for imported pre-C3C drafts.

The `common.guidance` answer is one of `GUIDANCE_ASSISTED`, `GUIDANCE_EXPLAINED`, or
`GUIDANCE_EXPERT`. Assisted is the default consumer path and gates framework, hosting, and engine
questions. Expert makes those detailed preferences available after the product definition. The
guidance choice permits recommendation; it never accepts a technology recommendation.

`deriveWebsitePageProposal()` and `deriveWebsiteStoredDataProposal()` use explicit selected
capabilities as their only inputs. They return candidates, not authority. The user must confirm or
modify each proposal before it is written into the canonical ProjectSpec. Unsupported domain data
is never inferred from a general idea.

`confirmRequirementBatch()` accepts only the visible IDs supplied by the review surface and skips
hidden, unresolved, conflicting, or ineligible records. `confirmAcceptanceCriterionBatch()` is
narrower: it accepts only provenance-linked `DERIVED` criteria marked `RULE_SUGGESTED` for visible,
confirmed requirements. Both return confirmed and skipped IDs so the transition is auditable.

## C3D progressive stages and colour input

The post-intake consumer stages are `REFERENCES`, `REVIEW`, `CHECKS`, `TECHNOLOGY`, `READINESS`, and
`EXPORT`, following the `DEFINE` question sequence. Stage transitions are explicit UI actions;
rendering a compiled ProjectSpec does not implicitly confirm requirements, criteria, or technology.
References are optional. If present, they are classified before the grouped review. Review
confirmation advances to Checks, the deterministic criterion batch advances to Technology, and an
explicit technology acceptance advances to Readiness.

Named colours are parsed by the deterministic `DESCRIPTIVE_COLOUR_VOCABULARY` version `1.0.0`.
The vocabulary maps friendly labels to fixed canonical values (for example, `Dark blue` to
`#17324D`). Colour evidence retains labels, canonical palette values, source (`DESCRIPTIVE` or
`EXACT`), and vocabulary version when applicable. The palette is Reticle's stable convenience
vocabulary, not a universal interpretation of natural-language colour. Exact HEX/RGB/HSL parsing
remains supported through the advanced path.

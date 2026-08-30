# Reticle Consumer Guided Journey

This is the C3C information-architecture contract for the local deterministic Phoenix flow. It
does not change the accepted Intelligent Precision visual identity, add AI, or replace ProjectSpec
semantics.

## Interaction hierarchy

Reticle structures first. The preferred interaction order is:

1. Select
2. Multi-select
3. Confirm
4. Modify
5. Type or paste only when the information is genuinely descriptive

Free text is an escape hatch, not the default way to compose requirements. A contextual
`Something else` control keeps the selected structured answers and creates explicit provenance for
the custom value.

## Guidance modes

At the end of product definition, the user chooses how technical Reticle should become:

- **Keep it simple and recommend things for me** (`GUIDANCE_ASSISTED`) — technical controls stay out
  of the consumer flow and the deterministic Technology Rules Engine recommends a suitable option.
- **Explain the options before I choose** (`GUIDANCE_EXPLAINED`) — any required explanation stays
  high-level and human-readable.
- **Let me specify the technology myself** (`GUIDANCE_EXPERT`) — detailed framework, hosting, or
  engine preferences become available.

Assisted is the default behaviour. Permission to recommend is not permission to decide. A
recommendation remains `RECOMMENDED_NOT_ACCEPTED` until the user explicitly uses it or selects an
alternative.

## Normal Website journey

1. Name the project.
2. Choose the primary purpose.
3. Choose the audience; describe a particular group only when needed.
4. Choose visitor actions such as browse, search, filter/sort, upload, save, share, comment,
   contact, or sign in.
5. When relevant, choose content types.
6. When relevant, choose who manages content.
7. Ask about accounts only when selected capabilities make accounts relevant.
8. Show a deterministic proposed page set and require `Looks right` or an explicit change.
9. Show deterministic stored-information candidates and require `Looks right` or an explicit
   change. Empty output is allowed when no persistence is justified.
10. Choose Phone, Tablet, and/or Computer.
11. Choose whether search engines should find the site.
12. Choose an accessibility direction in ordinary language.
13. Offer the optional Reference Tray.
14. Choose the technical guidance mode.

There is no fresh default question for a generic project summary, primary-goal essay, page list,
hosting provider, or frontend framework. A new Website path has at most one required free-text
answer before References: the project name. Custom purpose, audience, or action descriptions are
conditional escape hatches.

## Normal Game journey

The Game path applies the same structure-first rule: project name; bounded genre; player verbs;
2D/2.5D/3D presentation; camera; controls; multiplayer; progression; art direction; platforms;
optional references; and technical guidance. `I don't mind` is offered only where the deterministic
rules can meaningfully choose later. A vague camera or multiplayer answer remains unresolved and
does not become requirement prose. Assisted mode does not ask the user to choose Godot, Unity, or
Unreal.

## Deterministic proposal rules

Website page candidates are derived only from explicit capabilities:

- Home is the stable starting point.
- Browse/search/filter supports Browse; Search supports Search.
- Upload supports Upload.
- Account-dependent capabilities support Sign in / account.
- Contact and media actions support Contact and Media respectively.

Stored-information candidates are similarly limited to explicit persistence needs: upload produces
Uploaded content and Who uploaded it; favourites produce Saved favourites; interactions produce
Visitor interactions; and account features produce Account details. No domain entity is invented
from a vague project description.

Candidates have no authoritative effect until the human confirms them. Confirmed pages carry stable
IDs, confirmed authority, and source provenance. Proposed stored information is a derived
requirement until it is confirmed in the consumer review.

## Consumer review and batch confirmation

The primary review says `Here's what Reticle understood` and groups statements into human sections
such as WHAT PEOPLE CAN DO, CONTENT AND ACCOUNTS, and WHERE IT WORKS. `Yes, that's right` is an
explicit transition, not a rendering side effect.

The requirement batch receives exactly the IDs visible in that review. It skips hidden, unresolved,
conflicting, rejected, or otherwise ineligible records and returns the IDs confirmed and skipped.
Every confirmed record retains its stable requirement identity and provenance.

`How we'll check it works` is a separate consumer section. Its batch includes only deterministic,
provenance-linked criteria marked `DERIVED` and `RULE_SUGGESTED`, for visible confirmed
requirements. A custom or ambiguous criterion is excluded and remains in individual review with
the prompt `What would show that this works?`.

## Progressive technical disclosure

The normal consumer path does not lead with ProjectSpec IDs, requirement IDs, unresolved IDs,
revision numbers, ruleset versions, catalogue versions, digests, or linter field names. A collapsed
`Technical details` control and the full Requirements route retain those audit details. The
canonical export remains deterministic and complete; progressive disclosure changes only what is
first presented to a consumer.

## UX acceptance metrics

For the default Website journey, measure honest answer interactions, not the number of artificially
split controls. The target is at least 70% selection interactions, with 80% preferred where bounded
choices are defensible, and no more than two required free-text answers before References. The
default path has zero framework and hosting-provider questions. Game uses equivalent goals. The
metrics must not be met by misleadingly broad options or by hiding necessary descriptive input.

## Authority and safety

ProjectSpec remains canonical. Human confirmation is authoritative; derived proposals remain
derived; uncertainty remains unresolved; delegation is explicit; stable IDs and revisions remain
traceable; backtracking and profile switching recompute answer-derived state; evidence remains
explicit; and exports remain deterministic.

## C3D progressive consumer stages

After the final intake answer, the workspace presents one current stage at a time:

`DEFINE` → `REFERENCES` → `REVIEW` → `CHECKS` → `TECHNOLOGY` → `READINESS` → `EXPORT`.

The References stage begins with `Your first project definition is ready to review.` and offers
`Add references first`, `Review what Reticle understood`, and `Skip for now`. References are
optional, but an added reference must receive a human area and significance classification before
the Review stage can continue. Review groups plain-language statements and offers `Yes, that's
right`, `Change something`, and `Review individually`. Confirming the visible requirement batch
advances to Checks; confirming deterministic checks advances to Technology; explicitly accepting a
technology recommendation advances to Readiness; and Readiness leads to Export.

The reference question is deliberately plain: `Add anything that helps show what you mean`.
Its supporting copy is `References are optional. Add screenshots, websites or colours when they
help explain the direction.` Colour references start with `What colours do you have in mind?` and
friendly named choices. Exact HEX/RGB/HSL input is an advanced path, not the normal first question.
Colour significance reuses the existing evidence classification model: identity / very close,
strong preference, inspiration only, avoid, or do not copy. There is no second colour authority
model.

Normal stages contain only the current decision and an essential project summary. ProjectSpec IDs,
requirement IDs, rulesets, catalogues, revisions, raw enum values, and linter fields remain
available only through Technical details or canonical exports. Optional skipped decisions do not
become blocking readiness items. Current unresolved work is audited by source question or
requirement, applicability, blocking status, and stable duplicate/superseded filtering.

### Named colour vocabulary

Reticle uses the versioned convenience vocabulary `1.0.0` in
`DESCRIPTIVE_COLOUR_VOCABULARY` from `packages/evidence`. It includes friendly labels such as
`Light green`, `Green`, `Dark green`, `Light blue`, `Blue`, `Dark blue`, `Light grey`, `Grey`,
`Dark grey`, `White`, `Black`, `Cream`, `Red`, `Orange`, `Yellow`, `Purple`, `Pink`, `Brown`, and
`Teal`. For example, `Dark blue` deterministically maps to `#17324D`.

This is Reticle's stable convenience palette for reproducible project records, not universal
truth about colour names. Evidence stores the original friendly label, canonical value, and
vocabulary/version provenance; exact user input remains explicitly marked as exact.

## C3D progressive consumer stages

After the final intake answer, the workspace presents one current stage at a time:

`DEFINE` → `REFERENCES` → `REVIEW` → `CHECKS` → `TECHNOLOGY` → `READINESS` → `EXPORT`.

The References stage begins with `Your first project definition is ready to review.` and offers
`Add references first`, `Review what Reticle understood`, and `Skip for now`. References are
optional, but an added reference must receive a human area and significance classification before
the Review stage can continue. Review groups plain-language statements and offers `Yes, that's
right`, `Change something`, and `Review individually`. Confirming the visible requirement batch
advances to Checks; confirming deterministic checks advances to Technology; explicitly accepting a
technology recommendation advances to Readiness; and Readiness leads to Export.

The reference question is deliberately plain: `Add anything that helps show what you mean`.
Its supporting copy is `References are optional. Add screenshots, websites or colours when they
help explain the direction.` Colour references start with `What colours do you have in mind?` and
friendly named choices. Exact HEX/RGB/HSL input is an advanced path, not the normal first question.
Colour significance reuses the existing evidence classification model: identity / very close,
strong preference, inspiration only, avoid, or do not copy. There is no second colour authority
model.

Normal stages contain only the current decision and an essential project summary. ProjectSpec IDs,
requirement IDs, rulesets, catalogues, revisions, raw enum values, and linter fields remain
available only through Technical details or canonical exports. Optional skipped decisions do not
become blocking readiness items. Current unresolved work is audited by source question or
requirement, applicability, blocking status, and stable duplicate/superseded filtering.

### Named colour vocabulary

Reticle uses the versioned convenience vocabulary `1.0.0` in
`DESCRIPTIVE_COLOUR_VOCABULARY` from `packages/evidence`. It includes friendly labels such as
`Light green`, `Green`, `Dark green`, `Light blue`, `Blue`, `Dark blue`, `Light grey`, `Grey`,
`Dark grey`, `White`, `Black`, `Cream`, `Red`, `Orange`, `Yellow`, `Purple`, `Pink`, `Brown`, and
`Teal`. For example, `Dark blue` deterministically maps to `#17324D`.

This is Reticle's stable convenience palette for reproducible project records, not universal
truth about colour names. Evidence stores the original friendly label, canonical value, and
vocabulary/version provenance; exact user input remains explicitly marked as exact.

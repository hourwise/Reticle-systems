# C3B Guided Intake Reference Addendum

This addendum seals the bounded C3B guided-definition interaction references. C3A remains the
authoritative Reticle visual identity, shell, typography, colour tokens, navigation, and layout
direction. These references are interaction patterns only and do not replace the sealed C3A
`docs/ui-reference/DESIGN.md` or its five normative screenshots.

## Sealed interaction patterns

- `single-choice.png` — a controlled single choice with an explicit delegation option.
- `multi-select.png` — a controlled multi-select with a bounded custom option.
- `unresolved-choice.png` — a first-class “I haven't decided” answer.
- `technical-guidance.png` — human descriptions for a technical choice without invented certainty.
- `reference-tray.png` — descriptive input plus local reference capture actions.
- `reference-classification-colours.png` — explicit colour evidence and classification controls.
- `criterion-review.png` — human-facing review of a rule-suggested acceptance criterion.

## Semantic rules

The canonical question vocabulary and existing Phoenix domain semantics override any mock option,
placeholder content, icon, date, account image, or prototype wording shown here. The images define
patterns, not required copy or data. A controlled option retains a stable semantic `value` and may
carry a friendly label and short explanation.

“I haven't decided” and “Not sure” create a blocking unresolved ProjectSpec decision. They are not
requirement content and must not be serialized as a requirement value. “I don't mind” is different:
it is an explicit deterministic delegation and is recorded distinctly so the ruleset may choose.

Visitor actions and player verbs may receive simple deterministic criterion suggestions. A
suggestion is marked `DERIVED` with `RULE_SUGGESTED` provenance and remains unresolved until the
user accepts it. Requirement confirmation and criterion confirmation are separate user actions.

The Reference Tray may record a pasted or uploaded file, a URL without fetching it, or explicit
colour values. Colour values are normalized to canonical six-digit uppercase HEX and remain
user-supplied evidence. No image understanding, OCR, AI styling, percentage, confidence score, or
invented authority is implied by this reference set.

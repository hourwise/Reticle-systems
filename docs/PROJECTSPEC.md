# ProjectSpec

`ProjectSpec` is a versioned semantic model. It is intentionally independent
of React, Supabase, browser storage, and AI providers.

Important invariants:

- newly created entities use deterministic IDs, while mutable requirement
  wording is tracked separately with `entityId`, `contentDigest`, and
  `revision` so a revision does not sever traceability;
- evidence identity is content-addressed by its hash, not by a mutable filename;
- canonical serialization sorts object keys and semantic collections;
- every important item carries status, authority, and provenance IDs;
- guided unresolved answers are blocking `unresolved` records, while an explicit
  `DONT_MIND` answer is a separate captured delegation decision;
- rule-suggested acceptance criteria use `DERIVED` authority and
  `RULE_SUGGESTED` notes until a user accepts them;
- explicitly entered colour references retain a canonical uppercase HEX palette
  on the evidence item;
- every `MUST` requirement needs human confirmation and confirmed acceptance criteria;
- technology recommendations remain `RECOMMENDED_NOT_ACCEPTED` until the user accepts them;
- technology decisions retain an explicit user decision record for accepting the
  recommendation, rejecting it, or accepting an evaluated alternative;
- timestamps and mutable storage metadata do not participate in canonical output.

`canonicalDigest(spec)` hashes the normalized canonical ProjectSpec. It is a
repeatability check for the semantic model, not a database revision or a
security signature.

Persisted drafts are accepted only when their schema version and required
identity/version fields are compatible. Invalid or older local JSON is ignored
with a visible error so it cannot be treated as a valid draft.

The model currently covers project/profile data, goals, audience, evidence,
requirements, visual direction, behaviour, structure, assets, constraints,
implementation preferences, technology decisions, decisions, conflicts,
unresolved items, and acceptance criteria.

The machine-readable draft schema is stored at
`packages/project-spec/schema/project-spec.schema.json` and is versioned with
the TypeScript contract.

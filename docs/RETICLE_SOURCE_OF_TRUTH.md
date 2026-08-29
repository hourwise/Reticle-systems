# Reticle Phoenix Source of Truth

Reticle is a deterministic project-definition compiler. It turns incomplete
ideas, requirements, references, decisions, and constraints into a canonical
`ProjectSpec` before implementation begins.

The canonical implementation begins in these provider-independent packages:

| Package                       | Responsibility                                                           |
| ----------------------------- | ------------------------------------------------------------------------ |
| `packages/project-spec`       | Versioned schema, stable IDs, normalization, and canonical serialization |
| `packages/question-engine`    | Declarative, profile-aware question sequencing and validation            |
| `packages/profiles`           | Website and Game question definitions                                    |
| `packages/evidence`           | Local evidence hashing and explicit manual classification                |
| `packages/requirements`       | Human confirmation and acceptance-criteria transitions                   |
| `packages/technology-rules`   | Versioned catalogue, hard filtering, scoring, and explanations           |
| `packages/readiness`          | Conflict detection and exact readiness blockers                          |
| `packages/compiler`           | Deterministic JSON and Markdown views                                    |
| `packages/exporters/spec-kit` | Deterministic Spec Kit-compatible handoff                                |

`src/pages/Define.tsx` is the first local-first UI consumer. It does not call a
model provider and it persists only the canonical JSON in browser local storage.
The existing authenticated audit flow remains available while migration slices
continue.

## Authority boundary

User-confirmed requirements and decisions are authoritative. Captured answers,
recommendations, extracted evidence, and derived conflict reports retain their
status and cannot silently become requirements.

The generated Markdown files are views. They must never be edited as the source
of truth or used to infer new requirements.

## Verification

The core has deterministic Vitest coverage in
`src/lib/__tests__/phoenixCore.test.ts`. Run:

```text
npm run type-check
npm test
```

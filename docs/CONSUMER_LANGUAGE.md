# Consumer language

C3F changes how Reticle speaks without changing what Reticle means. Consumer copy should sound
like a knowledgeable person helping someone define a project: clear, calm, specific, concise, and
confident without pretending certainty. Avoid bureaucratic labels, developer shorthand, marketing
enthusiasm, chatbot filler, and claims that Reticle is thinking or interpreting intent.

## Consumer and internal terminology

Canonical values, question IDs, rule IDs, hashes, authorities, schema names, and lifecycle states
remain exact internal data. Normal screens translate them into the decision or action a person
needs. Exact internal data may appear under an explicit **Technical details** disclosure.

Question definitions keep `prompt`, `mainQuestion`, and `label` stable wherever those values can be
persisted in ProjectSpec. `consumerQuestion` and `humanLabel` are the presentation-only boundary.
New copy must use that boundary instead of changing canonical output.

## Profile vocabulary

- Website copy says visitors, pages, site content, accounts, forms, search, payments, and devices.
- Game copy says player, actions, controls, challenge, progress, saving, multiplayer, view, and
  platforms.
- Mobile app copy says people, phones and tablets, accounts, offline use, device features,
  notifications, stored information, and app stores.

All three profiles share the same restrained voice while using the noun that fits the project.
Questions should make sense when read alone, state their subject, and be no longer than needed.

Shared questions must have shared meaning and shared vocabulary. Audience is a valid canonical
ProjectSpec concept for every profile, but Website/Mobile business-shaped choices are not the right
presentation for Game. Game therefore uses `game.audience` and plain player language; the old
`common.audience` answer remains compatibility history rather than being reinterpreted.

## Semantic-equivalence rule

For the same canonical answers, C3F must produce the same normalized ProjectSpec and the same
`canonicalDigest` as accepted C3E. Copy work must not change question order, IDs, conditions,
required status, answer values, semantic meanings, requirement mappings, check applicability,
technology inputs, or readiness inputs. The C3F regression records both representative C3E digests
and presentation-free structural fingerprints for Website, Game, and Mobile app.

## Copy inventory

The bounded C3F inventory covers these normal-mode surfaces:

| Area             | Source                                              | What was reviewed                                                                                                    |
| ---------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Shared           | `packages/profiles/src` and `/define` intake        | opening questions, guidance choices, navigation, transitions, validation messages                                    |
| Website          | `packages/profiles/website`                         | visitor actions, content ownership, accounts, forms, services, page/data proposals, payments, devices, accessibility |
| Game             | `packages/profiles/game`                            | player actions, challenge, combat, outcomes, view, controls, multiplayer, world, saving, platforms, performance      |
| Mobile           | `packages/profiles/mobile`                          | device targets, accounts, offline use, device features, stored information, notifications, accessibility             |
| Evidence         | reference tray, reference cards, promotion controls | what a reference shows, importance, explicit use in the project, missing/original-file recovery                      |
| Review           | consumer workspace and review grouping              | summary heading, profile-shaped group names, confirmation actions                                                    |
| Checks           | consumer workspace and requirement rows             | observable checks, batch confirmation, custom-check guidance                                                         |
| Technology       | technology stage and decision card                  | profile-aware recommendation lead, decision state, alternatives                                                      |
| Readiness        | readiness presentation and workspace                | remaining actions first; raw check states and IDs under Technical details                                            |
| Portable project | portable controls and error mapping                 | save/open wording, calm privacy disclosure, preview, recovery actions                                                |
| Errors           | `/define` and portable-project helpers              | what happened and what the person can do next                                                                        |

## Writing guidance

Prefer one short helper sentence, and omit it when the question is already clear. Option labels must
read naturally with their question. Transitions should explain why the next section exists. Use
“Reticle recommends” only for an actual deterministic recommendation and “Based on the choices you
made” for deterministic derivation. Do not imply inference from arbitrary free text.

When adding copy, update the inventory and meaningful surface tests. Do not create a broad banned-
word system: assert the normal rendering boundary and keep technical diagnostics exact behind their
disclosure.

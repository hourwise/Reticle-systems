# Phoenix Migration

The migration follows controlled slices rather than a blind rewrite:

| Slice                                 | State                                                                                                                                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R0 preserve and inventory             | Current audit branch checkpoint tagged and archived; dedicated branch created when Git permissions were available                                                                                 |
| R1 target architecture                | Initial `packages/` structure established                                                                                                                                                         |
| R2 ProjectSpec core                   | Implemented                                                                                                                                                                                       |
| R3 Question Engine                    | Implemented                                                                                                                                                                                       |
| R4 profile questions                  | Initial Website and Game definitions implemented                                                                                                                                                  |
| R5 deterministic compiler             | Implemented with JSON and Markdown views                                                                                                                                                          |
| R6 technology rules                   | Initial catalogue and explanations implemented                                                                                                                                                    |
| R7 Website Profile                    | Initial Website question coverage plus readiness completeness checks implemented                                                                                                                  |
| R8 Game Profile                       | Initial Game question coverage plus readiness completeness checks implemented                                                                                                                     |
| R9 evidence model                     | Local SHA-256 hashing, content identity, upsert, and manual classification primitives implemented                                                                                                 |
| R10 Evidence Board                    | Local `/define` evidence board with metadata display and explicit classification controls implemented                                                                                             |
| R11 readiness and conflicts           | Readiness linter, direct contradiction detection, and visible constraint conflicts implemented                                                                                                    |
| R12 exporters                         | Initial Spec Kit-compatible exporter implemented                                                                                                                                                  |
| R13 WebMCP                            | Not started                                                                                                                                                                                       |
| R14 UI consolidation                  | `/define` is the first Phoenix consumer; legacy routes remain intact behind a lazy provider boundary                                                                                              |
| R15 legacy removal                    | Not started; legacy audit surface preserved                                                                                                                                                       |
| R16 guided definition                 | Implemented bounded C3B click-first questions, uncertainty/delegation semantics, and local reference tray                                                                                         |
| R17 consumer guided journey           | Implemented C3C bounded Website/Game intake, guidance-mode gating, deterministic proposals, consumer review grouping, and safe batch confirmation                                                 |
| R18 progressive consumer flow         | Implemented C3D staged post-intake flow, friendly profile-filtered reference classification, versioned named-colour vocabulary, progressive readiness disclosure, and current open-decision audit |
| R19 deterministic image evidence      | Implemented C4A local versioned PNG fact extraction with stable dimensions, aspect ratio, byte size, bounded palette facts, safe failures, and `EXTRACTED` authority                              |
| R20 deterministic text evidence       | Implemented C4B local UTF-8 plain-text and bounded Markdown facts with stable counts, structure records, explicit literals, safe failures, and `EXTRACTED` authority                              |
| R21 explicit evidence promotion       | Implemented C4C deterministic citations and human-explicit promotion of extracted evidence to user-stated candidates, notes, visual direction, constraints, and colour evidence                   |
| R22 local evidence source storage     | Implemented C4D browser-local, content-addressed IndexedDB custody with hash verification, reload restoration, safe missing/corrupt states, and deterministic C4A/C4B re-extraction               |
| R23 deterministic local HTML evidence | Implemented C4E bounded UTF-8 HTML structure facts with non-executing parsing, explicit literal metadata/records, safe failures, C4D persistence reuse, and EXTRACTED authority                   |
| R24 portable project bundle core      | Implemented C5A logical versioned bundle export/import with complete verified source closure, hash deduplication, canonical digest validation, bounded validate-before-commit restoration, and explicit collision/failure results |
| R25 deterministic `.reticle` container | Implemented C5B deterministic ZIP STORE packaging with fixed metadata, canonical entry order, strict in-memory parsing, path/CRC/method safety, container hashing, and delegation to C5A logical validation |
| R26 portable project save/open journey | Implemented C5C consumer-facing local save/open controls around the C5A/C5B pipeline, pre-import review and explicit confirmation, bounded failure/collision wording, deterministic download naming, and no-new-authority restoration |
| R27 profile-specific consumer journeys | Implemented C3E human-language remediation, genuine Website/Game journeys, canonical Mobile App support, deterministic profile checks, profile-aware readiness/technology/review boundaries, and compatibility/portable regressions |

The legacy audit surface remains intact until its behaviour has been classified
and migrated. Phoenix local definition does not require authentication or a
network connection.

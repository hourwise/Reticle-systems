# Phoenix C2 Browser Acceptance Checklist

## Status

REAL-BROWSER ACCEPTANCE NOT AVAILABLE — MANUAL CHECKLIST PROVIDED

The local Vite app was started with `npm.cmd run dev -- --host 127.0.0.1`. Port 5173 was already
occupied, so this run served `/define` at `http://127.0.0.1:5174/define`.

The bundled Playwright entry point was attempted with:

```text
bash C:/Users/USER/.codex/skills/playwright/scripts/playwright_cli.sh open http://127.0.0.1:5174/define
```

The host returned `Bash/Service/CreateInstance/E_ACCESSDENIED`. No WSL distribution was installed,
changed, or repaired. jsdom regression coverage remains the automated UI boundary in this
environment.

## Operator setup

1. Open the URL above in a real browser.
2. Open DevTools > Application > Local Storage and keep the `reticle:phoenix:latest-spec` entry visible.
3. Use a temporary browser profile or clear that one key before starting.
4. Record the exported JSON file from each journey for the import round-trip check.

## Acceptance journeys

- [ ] A — Website ready/export: start `WEBSITE`; enter the stable website fixture from
      `packages/project-spec/fixtures/characterisation.ts`; confirm every requirement and criterion;
      accept the recommendation; verify `READY_TO_BUILD`; export ProjectSpec and all current compiler
      files.
- [ ] B — Game ready/export: start `GAME`; enter the stable game fixture; confirm every
      requirement and criterion; accept the engine recommendation; verify `READY_TO_BUILD`; export
      ProjectSpec and compiler files.
- [ ] C — Incomplete resume: answer through at least two questions; reload the page; click
      `[ RESUME LAST SPEC ]`; verify profile, prior answers, and the next unanswered prompt are
      unchanged. Confirm the visible local-storage draft indicator.
- [ ] D — Conflict resolve: on a completed draft add `OFFLINE / MUST` and `REMOTE_API / MUST`
      constraints; verify the conflict says what conflicts and lists stable IDs; remove one constraint;
      verify the conflict and readiness blocker disappear.
- [ ] E — Technology rejection and alternative: reject the recommendation; verify
      `REJECTED`, no silent selected stack, and visible alternatives; choose an alternative; verify
      `ALTERNATIVE_ACCEPTED` and an explicit user decision.
- [ ] F — Earlier-answer recompute: use `[ BACK ]` or `[ CHANGE TECHNOLOGY PREFERENCE ]`, change
      an earlier answer, and verify dependent answers are pruned, irrelevant derived requirements are
      gone, unrelated requirements remain, and technology/readiness are recalculated.
- [ ] G — Evidence lifecycle: add an image or document; verify filename metadata and hash; classify
      it; reload; reclassify it; verify the content ID and hash stay stable; remove it; verify visual
      and asset references are safely removed. Add the same bytes under a different filename and verify
      deduplication.
- [ ] H — JSON round trip: export the current `project-spec.json`; import it from the start screen;
      verify the same profile, answers, requirements, decisions, evidence, constraints, and readiness.
      Re-export and compare canonical JSON/digest; malformed, future-schema, and structurally invalid
      files must show a visible recoverable error without silently resetting the current draft.

## Profile isolation and requirement decisions

- [ ] From Website, request `[ SWITCH TO GAME ]`; verify the warning names the pruned profile state;
      cancel once and verify no state changes; confirm once and verify no `website.*` answers or
      Website-only derived requirements leak into Game.
- [ ] Switch back to Website and verify only shared answers survive; Website questions resume as
      unresolved rather than inheriting Game answers.
- [ ] On the decision queue, use `[ EDIT WORDING ]`; save changed wording; verify the same entity ID,
      incremented revision, previous digest, unresolved requirement state, and missing criteria blocker.
- [ ] Verify `[ CONFIRM REQUIREMENT ]` does not confirm its criterion; then use
      `[ CONFIRM CRITERION ]`; verify the two readiness checks resolve independently.

## Accessibility and layout smoke checks

- [ ] Every visible text field, select, and file input has an accessible label; error and readiness
      messages are perceivable as text and exposed through alert semantics where appropriate.
- [ ] Use only keyboard navigation: focus reaches profile cards, Back, profile switch confirmation,
      technology controls, evidence controls, requirement controls, exports, and reset; Enter/Space
      activates buttons; focus is visibly styled.
- [ ] Change selected options and technology states using keyboard only; the state is expressed by
      text, not colour alone.
- [ ] Verify the 320px-wide and desktop layouts have no clipped controls or horizontal overflow;
      evidence and requirement rows remain usable.
- [ ] Verify controls are not nested interactive elements and every error leaves the draft
      recoverable.

## C3 Intelligent Precision visual acceptance

The C3 implementation uses the latest normative Stitch references listed in
`docs/RETICLE_UI_SPEC.md`. Keep the existing local draft and exported JSON available while
checking each surface.

- [ ] Landing (`/`) uses the warm light Intelligent Precision shell, says `Define before you build.`,
      shows `No model required. Same inputs, same rules, same result.`, and contains no chatbot or
      AI-generation positioning.
- [ ] New Project (`/define`) presents equal Website / Web application and Game cards. The visible
      Other / Future profiles card says `Coming later`, is disabled, and cannot start a project.
- [ ] Define starts with the question as the primary content and the Precision Inspector as
      secondary context. The Inspector shows actual ProjectSpec/readiness counts and state, with no
      percentage, confidence, or `Latest commit` language.
- [ ] The active question reveals at approximately 20–30ms per character, is practically capped at
      about 1.2 seconds, reveals fully on click or Enter/Space, and has no fake thinking/generating
      state. With `prefers-reduced-motion: reduce`, it is full immediately.
- [ ] Evidence (`/evidence`) shows local filename/type/hash metadata, area filters, and explicit
      canonical classification labels. No image-analysis or automatic-understanding claim appears.
- [ ] Requirements (`/requirements`) shows stable ID, priority, lifecycle, revision, wording,
      source, and acceptance-criterion state. Revised wording is not presented as confirmed.
- [ ] Readiness (`/readiness`) shows the exact linter lifecycle state and every blocking issue's
      stable ID, status, label, message, and related IDs. Check `INCOMPLETE`, `NEEDS_DECISIONS`,
      `CONFLICTING`, and `READY_TO_BUILD` with the existing fixtures where applicable.
- [ ] Technology displays recommendation, accepted, rejected, alternative accepted, and unresolved
      states distinctly. The accepted state says `Accepted by user`; no technology lead or fake
      confidence claim is shown.
- [ ] Exports use the existing compiler output. Verify `project-spec.json`, project documentation,
      requirement/evidence/technology registers, and `agents.md` as an implementation handoff for
      coding agents.
- [ ] At 320px and desktop widths, the top navigation collapses, the question remains primary, the
      Inspector moves below it, cards stack, and no core action requires page-level horizontal
      scrolling.
- [ ] Keyboard-only traversal reaches navigation, profile cards, question reveal, answer controls,
      inspector link, filters, exports, and reset. Focus is visible, labels are perceivable, and
      reduced motion removes reveal delay and nonessential transitions.

## C3B guided intake status

No C3B real-browser checklist checks were performed in this environment, so no manual acceptance
items are marked complete. Automated jsdom coverage exercises the new Website guided controls and
the Reference Tray paste boundary; it is not a substitute for real-browser acceptance.

## Result recording

Record each failed checkbox with the journey letter, visible state, exported digest (if relevant),
and the stable issue ID. Do not mark C3B accepted until the required real-browser checks pass and
both Website and Game exports validate.

Final browser status line:

REAL-BROWSER ACCEPTANCE NOT AVAILABLE — MANUAL CHECKLIST PROVIDED

## C3C consumer journey status

### Implementation acceptance

The C3C implementation checklist is represented by automated unit/component coverage and the
validation commands in the final report. It is not a claim that a human completed the browser
journey.

### Human product acceptance — NOT YET PERFORMED

Repeat these journeys in a real browser after clearing the local draft:

- [ ] Website — `Pickles and gherkins`: enter the name, choose the content purpose, choose
      `Anyone`, select browse/search/filter-or-sort/upload/share, choose the relevant content and
      ownership options, choose partial accounts, confirm the proposed pages and stored
      information, choose Phone/Tablet/Computer, choose search discoverability and accessibility,
      optionally use References, and keep technical guidance on the assisted default. Verify that
      there is no early project essay, no framework or hosting question, and that `Here's what
      Reticle understood` requires an explicit batch confirmation.
- [ ] Website — choose `Explain the options before I choose`; verify any technical explanation is
      human-readable and does not expose framework/provider jargon by default.
- [ ] Website — choose `Let me specify the technology myself`; verify detailed frontend/hosting
      preferences appear only after that choice, and verify `Use this` is still required before a
      recommendation becomes accepted.
- [ ] Game — use a deliberately vague idea such as `A strange game about a quiet room`; choose
      bounded genre/player-verb/dimension/camera/control/multiplayer/progression/art/platform
      answers, leave camera or multiplayer unresolved once, and verify uncertainty remains a
      visible decision rather than requirement prose.
- [ ] Across at least 10 consecutive questions, verify the existing presentation-only typewriter
      reveals quickly, completes on click or Enter/Space, and does not show fake thinking or
      generation.
- [ ] In the consumer review, verify no requirement IDs or catalogue/ruleset IDs lead the normal
      reading path; open `Technical details` and verify the stable audit information remains.
- [ ] Confirm the suggested checks in one explicit batch; verify custom comparison requirements
      remain individually reviewable and are not included in the deterministic criterion batch.

Record only checks actually performed. Do not mark this section complete from jsdom tests or from
the presence of the implementation alone.

## C3D progressive consumer flow status

The C3D remediation is implemented on the accepted C3C baseline. A new human browser journey has
not yet been performed, so no C3D checklist item is marked complete and this document makes no
automated browser-acceptance claim.

The fresh journey to perform is Website — `Pickles and Sausage`: complete intake; verify the
post-intake `Your first project definition is ready to review.` state; add a pasted screenshot,
URL, and named colours; classify the references before review; verify no raw HEX appears until the
exact path is opened; confirm the grouped review; verify the transition to Checks and absence of a
premature `No deterministic checks are ready to confirm yet.` state; accept checks; accept the
technology recommendation; inspect short Readiness and expand `See technical checks`; then export.
Also verify the Website area list contains no Game-only areas and that normal stages contain no raw
boundaries, IDs, rulesets, catalogues, or linter terminology.

HUMAN PRODUCT ACCEPTANCE: NOT YET PERFORMED

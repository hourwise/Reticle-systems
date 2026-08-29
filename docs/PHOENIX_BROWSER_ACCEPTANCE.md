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

## Result recording

Record each failed checkbox with the journey letter, visible state, exported digest (if relevant),
and the stable issue ID. Do not mark C2 accepted until all required journeys pass and both Website
and Game exports validate.

Final browser status line:

REAL-BROWSER ACCEPTANCE NOT AVAILABLE — MANUAL CHECKLIST PROVIDED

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

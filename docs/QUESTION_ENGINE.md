# Question Engine

Question definitions are declarative records with profile, category, prompt,
answer type, options, applicability conditions, dependencies, produced paths,
validation, and follow-up metadata.

`getNextQuestion()` filters by the selected profile, checks dependencies and
applicability, and returns the first unanswered required question. No language
model is involved in question selection.

The first definitions are in `packages/profiles`: common project questions plus
Website and Game profile questions. Profile-specific questions share the same
ProjectSpec core.

# Technology Rules

Technology recommendations use a versioned catalogue and deterministic rules.
The sequence is:

1. filter by project type and hard preferences;
2. score platform fit, profile signals, team size, budget, licence, and explicit preferences;
3. sort by score and stable catalogue ID;
4. record reasons, triggered requirement IDs, excluded alternatives, ruleset
   and catalogue versions;
5. wait for an explicit user decision.

The decision record keeps the recommendation separate from the human action:
accepting the recommendation, rejecting it, and accepting an evaluated
alternative have distinct `userDecision.type` values. Regeneration preserves a
decision that is already user-confirmed or rejected.

The initial catalogue covers Vite + React, Next.js, SvelteKit, Godot, Unity, and
Unreal Engine. The catalogue is intentionally data-shaped so future releases
can update market facts without changing the ProjectSpec contract.

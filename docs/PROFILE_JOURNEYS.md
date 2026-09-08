# Reticle Profile Journeys

## Purpose

C3E gives Reticle three real project journeys:

- **Website** — pages, content, and things visitors should be able to do.
- **Game** — a playable experience with controls, challenges, and progression.
- **Mobile app** — an app designed for phones or tablets, including offline and
  device features.

The profile changes the questions, requirement wording, review groups,
readiness inputs, and technology area. It does not create a second semantic
model. All three journeys build the same canonical `ProjectSpec`.

## Shared kernel

The genuinely universal opening is deliberately small:

1. project name;
2. broad purpose;
3. intended audience;
4. optional references;
5. how much technical choice Reticle should explain or recommend.

After this short opening, the active profile owns the domain questions. A
profile-specific answer is stored under a stable, profile-owned question ID.
The question engine, normalization, persistence, compiler, readiness linter,
and portable-project layers remain shared.

The interaction order remains structured first: select, multi-select, confirm,
modify, then type when a bounded choice is not enough. Assisted mode keeps
technology choices out of the early definition path. Free text is an escape
hatch, not the default questionnaire format.

Shared questions are only shared when they have both shared meaning and shared
vocabulary. Audience is universal as a ProjectSpec concept, but its answer
choices are not universal: Website and Mobile may use the business-shaped
audience vocabulary, while Game owns a player-facing audience question.

## Website profile

Website questions cover visitor actions, content types, content ownership,
accounts, pages, stored information, forms/submissions, online connections,
payments, device sizes, accessibility, search visibility, and (only in Expert
guidance) hosting and frontend preferences.

Questions that depend on a capability are conditional. For example, account
choices appear only when an action such as saving favourites, uploading, or
signing in needs them. Form and online-service choices appear only when the
selected visitor actions make them relevant. Page and stored-information
proposals are deterministic and require an explicit confirmation or edit.

Website requirements use the noun **website** and are reviewed in concepts
such as What people can do, Pages and content, Accounts and data, Forms and
connections, and Devices.

## Game profile

The first Game-specific question follows the project name and asks **What kind
of experience are you making?** with player-facing choices such as exploring,
solving puzzles, fighting or competing, building, surviving, storytelling,
racing, or cooperating. Game does not reuse the Website/Mobile
`common.primary-purpose` question. An older Game answer stored under that ID
is retained as compatibility history, but it is not treated as new Game
meaning or used to infer combat, multiplayer, or technology.

The next Game question asks **Who do you expect to play this game?** with a
bounded vocabulary such as a broad range of players, younger players, adults,
experienced players, a particular community, or just the creator and people
they know. This is stored under `game.audience`. It describes the intended
players only; it does not infer difficulty, combat, multiplayer, monetisation,
platform, technology, age rating, or accessibility requirements. Older Game
answers under `common.audience` remain readable as history and are never
silently converted into the new Game meaning.

Game questions then cover genre, player verbs, challenge/opposition, combat when
combat is selected, outcome, presentation, camera, controls, multiplayer,
progression, world structure, saving when persistent progress is relevant,
platforms, audio, performance, visual direction, and (only in Expert
guidance) engine preference.

Game experience, genre, and player mode are explicit multi-select questions:
hybrid genres, several kinds of play, and games that support both solo and
multiplayer play can all be recorded without collapsing to the first choice.
Selections are deduplicated and stored in stable definition order. Camera,
presentation dimensions, outcome, progression, and other genuinely exclusive
choices remain single-select. A historical scalar Game answer remains readable
when loaded; it is not destructively migrated just because a question now
accepts several values.

Combat is not assumed. Multiplayer is not assumed. A world or campaign that
does not carry progress forward does not receive the save follow-up. Website
concepts such as SEO, site content administration, and web forms are not part
of the normal Game journey.

Game requirements use the noun **game** and are reviewed in concepts such as
Player experience, Core play, Controls, World and progression, Save and
multiplayer, and Platforms.

## Mobile app profile

Mobile App questions cover the app purpose, phone/tablet targets, iOS/Android
targets, accounts, offline use, device features, retained information,
notifications, payments, background activity, online services, accessibility,
and distribution routes.

Mobile retains the shared audience question. Its choices remain appropriate for
apps made for customers, members, a team or organisation, or a wider public;
the Game-specific player vocabulary is not needed for this profile.
This R3 audit leaves Mobile unchanged because that vocabulary has shared meaning
for the Mobile journey; the Game defect is vocabulary-specific rather than a
general rule that every profile needs its own audience question.

Assisted wording asks about user-visible needs: for example, “Should the app
still work without an internet connection?” and “Which device features should
the app use?” It does not expose low-level permission or API terminology.

Mobile requirements use the noun **app** and are reviewed in concepts such as
What the app does, Devices and platforms, Accounts and data, Offline and device
features, Notifications, and Distribution. The camera as a device feature is
kept distinct from a Game camera or viewpoint.

## Conditional questions

Applicability is deterministic and is evaluated from the current canonical
answer set. When a prior answer changes, normalization removes answers,
unresolved records, decisions, and derived requirements belonging only to the
now-irrelevant question. Rebuilding a saved draft follows the same policy.

This prevents irrelevant follow-ups without guessing what the user meant:

- no Website account-dependent action means no account follow-up;
- no Website submission-capable action means no forms follow-up;
- no Game combat challenge means no combat follow-up;
- short Game runs without persistent progression mean no save follow-up;
- a Mobile App never receives Website SEO or Game camera/progression questions.

## Profile-specific construction and checks

Structured profile answers create requirements with profile-owned source IDs,
appropriate categories, and the existing authority/lifecycle semantics.
Known structured origins may receive a deterministic check, such as a website
working without payment details, a player completing core actions with the
selected controls, or an app working with the internet connection disabled.

Negative meanings are checked as absences or restrictions: no payments, no
account, no online service, no combat, and no background activity do not
receive a positive feature-exists check. If a custom or arbitrary free-text
statement lacks enough structured information for a meaningful check, the UI
says **This one needs a check** and lets the person write an observable check.
Reticle never interprets arbitrary prose as a semantic fact merely to fill the
check field.

## Consumer-language boundary

Canonical IDs, enums, authority, provenance, ruleset versions, and diagnostic
details remain available for audit and export. Normal definition, review,
checks, technology, and readiness surfaces use ordinary domain language:

| Internal concept | Consumer presentation |
| --- | --- |
| Requirement candidate | Make this something the project needs to do |
| Project note | Keep it as a note |
| Visual direction | Use this as a design reference |
| Project boundary | Treat this as a project rule |
| Acceptance criterion | How we’ll check it |
| MUST / SHOULD / COULD / WONT | Essential / Important / Nice to have / Out of scope |

Raw IDs are disclosed only through an explicit Technical details section.
Semantic authority remains unchanged by these labels.

When a reference is adopted, exact wording can use a selected source passage
directly. Rewritten requirement wording is visibly required only in edit mode.
Design-reference adoption requires the person to say which part matters and
add a short carry-forward note; this is an intentional human-input boundary,
not hidden image understanding. Disabled adoption actions explain the missing
choice beside the action.

## Question identity and compatibility

Question IDs are stable saved-project behavior. Existing Website and Game IDs
retain their prior meaning. New C3E questions use new, profile-owned IDs such
as `website.forms`, `game.challenge`, and `mobile.offline`; they are not
aliases for older questions. Legacy Website/Game answer sets continue through
the existing compatibility path, while new required questions are only
required for fresh journeys or when their profile-specific meaning is present.

`MOBILE_APP` is an additive canonical project type. It is accepted by the
ProjectSpec contract and schema, normalized and serialized with the same
schema policy, compiled by the existing compiler, checked by the profile-aware
readiness linter, and represented in the existing logical bundle and `.reticle`
container. No C5A or C5B format version change is needed.

## Interaction-density characterization

The following counts use representative complete assisted fixtures. “Bounded”
includes choices, multi-selects, and deterministic proposal confirmations;
“conditional encountered” counts relevant conditional prompts shown in that
fixture. Each journey has one required free-text answer: the project name.

| Profile | Required questions | Bounded interactions | Required free-text | Conditional encountered |
| --- | ---: | ---: | ---: | ---: |
| Website | 15 | 14 | 1 | 6 |
| Game | 19 | 18 | 1 | 0 shown; combat and save suppressed |
| Mobile app | 18 | 17 | 1 | 0 |

These are intentionally not minimized counts: each selected domain capability
must be represented well enough to affect requirements, readiness, or later
technology decisions. The fixtures do not introduce long required essays.

## Extending profiles later

A future profile must be added only as an explicit canonical `ProjectType`,
with its own definition, stable question IDs, conditional rules, requirement
construction, checks, readiness inputs, technology area, review groups,
characterization fixture, and compatibility tests. It must not be implemented
as a UI-only card or as a fallback branch that silently inherits Website
semantics. C3E intentionally adds no fourth profile.

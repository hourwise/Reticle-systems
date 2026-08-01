# Documentation Hierarchy — Reticle Systems

**Last updated:** 2026-08-01

---

## Tier 1 — Binding Architectural Decisions

| Document | Status |
|---|---|
| [ADR-0035](ADR-0035-EVIDENCE-GROUNDED-LAUNCH-STUDIO-AND-DYNAMIC-VALIDATION.md) | Accepted for implementation planning |
| [ADR Index](ADR_INDEX.md) | Canonical ADR listing |

---

## Tier 2 — Canonical Product and Build Truth

| Document | Status |
|---|---|
| [Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md](Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md) | **Canonical.** Product scope, architecture, roadmap, feature inventory. |
| [CURRENT_BUILD_STATUS.md](CURRENT_BUILD_STATUS.md) | **Canonical.** What is actually implemented, inspected 2026-08-01. |
| [ROADMAP.md](ROADMAP.md) | **Canonical.** Ordered, dependency-aware implementation sequence. |
| [WORK_STILL_TO_BE_DONE.md](WORK_STILL_TO_BE_DONE.md) | **Canonical.** Outstanding work + blocker-clearing instructions (2026-08-01). |

---

## Tier 3 — Operational Documentation

| Document | Purpose |
|---|---|
| [README.md](README.md) | Quick start, stack, project structure |
| [AI_INDEX.md](../AI_INDEX.md) | Agent/new-contributor orientation |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Current and target architecture |
| [SECURITY.md](SECURITY.md) | Non-negotiable security requirements |
| [PRIVACY.md](PRIVACY.md) | Data handling and retention |
| [AGENT_RULES.md](AGENT_RULES.md) | Rules for AI coding agents |
| [TESTING_AND_VERIFICATION.md](TESTING_AND_VERIFICATION.md) | Test status, commands, manual checklist |

---

## Tier 4 — Historical and Superseded Material

These documents are retained for provenance. They are not authoritative for current implementation or architecture. Where they conflict with Tier 2 documents, the Tier 2 documents take priority.

| Document | Original purpose | Current status |
|---|---|---|
| [BuildProof_Source_of_Truth_Build_Plan.md](BuildProof_Source_of_Truth_Build_Plan.md) | Original BuildProof build plan | Superseded by Unified Source of Truth. Historical input. |
| [Reticle Systems — Source of Truth.md](Reticle%20Systems%20—%20Source%20of%20Truth.md) | Early Reticle Systems vision | Superseded by Unified Source of Truth. Historical input. |
| [Reticle Systems Addendum — ODIN Voice.md](Reticle%20Systems%20Addendum%20—%20ODIN%20Voice.md) | Voice/accessibility planning | Integrated into Unified Source of Truth. Historical input. |
| [Reticle Systems Addendum — Guided Build intelligence.md](Reticle%20Systems%20Addendum%20—%20Guided%20Build%20intelligence.md) | Guided build planning | Integrated into Unified Source of Truth. Historical input. |
| [RETICLE_SYSTEMS_RESEARCH_AND_ROADMAP.md](RETICLE_SYSTEMS_RESEARCH_AND_ROADMAP.md) | Research and feature brainstorming | Historical input for ADR-0035. Not authoritative. |
| [27_BuildProof_Product_Strategy_and_Differentiation.md](27_BuildProof_Product_Strategy_and_Differentiation.md) | Product strategy notes | Integrated into Unified Source of Truth. Historical input. |
| [04_AI_Project_Maintenance.md](04_AI_Project_Maintenance.md) | AI maintenance standards | Historical input. Principles preserved in AGENT_RULES.md. |
| [development philosophy.md](development%20philosophy.md) | Development philosophy notes | Integrated into Unified Source of Truth. Historical input. |
| [idea architect.md](idea%20architect.md) | Early Idea Architect concept | Historical input. |
| [Idea Architect — Build Plan & Technology stack.md](Idea%20Architect%20—%20Build%20Plan%20&%20Technology%20stack.md) | Idea Architect build plan | Historical input. Planned module, not implemented. |
| [ODIN rules.md](ODIN%20rules.md) | ODIN development rules | Integrated into AGENT_RULES.md. Historical input. |

---

## Proposed Future Directory Structure

```text
docs/
  adr/                  # All ADRs (ADR-NNNN.md)
  README.md             # Quick start
  AI_INDEX.md           # Agent orientation (root level)
  ARCHITECTURE.md       # Architecture
  CURRENT_BUILD_STATUS.md
  ROADMAP.md
  TESTING_AND_VERIFICATION.md
  SECURITY.md
  PRIVACY.md
  AGENT_RULES.md
  Reticle_Systems_Unified_Source_of_Truth_Build_Plan.md
  historical/           # All Tier 4 documents moved here
    (legacy documents)
```

**Note:** The proposed directory restructure is not applied in this documentation pass. Historical documents remain in place with header notices.
# Web client — project overview

The canonical specification, architecture, data model, agent roles, roadmap and QA gates live in [CocktailAdvisorBackend/docs](https://github.com/devilseye/CocktailAdvisorBackend/tree/develop/docs). Merge the upstream documentation PR first; do not rely on outdated local mock data as a source of business rules.

## Scope
The web client is the first MVP client. CA-01 updates the technical baseline to the current compatible Angular 22 + Material stack; see [the baseline report](BASELINE.md) for versions, reproducibility and quality gates. No feature FE coding before UX/UI gate: flow diagrams, responsive desktop/tablet/mobile wireframes, visual design and states reviewed by owner. Backend/OpenAPI is canonical. See root AGENTS.md for engineering workflow.

## Staged delivery
Baseline → UX/UI approval → shell/auth/catalog → recipe/profile/favourites → bar and recommendations/editor/media → moderation/admin/notifications → full regression, security, load and release readiness. Cross-repo PRs depend on a documented version of API. No functionality is certified by this documentation-only change.

# Cocktail Advisor — web agent rules

Read the canonical project documentation in [backend docs](https://github.com/devilseye/CocktailAdvisorBackend/tree/develop/docs) (PR for the matching documentation version must be merged first), and [local guide](docs/README.md). No new product scope or design-specific implementation before the owner approves the responsive UX/UI design. Baseline repair may be separately assigned. Use Angular + Material and TypeScript, actual backend REST/OpenAPI, no substitute mock as completed feature. Keep client contract aligned with backend, do not duplicate business decisions or assume client-side checks provide security.

## Rules
- Adapt PC/tablet/mobile from MVP; implement states/loading/error/empty and accessible keyboard/focus. Follow approved UX and design system. No permanent styles before design review.
- Reuse types/components and validated API contracts; server pagination, filters, stable sorting; no unnecessary parallel/repeated requests. Avoid loading entire catalog. Preserve entered form data on failed save; clear stale invalid selections with field error, use actionable Russian text (language subject to confirmation). Test async/race handling.
- Guest vs authenticated vs role-specific access and content visibility enforced server-side; no private media/email/bar/recipe leak through client cache or URLs; do not send ID token as API auth.
- Preserve original quantities in UI, convert only compatible units, never invent indefinite measure equivalence. Distinguish exact/twist/almost and user saved variations. 
- Separate branch/PR per approved stage; local lint/unit/build, integration with actual backend/Keycloak and browser checks before CI. Independent QA/review and real desktop/mobile web demos; report errors and limitations. No unnecessary CI/temporary QA branch, no auto-merge. No confidential data or secrets in repo. Owner merges PRs.

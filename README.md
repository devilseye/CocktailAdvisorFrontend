# Cocktail Advisor — web prototype

[![Angular CI](https://github.com/devilseye/CocktailAdvisorFrontend/actions/workflows/nodejs.yml/badge.svg?branch=develop)](https://github.com/devilseye/CocktailAdvisorFrontend/actions/workflows/nodejs.yml)

The project is still a technical prototype: existing pages load local mock JSON, not the future backend. Product UX/API functionality starts after its approved stages.

## Baseline tooling (CA-01)

Node.js `24.24.0` (`.nvmrc`), npm `12.2.0`, Angular `22.3.4`, CLI/build `22.3.2`, Material/CDK `22.3.6`, TypeScript `6.0.3`. Angular 22 compatibility: [official matrix](https://angular.dev/reference/versions).

```sh
nvm use
npm install --global npm@12.2.0 --ignore-scripts --no-audit --no-fund
node scripts/verify-install-scripts.mjs --lock-only
npm ci
node scripts/verify-install-scripts.mjs
npm start
```

Open http://localhost:4200. Only the current mock screens are expected.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/production-smoke.mjs
CHROME_BIN=/path/to/google-chrome node scripts/browser-smoke.mjs
npm audit --audit-level=high
node --test scripts/*.test.mjs
```

The production smoke validates the generated app and local assets. Browser smoke serves the production bundle on a temporary loopback port (not a deployable server) and checks existing desktop/mobile prototype routes; `CHROME_BIN` is mandatory. Tests use the Angular CLI's standard Vitest/jsdom builder and automatic spec discovery. No obsolete Protractor/Karma command remains.

See [baseline evidence, security and CI gates](docs/BASELINE.md), [local guide](docs/README.md), and [central project documentation](https://github.com/devilseye/CocktailAdvisorBackend/tree/develop/docs).

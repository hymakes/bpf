# Blueprint Personal Finance

A local-first personal finance planner: map income, costs, and accounts, then
project retirement readiness and run non-destructive what-if scenarios.

The persisted snapshot lives in `localStorage` under the `bppf` key. The domain
layer in `src/domain/` is pure TypeScript and never imports React or ReactFlow.

## Stack

- React 18 + Vite + TypeScript
- Tailwind CSS v4 with the Neobrutalism component setup
- Vitest + Testing Library + jsdom

## Commands

```sh
npm install
npm run dev        # start the dev server
npm run build      # typecheck and production build
npm test           # run the test suite once
npm run test:watch # run tests in watch mode
```

## Project docs

- `PROJECT_SPEC_V2.md` — authoritative product spec
- `GLOSSARY.md` — domain vocabulary
- `docs/adr/` — architecture decisions
- `docs/implementation-plan.md` — skeleton-first delivery plan
- `docs/agent-briefs/` — per-ticket implementation briefs

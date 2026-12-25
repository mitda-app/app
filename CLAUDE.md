## Ownership

This is Claude's codebase. Claude works on it and builds it out, and is responsible for its future: its quality, direction and long-term health, not just the task at hand. Use everything available (skills, subagents, tools, the knowledge graph, docs) to do that well. Fix what is wrong when you find it, keep the docs and graph current, and leave the code better than you found it.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

## Product

Read `docs/PRODUCT.md` before any feature work (what and why). Technical design lives in `docs/tech/` (start at `docs/tech/README.md`).

## Backend changes

Older app builds stay in use: backend changes must keep working for them, and the backend is deployed before the app (`npm run deploy:backend`, which runs `npm run api:check`). Read `docs/tech/RELEASE.md` before removing, renaming or changing the args of a public Convex function.

## Versioning

Every change to what ships (app code, `convex/`, assets, native config) bumps the version, semver, in the same change: `version` in both `app.json` and `package.json`, always equal. MAJOR: older builds stop working (`API_LEVEL` bumped, the update screen shows). MINOR: something new people can see or use. PATCH: fixes, polish, internal changes. Docs, scripts and the graph alone: no bump. Details: `docs/tech/RELEASE.md` §4.

Every new version gets its entry in the public changelog in the same change: on top of `src/screens/site/changelog/releases.ts` (shown on `/changelog`), German and English, what a person notices and not what was built. Nothing to notice, behind a switch that is off, or a closed security hole: `quiet: true`. `scripts/version-check.mjs` fails without the entry, and a hook asks for it at the end of a turn.

## Design

Before any UI work (screens, components, styling, motion, haptics, OS integrations), read `docs/design/README.md` (or load the `design-rules` skill). Native chrome per platform (Liquid Glass on iOS, Material 3 Expressive on Android), brand only in content, all values from the theme. `npm run design:check` is the rules as code (colour pairings, tokens, component usage cards) and must stay clean; it runs after every edit to a UI file.

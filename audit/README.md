# Dragonfall Numeric Audit Harness

This directory is an independent audit layer. It must not become a runtime dependency of the game.

## Run

Windows: double-click `audit\run-audit.bat`.

Cross-platform: `node audit/run-audit.js`.

Individual steps: 

```bash
node audit/scan-project.js
node audit/skill-cast-probe.js
node audit/synergy-coverage.js
node audit/skill-panel-diff.js
node --test audit/tests/*.test.js
```

No npm packages are required; the tests use Node's built-in `node:test` runner.

## Design boundaries

- `reference/reference-engine.js`: pure functions; no imports from `game.js`.
- `adapter/load-game-snapshot.js`: test-only adapter that loads the actual game in a VM with a minimal DOM shim and exposes selected live functions/state. It is the only audit module allowed to execute the game implementation.
- `rules/rule-registry.json`: explicit separation between current Dragonfall behavior, verified D2 rules, and custom rules requiring design confirmation.
- `reports/field-registry.json`: generated static inventory of player fields, equipment stat keys, skill IDs, and function locations.
- `reports/player-field-registry.md`: categorized register of all discovered player fields and read/write locations.
- `reports/dependency-graph.md`: attribute dependency chains, refresh points and unresolved branches.
- `reports/weapon-ed-audit.md`: weapon ED / off-weapon ED calculation order and confirmed Aldur data correction.
- `reports/skill-synergy-audit.md`: skill cast coverage and synergy implementation status.
- `reports/skill-panel-diff.json` and `skill-panel-diff.md`: candidate differences between displayed skill damage ranges and actual hit/projectile inputs.
- `reports/issues.json`: reproduced discrepancies and unresolved rule questions.
- `tests/`: fixed reference tests and differential tests against the actual current game code. `skill-prerequisites.test.js` audits all 210 skill prerequisite edges, cycle/level/tree consistency, known D2 chains and HUD structure.
- `skill-cast-probe.js`: probes all 210 current skill cast entry points and records observable effects.
- `synergy-coverage.js`: inventories skill synergy text and separates parsed damage-per-level clauses from unresolved non-damage/ambiguous clauses.
- `reports/skill-prerequisite-audit-2.21.md`: root-cause and verification record for the 2.21 skill prerequisite correction.
- `run-audit.js` / `run-audit.bat`: one-command regression runner for scanning, skill probes, synergy coverage, panel differences and all Node tests.

## Safety rule

A test named `live-differential` may intentionally assert that current game output differs from a D2 reference. Such a test is a defect reproduction, not a green-light acceptance test. Do not change its expected value to make the game pass. After a confirmed repair, convert it into an equality assertion and retain the pre-fix case as a regression fixture.

- `tests/summon-lifecycle.test.js`: 2.22 menu 4+5 layout, summon caps/replacement/HP/lifetime, Hydra stacking, trap caps, Thunderstorm/Hurricane and Blade Shield refresh; 2.25 adds no-enemy following, leash teleport, automatic summon attacks, enemy taunt redirection, mobile companion following and stationary Hydra behavior.

# AGENTS.md

The strict Fallow core of my projects. A setting that two projects share lives here, and a project keeps only what its stack or its product forces.

- `config.jsonc` takes a decision on every rule of the installed Fallow. A rule is `error`, or it keeps its reason in a one-line comment. `tests/config.test.ts` names a rule that a new release adds.
- Outside `rules`, write an option only when its value differs from the default of Fallow.
- An array replaces the one of this package in the project that sets it. Leave a list out of the core when a project has to complete it.
- Try a stricter setting on every project before you release it: `pnpm pack`, then install the archive there.

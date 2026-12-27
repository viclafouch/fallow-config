# AGENTS.md

The strict Fallow core of my projects. A setting that two projects share lives here, and a project keeps only what its stack or its product forces.

- Every rule of the installed Fallow is `error`, `warn` or `off`, under a one-line comment that says what it catches. A rule that does not fail gets a second line, `Off because` or `Warn because`, with a fact: a weak excuse means `error`. Set a group rather than each of its rules, and leave out a rule that is `error` by default. `tests/config.test.ts` names a rule that a new release adds.
- Oxlint and TypeScript come first: a rule that one of them already enforces is `off` here, with the name of the rule that holds it. Prove it on a small file before you hand a rule over.
- Outside `rules`, write an option only when its value differs from the default of Fallow.
- An array replaces the one of this package in the project that sets it. Leave a list out of the core when a project has to complete it.
- Try a stricter setting on every project before you release it: `pnpm pack`, then install the archive there.
- The title of a pull request picks the next version: `fix:`, `feat:` or `feat!:`. The merge of the release pull request sends that version to npm, where it waits until I run `pnpm stage approve`. GitHub holds the checks of that pull request until I approve them. Read its number before the merge: a `BREAKING CHANGE:` line in a description makes it a major.

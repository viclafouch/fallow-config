# @viclafouch/fallow-config

The strict [Fallow](https://fallow.tools) config of my projects: unused code, copies, complexity, architecture and security.

## Setup

1. Install the packages:

   ```bash
   pnpm add -D @viclafouch/fallow-config fallow
   ```

2. Create `.fallowrc.jsonc`:

   ```jsonc
   {
     "$schema": "./node_modules/fallow/schema.json",
     "extends": "npm:@viclafouch/fallow-config"
   }
   ```

   A published package has callers outside the repository, so it extends the other file:

   ```jsonc
   {
     "$schema": "./node_modules/fallow/schema.json",
     "extends": "npm:@viclafouch/fallow-config/published.jsonc"
   }
   ```

3. Add the script to `package.json`, and call it from `check`:

   ```json
   {
     "scripts": {
       "fallow": "fallow --skip-analyses health && fallow health --css --complexity --format compact && fallow dead-code --production --only-rules unused-file,unused-deps,misplaced-deps && fallow security"
     }
   }
   ```

   The first command checks the code, the copies and the architecture. The second one checks the complexity, the styles, and the exceptions that no function needs any more. The third one finds what only the tests keep alive, and the last one what an attacker could reach.

   A bare `fallow` measures the health too, and prints the score of each file: hundreds of lines around the few findings. `--complexity` keeps the findings, the warnings and the exit code.

4. Audit each commit in `lefthook.yml`:

   ```yaml
   output:
     - failure
     - execution_out

   pre-commit:
     jobs:
       - name: every check
         run: pnpm run check

       - name: audit of the staged change
         run: pnpm exec fallow audit --staged --quiet
   ```

   `execution_out` prints the warnings of a check that passes. `--quiet` keeps what the change adds, and leaves out what was there before.

5. Audit each pull request in the CI, on a checkout with its full history:

   ```yaml
   - run: pnpm exec fallow audit --base "$BASE" --fail-on-weakening=test-weakened,threshold-lowered,suppression-added,security-check-removed,trusted-file-edited
   ```

   The list repeats the one of this package, so `"failOnWeakening": false` in the `.fallowrc.jsonc` of the project does not turn the gate off.

   The gate does not read an npm config, so it never sees what the project's own file relaxes on top of it: a rule turned off, a new `ignoreExports` or `ignorePatterns`, or `extends` removed. Read each change of `.fallowrc.jsonc` yourself.

6. Add `.fallow/` to `.gitignore`.

## Exceptions

A project keeps in its own `.fallowrc.jsonc` what its stack or its product forces, each exception with its reason in a comment. An object merges with the one of this package, and an array replaces it.

The versions it needs are the `engines` and the `peerDependencies` of [`package.json`](package.json).

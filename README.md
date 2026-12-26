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

   A published package has callers outside the repository, so it adds:

   ```jsonc
   {
     "includeEntryExports": false,
     "testOnlyExports": { "includeTypes": false }
   }
   ```

3. Add the script to `package.json`, and call it from `check`:

   ```json
   {
     "scripts": {
       "fallow": "fallow && fallow dead-code --production --only-rules unused-file,unused-deps,misplaced-deps && fallow security"
     }
   }
   ```

   The second command finds what only the tests keep alive, and the third one what an attacker could reach.

4. Audit each commit in `lefthook.yml`:

   ```yaml
   - name: audit of the staged change
     run: pnpm exec fallow audit --staged
   ```

5. Audit each pull request in the CI, on a checkout with its full history:

   ```yaml
   - run: pnpm exec fallow audit --base "$BASE"
   ```

6. Add `.fallow/` to `.gitignore`.

## Exceptions

A project keeps in its own `.fallowrc.jsonc` what its stack or its product forces, each exception with its reason in a comment. An object merges with the one of this package, and an array replaces it.

## Requirements

- Node.js >= 26
- `fallow` 4.0.1 or later

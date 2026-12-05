# Deployxa copy

## Status

Not deployed yet. This is the deployment plan for the `next` branch, as a second copy of By the Book. The CLI must
run from a clean export because Deployxa CLI 1.0.4 uploads the entire current folder and has no ignore file. Keep
`.env*`, `.git`, `node_modules`, `.next`, and local data out of that upload. Do not set `ANTHROPIC_API_KEY` on this
copy: published results are available without it, but a URL without a published result will get the app's
unavailable response from `/check`.

## Deploy

The official Next.js guide says Deployxa detects Next.js and uses `npm run build` / `npm run start`; no config file
is required. The exact install and deploy commands are:

```sh
npm install -g @deployxa/cli
deployxa login
deployxa deploy
```

Run these in the clean export containing the checked-out `next` source. The first `deployxa deploy` creates a
project named after the folder, links it, uploads the source, and follows the build. Use `deployxa status` for its
URL and `deployxa logs --live` to inspect build/runtime output. To redeploy after exporting newer `next` content,
open the same Deployxa project folder, refresh its checked-out files, and run `deployxa deploy` again.

## Free plan and prize

Deployxa's official docs list the free plan as no time limit and no card, with three projects, shared CPU, 512 MB
RAM, 1 GB storage, and a free `*.deployxa.online` URL. Free apps idle after 20 minutes; the next visit has a cold
start. The CLI build and app memory/storage limits need to be checked on the actual deployment; no deployment has
run yet, so there is no limit failure to report.

GenHacks' current prize plan lists a **Best Use of Deployxa** prize and says to opt in if the project is deployed
there. Confirm the live Devpost entry requirements before submission.

## What to check on the copy

After deployment, open the home page, `/judges` (if present on `next`), one published school page, `/es`, and
`/api/v1/stats`. Confirm the visible data is labelled accurately. Published examples should work without an AI key;
new, uncached handbook checks need the Anthropic key and must remain unavailable on this copy.

## Uses supported by Deployxa's docs

- Keep a separate judge-facing preview deployed from `next`, with independent release history and rollback.
- Use the documented deployment logs and health-checked release flow to inspect a build and recover a previous
  working release.
- If we later want controlled deploy operations, use Deployxa's documented MCP server with the account's existing
  permissions; keep it out of this task's CLI deployment path.

## Official references

- [Deployxa quickstart](https://deployxa.com/docs/quickstart) — CLI install/login/deploy, full-folder upload, free
  plan, status/logs and rollback.
- [Deployxa Next.js guide](https://deployxa.com/deploy/nextjs) — Next.js support and detected build/start commands.
- [Deployxa FAQ](https://deployxa.com/docs/faq) — free-plan storage, idle behavior and limits.
- [GenHacks Devpost](https://genhacks-open.devpost.com/) — current event rules and prize listing.

# Infrastructure

The resources the gallery runs on are declared as code in the repo; do NOT make changes by clicking in web UIs:

- **[OpenTofu (`infra/`)](#opentofu)**: databases, buckets, DNS, AWS backups
- **[Wrangler (`api/wrangler.jsonc`)](#wrangler)**: Cloudflare Worker
- **[GitHub (`scripts/github-setup.sh`)](#github)**: repo settings
- **[Manual steps](#manual-steps)**: that cannot be configured via code

## OpenTofu

`infra/` holds the config for everything outside the Worker: the zone and its settings once, the backup token, the AWS bucket and key the backups go to, and each environment's database, buckets, the CORS rule and event notification uploads need, queues and signing token through the `environment` module, one instance per entry in `local.environments`, whose key is the environment's name and the prefix of everything in it. Its `d1_database_ids` output is what `api/wrangler.jsonc` binds.

```bash
scripts/tofu.sh plan
```

`scripts/tofu.sh` hands its arguments to `tofu` along with the account API token named `CLOUDFLARE_TERRAFORM_API_TOKEN` in `api/.dev.vars`, kept out of `CLOUDFLARE_API_TOKEN` because Wrangler would pick that up over the `tacocat` profile; it needs Account API Tokens Write as well as its resource permissions, since it makes the signing tokens. The AWS provider takes the AWS CLI's credentials, whichever profile or session `aws configure export-credentials` resolves, so the CLI has to be signed in to the gallery's AWS account.

**The providers** are about a gigabyte, so the script and the lint's `tofu validate` keep them in one cache for every checkout on the machine, `~/.cache/opentofu/providers` (`scripts/tofu-cache.sh`), and `tofu init` links a worktree's from there. Only a version the cache lacks is downloaded, so the first init after a provider bump needs the network and the rest do not. OpenTofu never removes a version from the cache: delete the directory to shed old ones, and the next init fills it again.

**Where the Cloudflare provider falls short:** R2 event notifications cannot be imported; importing a D1 database needs `ignore_changes` on its location hint; and when Cloudflare's API fails for one setting, every `plan` hangs on it, and `-target` on the resources that matter is the way through.

### The state

The state holds the tokens' values and lives in the `opentofu-state` R2 bucket through the S3 backend, so no machine holds the only copy and a second session or a runner can plan against it; the script derives the backend's S3 key from the same token, the way any API token is one ([Secrets](#secrets)). R2 has no bucket versioning and the nightly backup leaves this bucket out, since its token would then read the tokens' values, so the bucket is the one copy. Before a `-replace` or a destroy, keep one:

```bash
scripts/tofu.sh state pull > infra/before.tfstate
```

which the directory's `.gitignore` covers. A lost state is rebuilt by importing the resources and rotating the tokens.

A run locks the state with a lock object the backend creates only if none exists, which R2 honours, so a run started while another is under way is refused rather than writing over it. A run killed mid-way leaves its lock behind; remove it with the id the refusal prints:

```bash
scripts/tofu.sh force-unlock <id>
```

## Wrangler

`api/wrangler.jsonc` declares the Worker and everything it binds, for both environments: staging is the config's top level and production is its `env.production` block, each with its own Worker name, routes, vars and bindings. What it declares:

- **The static assets**, the web app's build, served ahead of the Worker except for the paths in `run_worker_first`.
- **The bindings** to what OpenTofu made: the D1 database by the id `scripts/tofu.sh output d1_database_ids` prints, the two R2 buckets by name, the upload queue as producer and consumer with its dead-letter queue, and the Images binding local development uses.
- **What Wrangler itself creates:** the Workflow, `UploadPipeline`; the Durable Object class, `Transcoder`, whose `migrations` array is the record of its lifecycle; and the container application behind it, with its image, `standard-4` instance type, instance limit and rollout settings.
- **The triggers**, the nightly cron and the custom domain, and the `vars`, the site's origin, the bucket names the Worker signs URLs for, and the upload and image modes.
- **Observability**: Workers Logs and Workers Issues, which a deploy from a config without them turns off.
- **The secrets it requires**, `secrets.required`, which Wrangler refuses to run without ([Secrets](#secrets)).

Every release applies it: a version upload carries the bindings and vars, `wrangler triggers deploy` the crons and domain, and `api/scripts/ship-transcoder.ts` the container's image and settings. A Durable Object lifecycle change, a new Workflow and a queue consumer's settings go out only through the plain `wrangler deploy`, as Ship what a release can't in [`Releasing.md`](Releasing.md) says. The Worker's binding types, `api/worker-configuration.d.ts`, are generated from the file and the installed Wrangler, and git ignores them. `npm install`, `npm run lint` and `npm run check` each regenerate them; after editing the file, run `npm run types --workspace api` for the editor to see the change sooner.

## Manual steps

These cannot be configured via code:

- **The Cloudflare account**, on the Workers Paid plan, with R2 enabled once in the dashboard.
- **The `opentofu-state` bucket**, since a config cannot create the bucket its own state is read from ([The state](#the-state)). From `api/`, then `scripts/tofu.sh init`:

    ```bash
    npx wrangler r2 bucket create opentofu-state
    ```

- **The account API token OpenTofu runs as**, `CLOUDFLARE_TERRAFORM_API_TOKEN` in `api/.dev.vars`, made in the dashboard with Account API Tokens Write and its resource permissions ([OpenTofu](#opentofu)).
- **The deploy token and Dependabot's**, made in the dashboard and stored as the repository's secrets (The deploy tokens in [`Releasing.md`](Releasing.md)).
- **Image Transformations left off on both zones**, since enabling them would open `/cdn-cgi/image/` URLs to anyone ([`Media.md`](Media.md)).
- **The nameservers at GoDaddy**, pointed at the zone's ([The zone](#the-zone)).
- **The AWS CLI signed in** to the gallery's AWS account, for the backup bucket's provider ([OpenTofu](#opentofu)).
- **The monitoring and alerting**, in the Cloudflare and Grafana dashboards ([Monitoring and alerting](#monitoring-and-alerting)).

## Monitoring and alerting

The dashboards' record: change it here when you change them. Reading what they report is [`Observability.md`](Observability.md).

Alerts go to Moses through [Pushover](https://pushover.net/dashboard), sent as its `Tacocat Gallery` application. The budget alert, which can only email, is the exception. Pushover is free for 30 days and then needs a one-time $4.99 license for each platform, iPhone and desktop. Both dashboards still hold the `Tacocat Discord` destination alerts used to go to; nothing sends to it.

- **Workers Issues**, automations in each Worker's Issues tab. Cloudflare has no Pushover integration, so each environment has a webhook of its own, made under Your Webhooks on the Pushover dashboard, which builds the notification from fields of Cloudflare's JSON. Cloudflare holds them as the generic webhook destinations `Pushover Prod 4 Moses` and `Pushover Staging 4 Moses`, each behind its own notification policy: two environments sharing a policy would send staging's issues labeled as production's. Anyone with a webhook's URL can send through it, so treat it as a secret. When they post is [Workers Issues](Observability.md#workers-issues) in `Observability.md`.
- **Grafana Cloud**, `tacocorp.grafana.net`, on the free plan, with two Synthetic Monitoring HTTP checks, each every 10 minutes from the `NorthCalifornia`, `Ohio` and `Paris` probes: `Tacocat SPA` on `https://pix.tacocat.com/` and `Tacocat Album API` on `https://pix.tacocat.com/api/album/`. The alert rule `ProbeFailedExecutionsTooHigh [10m]`, in the Synthetic Monitoring folder, fires when a check fails too often; it names no check, so a new one is covered. It follows the default notification policy to the `Pushover for Moses` contact point, at high priority when it fires and normal when it resolves.
- **The budget alert**, Cloudflare's default, created with the account, under Billing, Billable Usage, Budget alerts: it emails Moses once a billing period when usage-based spend beyond the Workers Paid plan passes $10.

## Secrets

The Worker reaches its database, buckets and queue through bindings, which need no credentials. The one thing a binding cannot do is sign a URL, so each Worker holds an S3 key to presign the browser's upload, the transcoder's reads and writes, and Image Transformations' reads, and an S3 key on R2 is an API token: the access key is the token's id and the secret the SHA-256 of its value. The tokens are defined in `infra/`, as roles would be: each environment's signing token may read and write its `originals` and `derived` buckets and nothing else, since the browser's upload is a signed PUT of the original itself and a token is scoped to whole buckets, and the backup token may read production's `originals` bucket and nothing else. `scripts/secrets.sh` moves each token's credentials from OpenTofu's outputs to where they are used, the Worker (`staging`, `production`), the repository (`backup`) or `api/.dev.vars` (`dev`), so no value passes through a person. The values sit in OpenTofu's state, which is the cost of defining them as code. Rotate a signing token in `Operations.md` has the steps.

## Standing up an environment

How both environments were made, and how a third would be, in order. The Worker's first deploy has to be the plain one, since `scripts/release.sh` releases onto a Worker that already serves a version and already has its container application.

1. Add the environment to `local.environments` in `infra/main.tf` and apply; `scripts/tofu.sh output d1_database_ids` prints the database id for `api/wrangler.jsonc`, which also needs the environment's block, its Worker name, hostname and resource names.
2. Put a fresh `SESSION_SECRET_<ENVIRONMENT>` in `api/.dev.vars` (`openssl rand -hex 32`), then `scripts/secrets.sh <environment>`, which puts the Worker's three secrets on it in one upload: the R2 pair from the signing token the apply just made, and that session secret. Wrangler creates the Worker as a draft to hold them.
3. Deploy, `npm run deploy:production --workspace api` (or `deploy` for staging). Docker has to be up: the deploy builds and ships the transcoder's image. If the hostname is attached to another Worker, Wrangler asks whether to move it, and the answer moves it.
4. Apply the migrations, `npm run db:migrate:production --workspace api` (or `db:migrate`), then `api/scripts/invite.sh <user> --env <environment>` for a passkey.

## The zone

`infra/tacocat.tf` declares the `tacocat.com` zone, whose nameservers `scripts/tofu.sh output tacocat_name_servers` prints and GoDaddy points at. Its records are DNS-only, except `pix.tacocat.com`, `staging-pix.tacocat.com` and the share hosts `album.tacocat.com` and `staging-album.tacocat.com`, which are the Workers' custom domains and so have no record in the config.

## Github

This repo's settings are applied by `scripts/github-setup.sh` through the GitHub API, so they can be read and re-applied from here: branch protection, the deploy Environments, secret scanning with push protection, Dependabot alerts and security updates, merge options and the pull request labels `CONTRIBUTING.md` lists. Run it once after creating the repository and again whenever it changes. The one secret in GitHub is the deploy token, with a second for Dependabot (The deploy tokens in `Releasing.md`).

Three things keep the supply chain honest. Dependabot (`.github/dependabot.yml`) proposes npm, GitHub Actions, Docker and OpenTofu updates weekly, in small groups, after a seven-day cooldown so a version pulled within days of publication never arrives; `.npmrc` holds npm itself to the same seven days, whoever runs it. The `/bump` skill (`.claude/skills/bump/SKILL.md`) decides what happens to each pull request: it reads every updated package's release notes against the code, one package per reader, merges what is safe, fixes what is red, opens an issue for what is Moses's to decide, and updates what Dependabot cannot see. A pull request that moves an OpenTofu provider is merged only after `scripts/tofu.sh init` and `scripts/tofu.sh plan` on its branch show an empty plan, since CI validates the config but never plans it. Every GitHub Action is pinned to a full commit id with its version as a comment; the lint fails on a tag, and Dependabot moves the ids. Secrets are caught three times: gitleaks on the staged files at commit, gitleaks over the whole history in CI, and GitHub's push protection at the remote.

The skill runs unattended every Monday at 1pm Pacific, after Dependabot's pull requests and their CI, as the cloud scheduled task "Weekly dependency run". The task is not in this repo: <https://claude.ai/code/routines> lists it, with each run's session, and is where to pause it, change its schedule, model or prompt, or delete it. It runs in the Tacocat cloud environment (Claude Code on the web in [`Development.md`](Development.md)) as the account that made it, with no connectors, and its prompt only tells it to follow the skill, so what it does changes with the skill.

Each CI job starts from `.github/actions/setup`, which installs Node and the packages with the npm and Playwright caches, and the lint job adds `scripts/install-lint-tools.sh`, which gives the runner the system tools the lint needs, each pinned to the version Homebrew has locally and verified against its release checksum; keep the two level, whichever of `brew upgrade` and `/bump` moves first. GitHub gives a public repo unlimited Actions minutes, so a parallel job costs nothing but the setup it repeats.

# Handover: where things stand (30 Nov 2026)

Read `CLAUDE.md` first for the whole project. This note is the current state and the next jobs.

## Where to work

- Everything for this project is in one folder, `C:\Users\Mirage Thakore\.gemini\antigravity-ide\scratch\PLANNERTECH-workspace`:
  `plannertech` (this repo), `tools` and `export`.
- Open `PLANNERTECH-workspace\plannertech` in VS Code. It is this git repo **and** it holds what git leaves out: `.env.local`, `uploads/` (a copy of the live media), `node_modules`. Do not replace it with a fresh clone; if you ever must, copy those three across.
- `tools` beside it holds the portable Node 22, the portable PostgreSQL 16 and its data (`pgdata/`), `load-db.cjs` and `smoke.mjs`.
- `export` beside it holds the download from the server on 30 Nov: `db.dump` (custom format), `db.sql` (plain, for `load-db.cjs`), `uploads.tgz`, `source.tgz`, `roles.sql`, the systemd unit and the names of the server settings.
- `PLAN-A-TRACK-PANEL-old` is the Supabase-era folder: kept for the Shyam sheets (`shyam caterars/`), old test scripts (`brag-output/work/`) and screenshots (`Updates/`). Not used for code any more.

## Start the local copy (each session, PowerShell)

```powershell
$W = "C:\Users\Mirage Thakore\.gemini\antigravity-ide\scratch\PLANNERTECH-workspace"
$T = "$W\tools"
$env:Path = "$T\node22;" + $env:Path
# The database runs as its own process (started inside a terminal command, it holds that terminal and dies with it).
Start-Process -WindowStyle Hidden -FilePath "$T\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe" -ArgumentList @("-D", "`"$T\pgdata`"", "-o", "`"-p 5432 -c listen_addresses=localhost`"", "-l", "`"$T\pg.log`"", "start")
# Stop it with: & "$T\node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe" -D "$T\pgdata" stop -m fast
cd "$W\plannertech"
node node_modules/next/dist/bin/next build        # after code changes; run twice if it stops on the security notice
node node_modules/next/dist/bin/next start -p 3210 -H 0.0.0.0
```

Open http://localhost:3210 (other devices: `http://<this PC's IPv4>:3210`). The local database is a copy of live data from 30 Nov; refresh it with a new dump and `load-db.cjs` when needed. Shyam on the local copy: `admin@shyam.com`, password `localtest123` (local copy only; `smoke.mjs` sets it).

## Done so far in this repo

- `0cc7dad`: the live release `20261124-policies-09000d98` exactly as downloaded from the server.
- `be75641`: PDF downloads work again (session token instead of Supabase cookies), SVG logos served correctly, CLAUDE.md and README rewritten for the self-hosted setup.
- **Not deployed yet.** The live site still has both bugs: every PDF download says "Sign in first", and Shyam's letterhead logo shows broken.

## Next job: first deploy (waiting for the owner's yes)

Run as root on `64.227.182.230` (the owner gives the login; never store it). Every step is reversible.

1. **Back up**
   ```bash
   sudo -u postgres pg_dump -Fc plan_a_track > /root/backup-$(date +%Y%m%d-%H%M).dump
   ```
2. **Chrome for PDFs** (the server has none):
   ```bash
   apt-get update && apt-get install -y libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libdrm2 libxkbcommon0 \
     libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64 fonts-noto-core
   mkdir -p /opt/plan-a-track-chrome && cd /opt/plan-a-track-chrome
   npx -y @puppeteer/browsers install chrome-headless-shell@stable --path /opt/plan-a-track-chrome
   ```
   Then add `CHROME_PATH=<the printed chrome-headless-shell path>` to `/var/www/sites/plan-a-track/shared/.env.production`. Check that www-data can run it (`sudo -u www-data <path> --version`). Gujarati and Hindi text in PDFs need the Noto fonts; the app also ships its own.
3. **New release**
   ```bash
   R=/var/www/sites/plan-a-track/releases/$(date +%Y%m%d)-pdf-fix
   git clone --depth 1 https://github.com/MirageTHE69/plan-a-track-2.0.git $R   # or upload a tarball of the repo
   cd $R && npm ci && npm run build      # 1 GB RAM: slow but fine; run the build again if it stops once
   chown -R www-data:www-data $R/.next
   ```
4. **Switch and restart**
   ```bash
   ln -sfn $R /var/www/sites/plan-a-track/current && systemctl restart plan-a-track
   ```
5. **Check:** https://plannertech.in loads, sign in, Order → Documents → download a PDF (and the letterhead menu for Shyam), the letterhead logo shows in Settings → Documents. `journalctl -u plan-a-track -n 50` for errors.
6. **Roll back if needed:** point `current` at `releases/20261124-policies-09000d98` and restart.

No database change is needed for this deploy.

## Security jobs for the owner

- Change the root password (it was shared in chat) and move to an SSH key.
- Delete `/var/www/sites/plan-a-track/shared/migrated-user-passwords.json` (plain-text temporary passwords for every migrated user) once users have changed theirs; ask users still on the temporary password to reset it.

## Later

- Remove the Supabase image host from `next.config.ts` and the unused `@supabase/*` packages once nothing imports their types.
- The follow-ups listed at the end of `CLAUDE.md`.

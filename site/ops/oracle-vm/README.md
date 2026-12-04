# Oracle VM: the API and media host

Tangent's static site stays on GitHub Pages. One free Oracle Cloud VM runs the rest:

| Name | What | Served by |
|---|---|---|
| `api.stayonthetangent.ca` | accounts, progress sync, the admin dashboard's API and uploads (the dashboard itself is a page of the site, `https://stayonthetangent.ca/admin`; `/admin` here redirects there) | Caddy → Node on 127.0.0.1:8787 (`tangent.service`) |
| `media.stayonthetangent.ca` | new lesson videos | Caddy `file_server` over `/var/lib/tangent/media` |

Both are Cloudflare A records, **DNS only (grey cloud)**, pointing at the VM. Caddy gets and renews the HTTPS certificates itself.

The VM: Oracle Cloud Always Free, Toronto, `VM.Standard.E2.1.Micro` (x86_64, 1 GB of memory plus a 2 GB swap file), Ubuntu 24.04, user `ubuntu`, SSH key `~/.ssh/tangent_oracle` on the owner's laptop. Ports 22, 80 and 443 are open in the subnet's security list and in the VM's iptables.

## Files

| File | Runs on | Does |
|---|---|---|
| `setup.sh` | the VM (`sudo`) | Swap, Node 24 (checksum-checked), Caddy, the `tangent` user, folders, firewall, units. Safe to run again. |
| `deploy.sh` | the laptop | Ships a **committed** `site/` (`git archive`), runs `npm ci` and `build:admin` on the VM (a fallback copy of the dashboard, served only without `ADMIN_SITE_URL`), switches `/opt/tangent/current`, restarts, checks `/api/health`. Keeps 3 releases. It does not reinstall `tangent.service`: after a change to the unit, deploy with `--setup`. |
| `pull-backup.sh` | the laptop | Copies the newest nightly backup to `site/data/backups/` (gitignored). |
| `tangent.service` | the VM | The API. Plain settings are in the unit (among them `ADMIN_SITE_URL`, where `/admin` redirects); secrets come from `/etc/tangent/tangent.env`. Installed by `setup.sh`. |
| `tangent-backup.service`, `.timer` | the VM | `scripts/backup-db.ts` at 3:30 am Toronto time: `VACUUM INTO`, keeps 14. |
| `Caddyfile` | the VM | HTTPS for both names. |

## Secrets

Only in `/etc/tangent/tangent.env` on the VM (root-owned, mode 600) and, for the worker token, the Windows user variable `TANGENT_WORKER_TOKEN` on the laptop. The owner sets both with `~/set-tangent-secrets.sh`. Never copy them into this repo, a commit or a chat.

- `ADMIN_USERNAMES`: comma-separated. An account counts as an admin only if it existed **before** its name was first listed (so nobody can claim a listed name that has no account yet). Order: the person signs up on the learner site with that username and a long password (16+ characters), then the name is added and the service restarted (`sudo systemctl restart tangent`). If a name is ever listed before its account exists, once that person has signed up and confirmed they made the account (they sign in to it themselves), run `ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205 'cd /opt/tangent/current/site && sudo -u tangent DB_PATH=/var/lib/tangent/tangent.db node_modules/.bin/tsx scripts/admin-relist.ts <username> && sudo systemctl restart tangent'`. The server warns at startup, with counts only, about listed names that have no account or whose account came too late.
- `WORKER_TOKEN`: shared by the server and the laptop worker.

## Day to day

```bash
bash site/ops/oracle-vm/deploy.sh            # deploy HEAD (first time: add --setup)
bash site/ops/oracle-vm/deploy.sh <commit>   # roll back to an earlier commit
bash site/ops/oracle-vm/pull-backup.sh       # copy last night's backup to the laptop
ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205 'sudo journalctl -u tangent -n 50 --no-pager'
ssh -i ~/.ssh/tangent_oracle ubuntu@40.233.105.205 'sudo systemctl start tangent-backup'   # backup now
```

Never delete or recreate the VM's boot volume: it holds the database. Schema changes are additive, so an older release still runs against a newer database.

## The admin dashboard on the site

The dashboard is a page of the site (`https://stayonthetangent.ca/admin`), signed in with the site's account menu; the admin's account menu shows "Admin dashboard". The API host shares `/api/admin/*` with the site (CORS for `CORS_ORIGINS`), and `ADMIN_SITE_URL` in `tangent.service` turns `https://api.stayonthetangent.ca/admin` into a redirect to it. The first release with this change goes out in this order, so the dashboard keeps working throughout:

1. `bash site/ops/oracle-vm/deploy.sh` (no `--setup`): the API shares `/api/admin/*` with the site and `GET /api/me` says who is an admin. The unit on the VM is still the old one, so `/admin` here keeps serving the old dashboard.
2. Publish the site (`site/scripts/publish-committed.sh`): the dashboard is now at `https://stayonthetangent.ca/admin`.
3. `bash site/ops/oracle-vm/deploy.sh --setup`: installs the new unit, so `/admin` here redirects to the site.

Check: `curl -sI https://api.stayonthetangent.ca/admin/` answers `302` with `location: https://stayonthetangent.ca/admin`.

## Free-tier caveats

- Oracle may reclaim an Always Free VM that stays idle for 7 days (CPU, network and memory all under 20 %). Upgrading the account to Pay As You Go, still $0 within the free limits, is reported to stop that. Keep the nightly backups pulled to the laptop either way.
- The public IP is ephemeral: it survives stop and start, and changes only if the instance is terminated. Then update the two Cloudflare A records.

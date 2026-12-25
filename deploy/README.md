# AWS EC2 Production Deployment Guide (Single Ubuntu Instance)

Reference runbook for deploying Portfolio V2 on a single AWS EC2 Ubuntu LTS instance. **Nothing is deployed automatically.**

## 1. Architecture & Directory Layout

```
Internet (80/443 HTTPS via Certbot)
  └── Nginx
        ├── /          -> /var/www/portfolio/current/frontend/dist (static SPA)
        ├── /api/      -> http://127.0.0.1:5000 (Express via systemd, loopback only)
        └── /uploads/  -> http://127.0.0.1:5000 (serves /var/lib/portfolio/uploads)
                                └── PostgreSQL (127.0.0.1:5432, local only)
```

- `/var/www/portfolio/repo` — Git clone (`Portfolio-v2-design` branch)
- `/var/www/portfolio/releases/<timestamp>` — Immutable release builds (last 5 kept)
- `/var/www/portfolio/current` — Atomic symlink to the active release
- `/etc/portfolio/backend.env` — Protected production env file (`root:portfolio`, `chmod 640`, dir `chmod 750`)
- `/var/lib/portfolio/uploads` — Persistent media storage (projects, features, technology icons, certificates, resumes, comments, profile) — **outside releases** so deploys never touch uploads
- `/var/backups/portfolio` — Restricted backup directory (`chmod 700`, archives `chmod 600`)

## 2. Server Preparation

Security Group inbound rules:
- `22` (SSH) — restrict to your IP only
- `80` (HTTP) and `443` (HTTPS) — `0.0.0.0/0`
- Keep `5432` (PostgreSQL) and `5000` (Express) **closed** to the internet.

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql postgresql-contrib certbot python3-certbot-nginx git curl
# Install Node.js 22+ LTS from NodeSource or official binaries

# Dedicated non-root application user
sudo useradd --system --create-home --shell /bin/bash portfolio
```

## 3. PostgreSQL Production Setup

Never use `portfolio_test_db` in production.

```bash
sudo -u postgres psql
```
```sql
CREATE DATABASE portfolio_db;
CREATE USER portfolio_user WITH PASSWORD 'STRONG_UNIQUE_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE portfolio_db TO portfolio_user;
\c portfolio_db
GRANT ALL ON SCHEMA public TO portfolio_user;
```

Verify connectivity:
```bash
psql -h 127.0.0.1 -U portfolio_user -d portfolio_db -c "SELECT 1;"
```

### Optional: Importing Existing Local Portfolio Data
1. On your local machine (export data only or full dump from `portfolio_db`):
   ```bash
   pg_dump -h localhost -U portfolio_user -d portfolio_db --data-only --column-inserts --exclude-table=schema_migrations > local_data.sql
   ```
2. Copy securely via `scp` to the EC2 instance (never commit dumps to Git).
3. Run migrations on production **first**, then import `local_data.sql`:
   ```bash
   psql -h 127.0.0.1 -U portfolio_user -d portfolio_db -f local_data.sql
   ```
4. Copy local `backend/uploads/` into `/var/lib/portfolio/uploads/` and run `sudo chown -R portfolio:portfolio /var/lib/portfolio/uploads`.
5. Delete the temporary `local_data.sql` after verifying the site.

## 4. Persistent Storage & Environment File

```bash
sudo mkdir -p /var/www/portfolio/releases /var/lib/portfolio/uploads /var/backups/portfolio /etc/portfolio
sudo chown -R portfolio:portfolio /var/www/portfolio /var/lib/portfolio/uploads /var/backups/portfolio
sudo chmod 750 /var/lib/portfolio/uploads
sudo chmod 700 /var/backups/portfolio

# Clone repo
sudo -u portfolio git clone -b Portfolio-v2-design <YOUR_GITHUB_REPO_URL> /var/www/portfolio/repo

# Create protected production env file (root:portfolio, 0640 — readable by portfolio, never world-readable)
sudo chown root:portfolio /etc/portfolio
sudo chmod 750 /etc/portfolio
sudo cp /var/www/portfolio/repo/backend/.env.production.example /etc/portfolio/backend.env
sudo chown root:portfolio /etc/portfolio/backend.env
sudo chmod 640 /etc/portfolio/backend.env
sudo nano /etc/portfolio/backend.env
```

Generate a strong `APP_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 5. Initial Deploy, Admin User & Services

```bash
sudo chmod +x /var/www/portfolio/repo/deploy/deploy.sh /var/www/portfolio/repo/deploy/backup.sh

# Install systemd units
sudo cp /var/www/portfolio/repo/deploy/portfolio-backend.service.example /etc/systemd/system/portfolio-backend.service
sudo cp /var/www/portfolio/repo/deploy/portfolio-backup.service.example /etc/systemd/system/portfolio-backup.service
sudo cp /var/www/portfolio/repo/deploy/portfolio-backup.timer.example /etc/systemd/system/portfolio-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable portfolio-backend
sudo systemctl enable --now portfolio-backup.timer

# Allow portfolio user to restart only portfolio-backend (via visudo)
# portfolio ALL=(root) NOPASSWD: /bin/systemctl restart portfolio-backend

# Run first deployment
sudo -u portfolio /var/www/portfolio/repo/deploy/deploy.sh

# Create initial production admin user interactively (no hardcoded creds)
sudo -u portfolio bash -c 'cd /var/www/portfolio/current/backend && node --env-file=/etc/portfolio/backend.env db/create-admin.js'
```

## 6. Nginx & HTTPS

```bash
sudo cp /var/www/portfolio/repo/deploy/nginx.portfolio.conf.example /etc/nginx/sites-available/portfolio
sudo ln -s /etc/nginx/sites-available/portfolio /etc/nginx/sites-enabled/portfolio
sudo nginx -t
sudo systemctl reload nginx

# Issue Let's Encrypt TLS certificate (only after DNS points to this EC2 IP)
sudo certbot --nginx -d vibhavpatel.site -d www.vibhavpatel.site
# After SSL is active, enable the 301 www.vibhavpatel.site -> https://vibhavpatel.site
# redirect block documented at the bottom of nginx.portfolio.conf.example and reload Nginx.
```

## 7. Rollback Procedure

If a new release fails during `deploy.sh`, the script automatically restores the previous symlink and restarts `portfolio-backend`.

For manual rollback:
```bash
ls -lt /var/www/portfolio/releases
sudo -u portfolio ln -sfn /var/www/portfolio/releases/<PREVIOUS_TIMESTAMP> /var/www/portfolio/current.next
sudo -u portfolio mv -Tf /var/www/portfolio/current.next /var/www/portfolio/current
sudo systemctl restart portfolio-backend
curl -fsS http://127.0.0.1:5000/api/ready
```
> **Note:** Do **not** automatically roll back database migrations. Always check migration compatibility or restore from the pre-migration backup in `/var/backups/portfolio/`.

## 8. Backups & Disaster Recovery

- Daily timer runs `deploy/backup.sh` at `03:00 UTC` (keeps `RETENTION_DAYS=14` by default).
- Logs: `sudo journalctl -u portfolio-backup.service`

**Restore example:**
```bash
gunzip -c /var/backups/portfolio/db_portfolio_db_<TS>.sql.gz | psql -h 127.0.0.1 -U portfolio_user -d portfolio_db
tar -xzf /var/backups/portfolio/uploads_<TS>.tar.gz -C /var/lib/portfolio
sudo chown -R portfolio:portfolio /var/lib/portfolio/uploads
```

> **Off-EC2 backups:** Same-instance backups do **not** protect against instance/disk loss. Periodically copy `/var/backups/portfolio/` off-instance (e.g., to a private encrypted S3 bucket using an EC2 IAM role, or securely via `scp` to offline storage).

## 9. Production SEO Finalization Checklist (`https://vibhavpatel.site`)

- [x] `frontend/index.html`: `<link rel="canonical" href="https://vibhavpatel.site/" />`
- [x] `frontend/index.html`: `og:url`, `og:image`, and `twitter:image` set to `https://vibhavpatel.site`
- [x] `frontend/index.html`: `url` set on `Person` and `WebSite` JSON-LD entries
- [x] `frontend/public/robots.txt`: `Sitemap: https://vibhavpatel.site/sitemap.xml`
- [x] `frontend/public/sitemap.xml`: `<loc>https://vibhavpatel.site/</loc>`
- [x] Admin routes (`/admin/login`, `/admin`) retain `noindex, nofollow`
- [ ] Optional after launch: append public `/projects/:slug` URLs to `sitemap.xml` and `sameAs` links to JSON-LD

## 10. Cost Optimization & Billing Safety

- **Recommended sizing:** `t3.small` (2 vCPU, 2 GB RAM) or `t4g.small` (ARM Graviton, lower cost) with a `20–30 GB` `gp3` EBS volume — plenty for a low-traffic React + Express + PostgreSQL portfolio.
- **Avoid extra paid services initially:** no RDS, NAT Gateway, ALB, Redis, or CloudFront needed until traffic requires it.
- **Billing alerts:** enable AWS Billing & Cost Management email alerts (e.g., at 50%, 80%, 100% of your monthly budget).
- **Free Plan / credits:** AWS Free Tier credits do **not** renew monthly. Monitor expiration dates and remaining credit balance in the AWS Billing console, and delete unused Elastic IPs, snapshots, or volumes if you migrate or shut down.

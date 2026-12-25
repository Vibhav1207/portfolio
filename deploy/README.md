# AWS EC2 Deployment Guide (Ubuntu + Nginx + PostgreSQL + systemd)

This is a reference checklist for future deployment. Nothing has been deployed automatically.

## 1. Server Preparation
1. Launch an Ubuntu LTS EC2 instance.
2. Security Group inbound rules: allow `22` (your IP), `80`, and `443`. Keep `5432` (PostgreSQL) and `5000` (Express) private.
3. Install packages:
   ```bash
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y nginx postgresql postgresql-contrib certbot python3-certbot-nginx git
   ```
4. Install Node.js 22+ LTS.

## 2. Database Setup (PostgreSQL local on EC2)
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

## 3. Application Setup
```bash
sudo mkdir -p /var/www/portfolio
sudo chown -R ubuntu:ubuntu /var/www/portfolio
git clone <your-repo-url> /var/www/portfolio
cd /var/www/portfolio
git checkout crimson-blade
```

Backend:
```bash
cd /var/www/portfolio/backend
npm ci --omit=dev
cp .env.example .env
# Edit .env with NODE_ENV=production, TRUST_PROXY=true, COOKIE_SECURE=true,
# strong APP_SECRET, CORS_ORIGINS=https://your-domain.com, DB credentials,
# and optional AWS S3 / SMTP settings.
npm run migrate
npm run create-admin
```

Frontend:
```bash
cd /var/www/portfolio/frontend
npm ci
npm run build
```

## 4. systemd Service
```bash
sudo cp /var/www/portfolio/deploy/portfolio-backend.service.example /etc/systemd/system/portfolio-backend.service
sudo systemctl daemon-reload
sudo systemctl enable --now portfolio-backend
sudo systemctl status portfolio-backend
```

## 5. Nginx & HTTPS
```bash
sudo cp /var/www/portfolio/deploy/nginx.portfolio.conf.example /etc/nginx/sites-available/portfolio
# Replace example.com with your domain
sudo ln -s /etc/nginx/sites-available/portfolio /etc/nginx/sites-enabled/portfolio
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

## 6. Optional AWS S3 Media Storage
Set in `backend/.env`:
```env
STORAGE_DRIVER=s3
AWS_REGION=ap-south-1
AWS_S3_BUCKET=your-portfolio-media-bucket
# Optional CloudFront or custom domain:
AWS_S3_PUBLIC_URL=https://cdn.your-domain.com
```
Prefer attaching an IAM Role to the EC2 instance with minimal `s3:PutObject` and `s3:DeleteObject` permissions rather than storing static AWS keys in `.env`.

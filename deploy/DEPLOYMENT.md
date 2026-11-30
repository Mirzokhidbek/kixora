# KIXORA Production Deployment Guide

This guide details three production deployment architectures for the **KIXORA Luxury Footwear Platform** (Express Backend BFF + FastAPI LangGraph/MCP AI Agent + React Vite SPA Frontend).

---

## 1. System Architecture Overview

```
                      INTERNET / CLIENTS
                              │
                    [HTTPS :443 / HTTP :80]
                              │
                    ┌─────────▼─────────┐
                    │   Nginx Ingress   │
                    │   Reverse Proxy   │
                    └────┬─────────┬────┘
                         │         │
          / (SPA assets) │         │ /ai/*, /product/*, /order/*, /admin/*
                         ▼         ▼
             ┌──────────────┐   ┌───────────────────────────┐
             │ kixora-client│   │      kixora-backend       │
             │ (React SPA)  │   │   (Express 5 BFF :3001)   │
             │   [:8080]    │   └─────────────┬─────────────┘
             └──────────────┘                 │
                                              │ HTTP + X-Internal-Secret
                                              │ (Private Docker Network)
                                              ▼
                                ┌───────────────────────────┐
                                │      kixora-ai-agent      │
                                │ (FastAPI + LangGraph:8001)│
                                └─────────────┬─────────────┘
                                              │
                      ┌───────────────────────┴───────────────────────┐
                      ▼                                               ▼
         ┌─────────────────────────┐                     ┌─────────────────────────┐
         │     Google Gemini       │                     │    Persistent Storage   │
         │  (LLM & Embeddings API) │                     │    (Docker Volume:      │
         └─────────────────────────┘                     │     kixora_ai_data)     │
                                                         │ ├─ chroma_db/ (Vector)  │
                                                         │ ├─ checkpoints.db (WAL) │
                                                         │ └─ analytics.db (WAL)   │
                                                         └─────────────────────────┘
```

### Key Security & Operational Boundaries
1. **Private AI Agent**: Port `8001` is strictly internal. It is **never** mapped directly to the host or internet. All browser chat requests must pass through Express (`/ai/chat` or `/ai/chat/stream`), which authenticates JWT tokens, applies rate limiting, and forwards to FastAPI with `X-Internal-Secret`.
2. **SQLite WAL Mode**: `checkpoints.db` and `analytics.db` run in `journal_mode=WAL` with `synchronous=NORMAL` and `busy_timeout=5000` to support concurrent async reads and writes.
3. **Single Process Worker**: `uvicorn` runs with `--workers 1` to guarantee memory safety for per-thread `asyncio.Lock` and prevent SQLite file lock contention.
4. **SSE Streaming Support**: Nginx is configured with `proxy_buffering off`, `proxy_cache off`, and `chunked_transfer_encoding on` to stream real-time tokens directly to customers.

---

## 2. Option A: Single VPS with Docker Compose (Recommended)

Ideal for DigitalOcean, Hetzner, AWS EC2, or Linode VPS instances running Ubuntu 22.04 or 24.04 LTS.

### Step 1: VPS Host Preparation
```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Docker and Docker Compose plugin
sudo apt install -y curl git ufw
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Configure UFW Firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### Step 2: Clone & Configure Environment
```bash
git clone https://github.com/your-org/kixora.git /opt/kixora
cd /opt/kixora

# Copy production environment templates
cp .env.example .env
cp ai-agent/.env.example ai-agent/.env

# Edit both .env files with strong production credentials:
# Ensure INTERNAL_API_SECRET is identical in both files!
nano .env
nano ai-agent/.env

# Verify environment configuration hygiene
bash deploy/verify-env.sh
```

### Step 3: Launch Containers
```bash
# Build and start all services in background
docker compose up -d --build

# Verify all services are healthy
docker compose ps
```

### Step 4: Host Nginx & Certbot SSL
```bash
# Install host Nginx and Certbot
sudo apt install -y nginx certbot python3-certbot-nginx

# Deploy Kixora Nginx configuration
sudo cp deploy/nginx/kixora.conf /etc/nginx/sites-available/kixora.conf
sudo ln -s /etc/nginx/sites-available/kixora.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test Nginx configuration and reload
sudo nginx -t
sudo systemctl reload nginx

# Obtain free Let's Encrypt SSL certificate
sudo certbot --nginx -d kixora.store -d www.kixora.store
```

---

## 3. Option B: Bare-Metal VPS with PM2 + Nginx

For native execution directly on the host operating system without Docker.

### Step 1: Install Node.js, Python, and MongoDB
```bash
# Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Python 3.11 & build tools
sudo apt install -y python3.11 python3.11-venv python3-pip

# Global PM2 process manager
sudo npm install -g pm2
```

### Step 2: Build Express Backend & Client
```bash
cd /opt/kixora

# 1. Express Backend
npm ci
npm run build

# 2. React Client
cd kixora-client
npm ci
npm run build
cd ..

# 3. AI Agent Virtualenv
cd ai-agent
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m rag.ingest   # One-time policy ingestion into ChromaDB
deactivate
cd ..
```

### Step 3: Start Services with PM2
```bash
# Verify environment files first
bash deploy/verify-env.sh

# Start all three applications defined in ecosystem.config.js
pm2 start ecosystem.config.js --env production

# Save PM2 state across system reboots
pm2 save
pm2 startup
```

---

## 4. Option C: Split Cloud (Vercel + Railway / Render)

For modern serverless/managed deployments with zero VPS maintenance.

1. **Frontend (Vercel)**:
   - Root directory: `kixora-client`
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Rewrites handled automatically via [kixora-client/vercel.json](file:///Users/macbook/Desktop/ish%20/kixora-main/kixora-client/vercel.json).
2. **Backend & AI Agent (Railway / Render)**:
   - Deploy `Dockerfile` (Express backend) and `ai-agent/Dockerfile` as two private services within the same private project network.
   - Attach a persistent disk volume to `kixora-ai-agent` mounted at `/app/data` (to persist `chroma_db/`, `checkpoints.db`, and `analytics.db`).

---

## 5. Production Environment Checklist

| Variable | Location | Description | Security Rule |
| :--- | :--- | :--- | :--- |
| `INTERNAL_API_SECRET` | `.env` & `ai-agent/.env` | Shared HMAC secret for Express <-> FastAPI communication | Must be **exact match** in both files; min 32 random hex characters. |
| `JWT_SECRET` | `.env` | Signs customer Bearer tokens | Min 32 random characters; never commit to git. |
| `SESSION_SECRET` | `.env` | Signs Express admin session cookies | Min 32 random characters. |
| `GOOGLE_API_KEY` | `ai-agent/.env` | Google Gemini API key | Keep restricted to Generative Language APIs. |
| `MONGO_URL` | `.env` | MongoDB connection URI | Use replica set URI with authentication in production. |
| `KIXORA_API_URL` | `ai-agent/.env` | Express BFF base URL | In Docker: `http://kixora-backend:3001` |
| `AI_AGENT_URL` | `.env` | FastAPI Gateway base URL | In Docker: `http://kixora-ai-agent:8001` |

---

## 6. Maintenance & Backups

### SQLite & ChromaDB Volume Backups
To create an atomic backup of the persistent AI volume without stopping services:
```bash
# Backup AI data volume to a timestamped tar archive
docker run --rm \
  -v kixora_ai_data:/data:ro \
  -v $(pwd)/backups:/backup \
  alpine tar czf /backup/kixora_ai_data_$(date +%Y%m%d_%H%M%S).tar.gz -C /data .
```

### Checking Container Health & Probes
```bash
# AI Agent unauthenticated liveness probe
curl http://127.0.0.1:8001/healthz

# AI Agent authenticated readiness probe
curl -H "X-Internal-Secret: <SECRET>" http://127.0.0.1:8001/internal/ai/health

# Express backend health probe
curl http://localhost:3001/healthz
```

# ------------------------------------------------------------------------------
# Production Multi-Stage Dockerfile for Kixora React Vite Frontend SPA
# ------------------------------------------------------------------------------

# Stage 1: Build production React bundle
FROM node:20-alpine AS builder

WORKDIR /app

ARG VITE_API_URL
ENV VITE_API_URL=${VITE_API_URL}
# CDN for uploaded images (S3 behind CloudFront); empty = served by the backend
ARG VITE_MEDIA_URL=""
ENV VITE_MEDIA_URL=${VITE_MEDIA_URL}

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build

# Stage 2: Production Node SPA web server (server.mjs)
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080

# Copy built frontend assets and lightweight production static/proxy server
COPY --from=builder /app/dist ./dist
COPY server.mjs ./server.mjs

RUN chown -R node:node /app

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD node -e "fetch('http://localhost:8080').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

CMD ["node", "server.mjs"]

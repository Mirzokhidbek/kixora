# ------------------------------------------------------------------------------
# Production Multi-Stage Dockerfile for Kixora Express Backend & Admin Portal
# ------------------------------------------------------------------------------

# Stage 1: Build TypeScript source and compile assets
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

# Stage 2: Production runner
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3001

# Install only production dependencies
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled JavaScript output and views from builder
COPY --from=builder /app/dist ./dist
COPY public ./public
COPY src/public ./src/public

# Prepare persistent upload directories with correct permissions
RUN mkdir -p /app/uploads /app/public/uploads/products && \
    chown -R node:node /app

USER node

EXPOSE 3001

# Healthcheck testing Express /healthz endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://localhost:3001/healthz').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]

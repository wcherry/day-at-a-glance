# ── Stage 1: Build the frontend ────────────────────────────────
FROM node:24-alpine AS client-builder
WORKDIR /build/client
COPY client/package*.json ./
RUN npm ci --prefer-offline
COPY client/ ./
RUN npm run build

# ── Stage 2: Compile the backend ───────────────────────────────
FROM node:24-alpine AS server-builder
WORKDIR /build
COPY package*.json ./
RUN npm ci --prefer-offline
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

# ── Stage 3: Production runtime ────────────────────────────────
FROM node:24-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

# Production dependencies only (no devDeps)
COPY package*.json ./
RUN npm ci --omit=dev --prefer-offline

# Compiled API from stage 2
COPY --from=server-builder /build/dist ./dist

# Built frontend from stage 1 — served as static files by Express
COPY --from=client-builder /build/client/dist ./client/dist

EXPOSE 3000
USER node
CMD ["node", "dist/index.js"]

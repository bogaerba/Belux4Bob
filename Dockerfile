# ── Build ─────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY app/server/package.json ./app/server/
# Install server deps only (no workspaces needed for server-only build)
WORKDIR /app/app/server
RUN npm install --legacy-peer-deps

WORKDIR /app
COPY app/server ./app/server
RUN npm run build --workspace=app/server

# ── Runtime ───────────────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/app/server/dist ./dist
COPY --from=builder /app/app/server/node_modules ./node_modules
COPY --from=builder /app/app/server/package.json ./package.json

EXPOSE 3001
CMD ["node", "dist/index.js"]

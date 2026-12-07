# ── Build stage ────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# Copy source (src-tauri is excluded via .dockerignore)
COPY . .

# Build web frontend (outputs to /app/dist)
RUN npm run build

# ── Runtime stage ──────────────────────────────────────────────────────────────
FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html/app

EXPOSE 80

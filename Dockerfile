# syntax=docker/dockerfile:1

# Stage 1: install dependencies and build the client with Vite on Node.
FROM node:24-slim AS build
COPY --from=oven/bun:1 /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install
COPY . .
RUN bun run build

# Stage 2: run the API on Bun. It also serves the built client from dist/.
# Only production dependencies are installed here.
FROM oven/bun:1-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY package.json bun.lock* ./
RUN bun install --production --frozen-lockfile || bun install --production
COPY --from=build /app/dist ./dist
# The server reads the shared rules and the exported migrations beside its own files.
COPY server ./server
COPY shared ./shared
COPY drizzle/migrations.ts ./drizzle/migrations.ts
USER bun
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD bun -e "const r = await fetch('http://localhost:3000/api/health'); process.exit(r.ok ? 0 : 1)"
CMD ["bun", "server/index.ts"]

# Built from the repo root (the deploy workflow's context), so the workspace lockfile is in reach.
FROM node:26.15.0-alpine AS builder
WORKDIR /repo
# Node 25+ ships without corepack: install the pnpm package.json pins.
RUN npm install -g pnpm@10.30.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/mcp/package.json apps/mcp/
# Workspace packages are built while installing (their `prepare` script), so their sources come first.
COPY packages packages
RUN pnpm install --frozen-lockfile --filter @recipes/mcp...
COPY apps/mcp apps/mcp
RUN pnpm --filter @recipes/mcp build
# A self-contained copy of the server with production dependencies only
RUN pnpm --filter @recipes/mcp deploy --prod /out && cp -r apps/mcp/dist /out/dist

FROM node:26.15.0-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /out/package.json ./
COPY --from=builder /out/node_modules ./node_modules
COPY --from=builder /out/dist ./dist
EXPOSE 3000
CMD ["node", "dist/index.js"]

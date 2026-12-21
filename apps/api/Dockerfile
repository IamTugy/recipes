# Built from the repo root (the deploy workflow's context), so the workspace lockfile is in reach.
FROM node:26.15.0-alpine AS builder
WORKDIR /repo
# Node 25+ ships without corepack: install the pnpm package.json pins.
RUN npm install -g pnpm@10.30.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
# Workspace packages are built while installing (their `prepare` script), so their sources come first.
COPY packages packages
RUN pnpm install --frozen-lockfile --filter @recipes/api...
COPY apps/api apps/api
RUN pnpm --filter @recipes/api build
# A self-contained copy of the API with production dependencies only
RUN pnpm --filter @recipes/api deploy --prod /out && cp -r apps/api/dist /out/dist

FROM node:26.15.0-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=80
ENV RECIPE_DATA_DIR=./recipe-data
COPY --from=builder /out/package.json ./
COPY --from=builder /out/node_modules ./node_modules
COPY --from=builder /out/dist ./dist
COPY apps/app/src/data/recipes ./recipe-data
EXPOSE 80
CMD ["node", "dist/main.js"]

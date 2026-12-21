# Built from the repo root (the deploy workflow's context), so the workspace lockfile is in reach.
FROM node:26.15.0-alpine AS builder
WORKDIR /repo
# Node 25+ ships without corepack: install the pnpm package.json pins.
RUN npm install -g pnpm@10.30.3
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/app/package.json apps/app/
# Workspace packages are built while installing (their `prepare` script), so their sources come first.
COPY packages packages
RUN pnpm install --frozen-lockfile --filter @recipes/app...
COPY apps/app apps/app
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
RUN pnpm --filter @recipes/app build

FROM nginx:alpine
COPY --from=builder /repo/apps/app/dist /usr/share/nginx/html
COPY apps/app/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

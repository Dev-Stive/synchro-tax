FROM node:22-bookworm-slim AS build

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@11.13.1 --activate

COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app/apps/api
ENV NODE_ENV=production
ENV API_PORT=3001

COPY --from=build /app /app
EXPOSE 3001

CMD ["node", "dist/main.js"]

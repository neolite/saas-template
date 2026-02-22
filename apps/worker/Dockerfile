FROM node:20-alpine
RUN corepack enable && corepack prepare pnpm@10.18.1 --activate

WORKDIR /app
ENV NODE_ENV=production

COPY . .
RUN pnpm install --frozen-lockfile

EXPOSE 4000
CMD ["pnpm", "--filter=@saas-app/worker", "exec", "tsx", "src/index.ts"]

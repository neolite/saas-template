FROM node:20-alpine
RUN corepack enable && corepack prepare pnpm@10.18.1 --activate

WORKDIR /app
ENV NODE_ENV=production

COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter=@saas-app/web build

EXPOSE 3000
ENV PORT=3000 HOSTNAME=0.0.0.0
CMD ["pnpm", "--filter=@saas-app/web", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]

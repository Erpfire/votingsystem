FROM node:24.15.0-bookworm-slim
WORKDIR /app
RUN npm install --global pnpm@10.6.2 && chown node:node /app
COPY --chown=node:node . .
USER node
RUN pnpm install --frozen-lockfile --filter @voting/realtime...
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@voting/realtime", "start"]

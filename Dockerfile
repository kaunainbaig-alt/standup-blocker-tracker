FROM node:22-alpine

WORKDIR /app
COPY package.json ./
COPY .kiro ./.kiro
COPY src ./src
COPY public ./public
COPY scripts ./scripts

ENV NODE_ENV=production
ENV PORT=4780
EXPOSE 4780

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4780/readyz || exit 1

CMD ["node", "src/server.mjs"]

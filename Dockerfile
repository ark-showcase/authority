FROM node:20-bookworm-slim AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* prisma.config.ts ./
RUN npm install --include=dev
COPY prisma ./prisma
COPY scripts ./scripts
RUN ./scripts/docker-prisma-generate.sh
COPY . .
EXPOSE 4000
CMD ["node", "src/index.js"]

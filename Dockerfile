FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    DATABASE_URL=/data/offer-loop.db \
    PORT=3000 \
    HOSTNAME=0.0.0.0
VOLUME /data
EXPOSE 3000

# Release step (migrations, built-in lists), then serve.
CMD ["sh", "-c", "npm run db:deploy && npm run start"]

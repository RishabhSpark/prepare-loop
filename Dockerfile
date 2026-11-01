FROM node:22-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

# Build and run as the unprivileged `node` user that ships with the base image.
RUN mkdir -p /app /data && chown node:node /app /data
USER node
WORKDIR /app

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .
RUN npm run build

# Shown by /api/health. Pass with `--build-arg GIT_SHA=$(git rev-parse HEAD)`.
ARG GIT_SHA=""
ENV GIT_SHA=$GIT_SHA \
    NODE_ENV=production \
    DATABASE_URL=/data/prepare-loop.db \
    PORT=3000 \
    HOSTNAME=0.0.0.0
VOLUME /data
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Release step (migrations, built-in lists), then serve.
CMD ["sh", "-c", "npm run db:deploy && npm run start"]

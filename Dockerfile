FROM node:lts-slim AS build
WORKDIR /app

# .git is not in the build context, so scripts/build.mjs takes git data from these
ARG GIT_COMMIT
ENV GIT_COMMIT_HASH=${GIT_COMMIT:-unknown}
ENV GIT_REMOTE="https://github.com/Equicord/Equibot"

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g corepack && corepack enable

COPY package*.json pnpm-*.yaml ./
COPY packages/frontend/package.json ./packages/frontend/package.json
COPY patches ./patches
RUN pnpm install --frozen-lockfile --ignore-scripts

COPY . .
RUN pnpm build

FROM node:lts-slim
WORKDIR /app

# config.toml is mounted at /app/config.toml at runtime
ENV HTTP_HOST=0.0.0.0

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g corepack && corepack enable

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl gnupg nano && \
    mkdir -p /etc/apt/keyrings && \
    curl -fsSL https://repo.jellyfin.org/jellyfin_team.gpg.key | gpg --dearmor -o /etc/apt/keyrings/jellyfin.gpg && \
    printf "Types: deb\nURIs: https://repo.jellyfin.org/debian\nSuites: $(. /etc/os-release && echo $VERSION_CODENAME)\nComponents: main\nArchitectures: amd64\nSigned-By: /etc/apt/keyrings/jellyfin.gpg\n" > /etc/apt/sources.list.d/jellyfin.sources && \
    apt-get update && \
    apt-get install -y --no-install-recommends jellyfin-ffmpeg8 && \
    ln -sf /usr/lib/jellyfin-ffmpeg/ffmpeg /usr/local/bin/ffmpeg && \
    ln -sf /usr/lib/jellyfin-ffmpeg/ffprobe /usr/local/bin/ffprobe && \
    rm -rf /var/lib/apt/lists/*

COPY package*.json pnpm-*.yaml ./
COPY packages/frontend/package.json ./packages/frontend/package.json
COPY patches ./patches
COPY assets ./assets
COPY public ./public
RUN pnpm install --prod --frozen-lockfile

COPY --from=build /app/dist ./dist
COPY sql ./sql
COPY scripts/container-entrypoint.sh ./scripts/container-entrypoint.sh

CMD ["/app/scripts/container-entrypoint.sh"]

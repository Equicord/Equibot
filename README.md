# Equibot

Equibot is a Discord bot used on the [Equicord](https://equicord.org/discord) Discord server.

This bot is extremely specific and not configurable so there is really no reason for you to want to self host it

Nevertheless it is still available under a free software license so you can easily audit and modify it!

## Setup

Prequisites: git, nodejs, pnpm

1. Clone the repository
2. Copy `config.example.toml` to `config.toml` and fill in all values. Many modules can be disabled via their `enabled` config value.
   If you disable a module, you don't need to fill in any other config values for it.
3. Set `POSTGRES_URI`. For manual installs, run `pnpm sql:up` to create or update the database tables. Container images apply the schema on startup.

## Running

1. Run `pnpm install` to install dependencies
2. Run `pnpm start` to start the bot

## HTTP Server

Equibot serves a Svelte frontend, GitHub linking, and the Equicord reporter through its HTTP server.
Enable `httpServer` in `config.toml` and set up a reverse proxy to forward traffic to the bot.

For frontend development, run `pnpm --filter @venbot/frontend dev`. Vite forwards API requests to the local HTTP server
on port 8152.

You can find an example `Caddyfile` in the repository root. The Caddyfile and `config.toml` file should have matching domains and port.

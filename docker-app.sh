#!/bin/sh
# ENVIRONEMTN from docker-compose.yaml doesn't get through to subprocesses
# Need to explicit pass DATABASE_URL here, otherwise migration doesn't work
# Run migrations (keep this version in sync with prisma in package.json; unpinned npx fetches an incompatible major)
DATABASE_URL="postgres://postgres:admin@postgres:5432/smarthome_db?schema=public" npx --yes prisma@5.18.0 migrate deploy
# start app
DATABASE_URL="postgres://postgres:admin@postgres:5432/smarthome_db?schema=public" node server.js
#!/bin/sh
set -eu

if [ ! -f /app/prisma.config.ts ]; then
  echo "Expected /app/prisma.config.ts to exist before Prisma generation" >&2
  exit 1
fi

echo "Using Prisma config: /app/prisma.config.ts"
./node_modules/.bin/prisma --version
./node_modules/.bin/prisma generate

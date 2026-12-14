#!/bin/bash
set -e

FORCE_FLAG=""
for arg in "$@"; do
  if [ "$arg" == "--force" ]; then
    FORCE_FLAG="--force"
  fi
done

# Postgres blank state: create the schema, then load the committed dump (which reindexes).
yarn migrate
yarn uwazi db blank-state restore --tenant default $FORCE_FLAG

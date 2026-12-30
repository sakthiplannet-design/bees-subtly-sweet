#!/bin/bash
# Publishes firestore.rules. Used by .github/workflows/publish.yml, which is already logged in to Google.
set -euo pipefail
P=bees-subtly-sweet A=https://firebaserules.googleapis.com/v1/projects/$P T=$(gcloud auth print-access-token)
api() { curl -sS --fail-with-body -H "Authorization: Bearer $T" -H 'Content-Type: application/json' "$@"; }
SET=$(jq -Rs '{source:{files:[{name:"firestore.rules",content:.}]}}' firestore.rules | api "$A/rulesets" -d @- | jq -er .name)
jq -n --arg r "$SET" --arg n "projects/$P/releases/cloud.firestore" '{release:{name:$n,rulesetName:$r}}' | api -X PATCH "$A/releases/cloud.firestore" -d @- | jq -r .updateTime

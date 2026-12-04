#!/usr/bin/env bash
# SOICAD editor backend — deploy to GCP Cloud Run (test + prod).
#
# Prerequisites (already done once):
#   - project mapi-soicad exists, billing linked, APIs enabled
#   - secret "anthropic-api-key" exists (set its value with:
#       echo -n "sk-ant-..." | gcloud secrets versions add anthropic-api-key \
#         --project=mapi-soicad --data-file=-)
#
# Usage:
#   bash deploy.sh            # deploy both test and prod
#   bash deploy.sh test       # deploy test only
#   bash deploy.sh prod       # deploy prod only
set -euo pipefail

PROJECT=mapi-soicad
REGION=me-west1
SECRET=anthropic-api-key
# MAPI LLM gateway (Anthropic-compatible). The ANTHROPIC_API_KEY secret holds the
# gateway key; this is the base URL every model request is routed through.
GATEWAY_URL=https://workspaces.mapi.gov.il
DEFAULT_MODEL=claude-opus-5-5

cd "$(dirname "$0")"

# Grant the Cloud Run runtime service account read access to the secret (idempotent).
PROJNUM="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
SA="${PROJNUM}-〔אימייל-1〕"
echo "Granting ${SA} secretAccessor on ${SECRET}..."
gcloud secrets add-iam-policy-binding "$SECRET" \
  --project="$PROJECT" \
  --member="serviceAccount:${SA}" \
  --role="roles/secretmanager.secretAccessor" \
  --quiet >/dev/null || true

deploy_env() {
  local env="$1"
  echo ""
  echo "=== Deploying ${env} ==="
  gcloud run deploy "soicad-editor-backend-${env}" \
    --source . \
    --project "$PROJECT" \
    --region "$REGION" \
    --allow-unauthenticated \
    --memory 512Mi \
    --set-env-vars "SOICAD_ENV=${env},ANTHROPIC_BASE_URL=${GATEWAY_URL},SOICAD_DEFAULT_MODEL=${DEFAULT_MODEL}" \
    --update-secrets "ANTHROPIC_API_KEY=${SECRET}:latest"
  echo "--- ${env} URL ---"
  gcloud run services describe "soicad-editor-backend-${env}" \
    --project "$PROJECT" --region "$REGION" --format='value(status.url)'
}

TARGET="${1:-both}"
case "$TARGET" in
  test) deploy_env test ;;
  prod) deploy_env prod ;;
  both) deploy_env test; deploy_env prod ;;
  *) echo "usage: bash deploy.sh [test|prod|both]"; exit 1 ;;
esac

echo ""
echo "Done. Smoke test with:  curl <URL>/api/health"

#!/bin/bash
# Packages the working tree (git-tracked + new, non-ignored files; never .env or node_modules),
# uploads it to S3 and tells the EC2 instance to deploy it. Runs on your machine
# (`aws login --region ap-southeast-2` first) or in GitHub Actions (.github/workflows/ci.yml).
# KIXORA_WAIT=1 waits for the deploy to finish and exits non-zero if it failed.
set -euo pipefail

REGION="${AWS_REGION:-ap-southeast-2}"
BUCKET="${KIXORA_BUCKET:-kixora-media-012088228637-apse2}"
INSTANCE_ID="${KIXORA_INSTANCE_ID:-i-05011fa7303b47bda}"
MEDIA_BASE_URL="${KIXORA_MEDIA_URL:-https://kixora.site}"

cd "$(git rev-parse --show-toplevel)"
RELEASE="$(date -u +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
ARCHIVE="$(mktemp -d)/$RELEASE.tgz"

# macOS bsdtar: keep macOS attributes out of the archive (GNU tar on EC2 warns on them)
TAR_FLAGS=""
if tar --version 2>/dev/null | grep -q bsdtar; then
  export COPYFILE_DISABLE=1
  TAR_FLAGS="--no-xattrs --no-mac-metadata"
fi
git ls-files -co --exclude-standard -z | grep -zv -E '(^|/)\.env($|\.)' \
  | tar $TAR_FLAGS --null -czf "$ARCHIVE" -T -
aws s3 cp "$ARCHIVE" "s3://$BUCKET/deploy/$RELEASE.tgz" --region "$REGION" --only-show-errors
echo "uploaded release $RELEASE"

CMD_ID=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE_ID" \
  --document-name AWS-RunShellScript --comment "kixora deploy $RELEASE" \
  --timeout-seconds 3600 \
  --parameters "{\"executionTimeout\":[\"3600\"],\"commands\":[\"aws s3 cp s3://$BUCKET/deploy/$RELEASE.tgz - --region $REGION | tar -xzO deploy/aws/deploy.sh > /tmp/kixora-deploy.sh\",\"bash /tmp/kixora-deploy.sh $BUCKET $RELEASE $REGION $MEDIA_BASE_URL\"]}" \
  --query Command.CommandId --output text)
echo "deploy command: $CMD_ID"

if [ "${KIXORA_WAIT:-0}" != "1" ]; then
  echo "follow it with:"
  echo "  aws ssm get-command-invocation --region $REGION --instance-id $INSTANCE_ID --command-id $CMD_ID --query '[Status,StandardOutputContent,StandardErrorContent]' --output text"
  exit 0
fi

# Poll until the instance reports a final status (Docker builds take a few minutes)
STATUS=Pending
for _ in $(seq 1 120); do
  sleep 15
  STATUS=$(aws ssm get-command-invocation --region "$REGION" --instance-id "$INSTANCE_ID" \
    --command-id "$CMD_ID" --query Status --output text 2>/dev/null || echo Pending)
  case "$STATUS" in Pending|InProgress|Delayed) continue ;; *) break ;; esac
done
aws ssm get-command-invocation --region "$REGION" --instance-id "$INSTANCE_ID" --command-id "$CMD_ID" \
  --query StandardOutputContent --output text | tail -n 15
echo "deploy status: $STATUS"
[ "$STATUS" = "Success" ]

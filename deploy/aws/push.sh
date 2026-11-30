#!/bin/bash
# Runs on YOUR machine: packages the working tree (git-tracked + new, non-ignored files;
# never .env or node_modules), uploads it to S3 and tells the EC2 instance to deploy it.
# Requires AWS CLI credentials for the account (e.g. `aws login --region ap-southeast-2`).
set -euo pipefail

REGION="${AWS_REGION:-ap-southeast-2}"
BUCKET="${KIXORA_BUCKET:-kixora-media-012088228637-apse2}"
INSTANCE_ID="${KIXORA_INSTANCE_ID:-i-05011fa7303b47bda}"
MEDIA_BASE_URL="${KIXORA_MEDIA_URL:-https://d2qwf7b2kp64d3.cloudfront.net}"

cd "$(git rev-parse --show-toplevel)"
RELEASE="$(date -u +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
ARCHIVE="$(mktemp -d)/$RELEASE.tgz"

# --no-xattrs/--no-mac-metadata: keep macOS attributes out of the archive (GNU tar on EC2 warns on them)
export COPYFILE_DISABLE=1
git ls-files -co --exclude-standard -z | grep -zv -E '(^|/)\.env($|\.)' \
  | tar --no-xattrs --no-mac-metadata --null -czf "$ARCHIVE" -T -
aws s3 cp "$ARCHIVE" "s3://$BUCKET/deploy/$RELEASE.tgz" --region "$REGION" --only-show-errors
echo "uploaded release $RELEASE"

CMD_ID=$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE_ID" \
  --document-name AWS-RunShellScript --comment "kixora deploy $RELEASE" \
  --timeout-seconds 3600 \
  --parameters "{\"executionTimeout\":[\"3600\"],\"commands\":[\"aws s3 cp s3://$BUCKET/deploy/$RELEASE.tgz - --region $REGION | tar -xzO deploy/aws/deploy.sh > /tmp/kixora-deploy.sh\",\"bash /tmp/kixora-deploy.sh $BUCKET $RELEASE $REGION $MEDIA_BASE_URL\"]}" \
  --query Command.CommandId --output text)
echo "deploy command: $CMD_ID"
echo "follow it with:"
echo "  aws ssm get-command-invocation --region $REGION --instance-id $INSTANCE_ID --command-id $CMD_ID --query '[Status,StandardOutputContent,StandardErrorContent]' --output text"

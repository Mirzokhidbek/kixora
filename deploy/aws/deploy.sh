#!/bin/bash
# Runs ON the EC2 instance (via SSM Run Command) to deploy one release of Kixora.
#   1. downloads the source archive uploaded to S3 by deploy/aws/push.sh
#   2. writes env files from SSM Parameter Store (/kixora/*) - secrets never touch git or S3
#   3. builds and (re)starts the containers
# Usage: deploy.sh <bucket> <release-id> <region> <media-base-url>
set -euo pipefail

BUCKET="$1"
RELEASE="$2"
REGION="$3"
MEDIA_BASE_URL="$4"

BASE=/opt/kixora
DIR="$BASE/releases/$RELEASE"
mkdir -p "$DIR"

aws s3 cp "s3://$BUCKET/deploy/$RELEASE.tgz" "$BASE/$RELEASE.tgz" --region "$REGION" --only-show-errors
tar -xzf "$BASE/$RELEASE.tgz" -C "$DIR"
rm -f "$BASE/$RELEASE.tgz"

cd "$DIR/deploy/aws"
umask 077
for name in backend agent client; do
  aws ssm get-parameter --region "$REGION" --name "/kixora/$name-env" --with-decryption \
    --query Parameter.Value --output text > ".env.$name"
done

export MEDIA_BASE_URL
docker compose -f docker-compose.aws.yml up -d --build --remove-orphans
ln -sfn "$DIR" "$BASE/current"

# Keep the last 3 releases and drop dangling images
ls -1dt "$BASE"/releases/* | tail -n +4 | xargs -r rm -r --
docker image prune -f > /dev/null

docker compose -f docker-compose.aws.yml ps

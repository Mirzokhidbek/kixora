import { test } from "node:test";
import assert from "node:assert/strict";
import path from "path";
import { isS3Enabled, s3KeyForLocalPath } from "../src/libs/mediaStorage";

const root = path.resolve("/srv/kixora/uploads");

test("s3KeyForLocalPath: maps a file in the upload dir to the same path used in URLs", () => {
  assert.equal(
    s3KeyForLocalPath(path.join(root, "products", "1700_ab_w960.webp"), root),
    "uploads/products/1700_ab_w960.webp"
  );
  assert.equal(s3KeyForLocalPath(path.join(root, "members", "a.webp"), root), "uploads/members/a.webp");
});

test("s3KeyForLocalPath: rejects paths outside the upload dir", () => {
  assert.equal(s3KeyForLocalPath(path.resolve("/etc/passwd"), root), null);
  assert.equal(s3KeyForLocalPath(path.join(root, "..", "secret.txt"), root), null);
  assert.equal(s3KeyForLocalPath(root, root), null);
});

test("isS3Enabled: off unless S3_BUCKET is configured", () => {
  assert.equal(isS3Enabled(), Boolean(process.env.S3_BUCKET));
});

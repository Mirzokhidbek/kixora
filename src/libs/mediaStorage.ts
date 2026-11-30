import fs from "fs";
import path from "path";
import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "./config";
import { logger } from "./logger";

/**
 * Optional S3 mirror for uploaded images.
 *
 * Uploads are still written and optimized on local disk first (multer + sharp). When
 * S3_BUCKET is set, the finished files are copied to S3 under the same path the app
 * already uses in URLs and in the DB ("uploads/<folder>/<file>"), then deleted locally.
 * Stored paths never change, so switching storage needs no data migration.
 */
const client = env.s3Bucket ? new S3Client({ region: env.awsRegion }) : null;

export const isS3Enabled = (): boolean => client !== null;

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
};

/** S3 key for a file inside env.uploadDir ("uploads/products/x.webp"), or null if it is outside it */
export function s3KeyForLocalPath(absPath: string, uploadDir: string = env.uploadDir): string | null {
  const rel = path.relative(uploadDir, absPath).split(path.sep).join("/");
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return `uploads/${rel}`;
}

/** Copies local upload files to S3. File names are unique and never rewritten, so they cache for a year. */
export async function putLocalFiles(absPaths: string[]): Promise<string[]> {
  if (!client) return [];
  const uploaded: string[] = [];
  try {
    for (const file of absPaths) {
      const key = s3KeyForLocalPath(file);
      if (!key) throw new Error("Upload is outside the upload directory");
      await client.send(
        new PutObjectCommand({
          Bucket: env.s3Bucket,
          Key: key,
          Body: await fs.promises.readFile(file),
          ContentType: CONTENT_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
          CacheControl: "public, max-age=31536000, immutable",
        })
      );
      uploaded.push(key);
    }
    return uploaded;
  } catch (err) {
    await deleteKeys(uploaded); // all-or-nothing: no half-uploaded image sets
    throw err;
  }
}

/** Best-effort delete of S3 objects; failures are logged, never thrown */
export async function deleteKeys(keys: string[]): Promise<void> {
  if (!client || !keys.length) return;
  try {
    await client.send(
      new DeleteObjectsCommand({
        Bucket: env.s3Bucket,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      })
    );
  } catch (err) {
    logger.error("Failed to remove S3 uploads", { count: keys.length, err });
  }
}

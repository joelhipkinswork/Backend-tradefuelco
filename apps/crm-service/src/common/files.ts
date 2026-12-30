import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { BadRequestException, Logger } from "@nestjs/common";
import { config } from "@tradefuel/shared-config";
import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { basename, join } from "path";
import { prisma } from "@tradefuel/database";
import sharp from "sharp";

/** Upload names: a random uuid, "-sm" for the thumbnail. Old uploads are jpg/png. */
export const FILE_NAME = /^[0-9a-f-]{36}(-sm)?\.(jpg|png|webp)$/;

sharp.cache(false); // nothing is read twice, so keep memory for the next upload

const FULL_SIDE = 2048;
const THUMB_SIDE = 480;
/** Refuse images over ~100 megapixels before decoding them (a tiny file can claim a huge size). */
const MAX_PIXELS = 100_000_000;

const s = config.storage;
if (s.driver === "s3" && !(s.endpoint && s.bucket && s.accessKeyId && s.secretAccessKey && s.publicUrl)) {
  throw new Error("STORAGE_DRIVER=s3 needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_PUBLIC_URL");
}
const bucket = s.driver === "s3"
  ? new S3Client({ endpoint: s.endpoint, region: s.region, forcePathStyle: true, credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey } })
  : null;

/** Writes one file and returns the address saved in the database. */
async function put(name: string, data: Buffer) {
  if (bucket) {
    await bucket.send(new PutObjectCommand({
      Bucket: s.bucket, Key: name, Body: data, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable",
    }));
    return `${s.publicUrl}/${name}`;
  }
  await writeFile(join(config.uploadDir, name), data);
  return `/files/${name}`;
}

/**
 * Turns an uploaded image into a 2048px WebP and a 480px thumbnail. Turned upright from the camera's
 * rotation flag, and every bit of metadata (GPS location, camera, time) is dropped: sharp keeps none unless asked.
 */
async function prepare(data: Buffer) {
  try {
    const image = sharp(data, { limitInputPixels: MAX_PIXELS, failOn: "error" }).rotate();
    const fit = (side: number) => image.clone().resize(side, side, { fit: "inside", withoutEnlargement: true });
    const [full, thumb] = await Promise.all([fit(FULL_SIDE).webp({ quality: 82 }).toBuffer(), fit(THUMB_SIDE).webp({ quality: 72 }).toBuffer()]);
    return { full, thumb };
  } catch {
    throw new BadRequestException("That photo couldn't be read. Use a JPG, PNG or WebP image.");
  }
}

/** Saves photos under random names. Returns the full-size and thumbnail address of each. */
export async function savePhotos(files: Buffer[]) {
  // One at a time: a 48MP phone photo takes ~150MB to decode, and the service runs in 512MB.
  const made = [];
  for (const f of files) made.push(await prepare(f)); // all checked before anything is written
  if (!bucket) await mkdir(config.uploadDir, { recursive: true });
  return Promise.all(made.map(async ({ full, thumb }) => {
    const id = randomUUID();
    const [src, small] = await Promise.all([put(`${id}.webp`, full), put(`${id}-sm.webp`, thumb)]);
    return { src, thumb: small };
  }));
}

/** Makes the missing thumbnail for a photo saved before thumbnails existed (local storage). */
export async function makeThumb(src: string) {
  if (!src.startsWith("/files/") || !FILE_NAME.test(basename(src))) return null;
  const { thumb } = await prepare(await readFile(join(config.uploadDir, basename(src))));
  return put(`${randomUUID()}-sm.webp`, thumb);
}

/** Deletes uploads by their saved address. Sample photos and anything unknown are skipped. */
export async function deletePhotos(srcs: (string | null | undefined)[]) {
  for (const src of srcs) {
    if (!src) continue;
    const name = basename(src);
    if (!FILE_NAME.test(name)) continue;
    try {
      if (src.startsWith("/files/")) await unlink(join(config.uploadDir, name));
      else if (bucket && src.startsWith(`${s.publicUrl}/`)) await bucket.send(new DeleteObjectCommand({ Bucket: s.bucket, Key: name }));
    } catch (e) {
      Logger.warn(`Could not delete ${name}: ${(e as Error).message}`, "files");
    }
  }
}

/** Gives older uploads (saved before thumbnails) a thumbnail. Runs once in the background at start-up. */
export async function backfillThumbs(db: typeof prisma) {
  const missing = await db.photo.findMany({ where: { thumb: null, src: { startsWith: "/files/" } }, select: { id: true, src: true } });
  let made = 0;
  for (const p of missing) {
    try {
      const thumb = await makeThumb(p.src);
      if (thumb) { await db.photo.update({ where: { id: p.id }, data: { thumb } }); made++; }
    } catch (e) {
      Logger.warn(`No thumbnail for ${p.src}: ${(e as Error).message}`, "files");
    }
  }
  if (missing.length) Logger.log(`Made ${made} of ${missing.length} missing thumbnails`, "files");
}

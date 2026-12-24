import { BadRequestException, Logger } from "@nestjs/common";
import { config } from "@tradefuel/shared-config";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { basename, join } from "path";

export const FILE_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Decided from the bytes, not the name or the type the browser claims. */
function kind(b: Buffer) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  return null;
}

/** Saves photos under random names and returns their public paths. */
export async function savePhotos(files: Buffer[]) {
  const named = files.map((data) => {
    const ext = kind(data);
    if (!ext) throw new BadRequestException("Photos must be JPG, PNG or WebP");
    return { data, name: `${randomUUID()}.${ext}` };
  });
  await mkdir(config.uploadDir, { recursive: true });
  await Promise.all(named.map((f) => writeFile(join(config.uploadDir, f.name), f.data)));
  return named.map((f) => `/files/${f.name}`);
}

export async function deletePhotos(srcs: string[]) {
  for (const src of srcs) {
    const name = basename(src);
    if (!src.startsWith("/files/") || !FILE_NAME.test(name)) continue;
    await unlink(join(config.uploadDir, name)).catch((e) => Logger.warn(`Could not delete ${name}: ${e.message}`, "files"));
  }
}

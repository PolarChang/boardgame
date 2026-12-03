import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { dirname } from "node:path";
import { defaultSpotlightItems, spotlightItemsSchema, type SpotlightItem, type SpotlightSettings } from "./collection-spotlight";

const blobPath = "collection/spotlight-v2.json";
const isHosted = () => process.env.VERCEL === "1";
const localPath = () => process.env.COLLECTION_SPOTLIGHT_FILE || "tmp/collection-spotlight.json";
// The local file is runtime data. Keep it out of Next's deployment asset tracing.
const localFilesystem = () => process.getBuiltinModule("node:fs/promises");
const missing = (error: unknown) => (error as NodeJS.ErrnoException)?.code === "ENOENT";
const decode = (text: string) => spotlightItemsSchema.parse(JSON.parse(text));

export async function readSpotlightSettings(): Promise<SpotlightSettings> {
  if (isHosted()) {
    const result = await get(blobPath, {
      access: "private", useCache: false, headers: { "accept-encoding": "identity" }, abortSignal: AbortSignal.timeout(5000),
    });
    if (result?.statusCode === 200) {
      const revision = result.blob.etag.replace(/^W\//, "").replace(/-(gzip|br)(?="?$)/, "");
      return { items: decode(await new Response(result.stream).text()), revision };
    }
    if (result) throw new Error("Unexpected spotlight storage response");
  } else {
    try {
      const file = localPath();
      const data = JSON.parse(await localFilesystem().readFile(file, "utf8"));
      return { items: spotlightItemsSchema.parse(data.items), revision: data.revision };
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  return { items: defaultSpotlightItems, revision: null };
}

export async function saveSpotlightSettings(items: SpotlightItem[], revision: string | null): Promise<SpotlightSettings | null> {
  if (isHosted()) {
    try {
      const result = await put(blobPath, JSON.stringify(items), {
        access: "private", addRandomSuffix: false, contentType: "application/json",
        allowOverwrite: revision !== null, ...(revision !== null ? { ifMatch: revision } : {}),
      });
      return { items, revision: result.etag };
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (revision === null && error instanceof Error && /already exists/i.test(error.message))) return null;
      throw error;
    }
  }
  const { mkdir, open, rename, rm, writeFile } = localFilesystem();
  const file = localPath();
  await mkdir(dirname(file), { recursive: true });
  const lockPath = file + ".lock";
  const lock = await open(lockPath, "wx").catch(error => {
    if (error.code === "EEXIST") return null;
    throw error;
  });
  if (!lock) return null;
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    if ((await readSpotlightSettings()).revision !== revision) return null;
    const settings = { items, revision: randomUUID() };
    await writeFile(temporary, JSON.stringify(settings));
    await rename(temporary, file);
    return settings;
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
    await rm(temporary, { force: true });
  }
}

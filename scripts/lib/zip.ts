/**
 * Read and write zip files with nothing but `node:zlib`, so `npm run kit` adds
 * no dependency. Covers what kit zips need: stored and deflated entries,
 * UTF-8 names, no encryption, no Zip64 (a kit is far below 4 GB). Anything
 * else is refused with a message rather than misread.
 *
 * The writer uses a fixed timestamp, so packing the same files twice gives the
 * same bytes and the same SHA-256.
 */
import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

export type ZipEntry = { path: string; data: Buffer };

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

/** Junk that archivers add, never part of a kit. */
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)(\/|$)/;

/**
 * A zip entry's path, made safe to join onto a folder, or null for a
 * directory or junk entry. Throws on a path that would escape the folder.
 */
export function safeEntryPath(raw: string): string | null {
  const path = raw.replace(/\\/g, "/");
  if (path.endsWith("/") || JUNK.test(path)) return null;
  const parts = path.split("/").filter((p) => p !== "" && p !== ".");
  if (path.startsWith("/") || /^[a-zA-Z]:/.test(path) || parts.includes("..")) {
    throw new Error(
      `The zip contains an unsafe path ("${raw}"). It may be damaged or tampered with.`,
    );
  }
  return parts.join("/");
}

export function readZip(buf: Buffer): ZipEntry[] {
  const fail = (why: string): never => {
    throw new Error(`This is not a kit zip we can read: ${why}.`);
  };

  // The end-of-central-directory record sits in the last 22 bytes plus an
  // optional comment of up to 64 KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) fail("no zip directory found");

  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || p === 0xffffffff) fail("Zip64 archives are not supported");

  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== CENTRAL) fail("the zip directory is damaged");
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compressed = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;

    const path = safeEntryPath(name);
    if (path === null) continue;
    if (flags & 1) fail(`"${name}" is encrypted`);
    if (buf.readUInt32LE(local) !== LOCAL) fail(`"${name}" is damaged`);

    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compressed);
    let data: Buffer;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = inflateRawSync(raw);
    else return fail(`"${name}" uses compression method ${method}`);

    if (data.length !== size || crc32(data) !== crc)
      fail(`"${name}" is corrupt (checksum mismatch)`);
    entries.push({ path, data });
  }
  return entries;
}

export function writeZip(entries: ZipEntry[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  // 1980-01-01 00:00, the earliest DOS date: a fixed time for repeatable output.
  const DOS_TIME = 0;
  const DOS_DATE = (0 << 9) | (1 << 5) | 1;

  for (const { path, data } of [...entries].sort((a, b) => a.path.localeCompare(b.path))) {
    const name = Buffer.from(path, "utf8");
    const deflated = deflateRawSync(data);
    const [method, body] = deflated.length < data.length ? [8, deflated] : [0, data];
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, body);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL, 0);
    central.writeUInt16LE(20, 4); // made by
    central.writeUInt16LE(20, 6); // version needed
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);

    offset += local.length + name.length + body.length;
  }

  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(EOCD, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

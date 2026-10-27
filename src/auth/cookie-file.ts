import fsp from "node:fs/promises";
import path from "node:path";
import { BASE_URL, COOKIE_FILE, SESSION_COOKIE_NAMES } from "../config.js";

const TEMPLATE = `# Paste your Overleaf session cookie on the empty line below, then save this file.
# Get it from ${BASE_URL}/project in a browser where you are signed in:
# press F12, open Application (Storage on Firefox), expand Cookies, select the Overleaf origin,
# click the row named ${SESSION_COOKIE_NAMES[0]} and copy the whole Value. It starts with s%3A.
# The server picks it up on the next Overleaf tool call, no restart needed.

`;

export interface CookieFileContents {
  raw: string;
  mtimeMs: number;
}

export async function ensureCookieFile(file: string = COOKIE_FILE): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  try {
    await fsp.writeFile(file, TEMPLATE, { flag: "wx", mode: 0o600 });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
}

export async function readCookieFileIfChanged(
  seenMtimeMs: number,
  file: string = COOKIE_FILE,
): Promise<CookieFileContents | null> {
  let mtimeMs: number;
  try {
    mtimeMs = (await fsp.stat(file)).mtimeMs;
  } catch {
    return null;
  }
  if (mtimeMs === seenMtimeMs) return null;
  const text = await fsp.readFile(file, "utf8");
  const raw = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .join("; ");
  return { raw, mtimeMs };
}

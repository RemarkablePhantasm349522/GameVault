import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
  const [salt, hexKey] = String(storedHash).split(":");
  if (!salt || !hexKey) return false;
  const expected = Buffer.from(hexKey, "hex");
  const actual = await scryptAsync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function ensureCsrfToken(session) {
  if (!session.csrfToken) {
    session.csrfToken = randomBytes(24).toString("hex");
  }
  return session.csrfToken;
}

export function verifyCsrfToken(session, headerToken) {
  if (!session?.csrfToken || typeof headerToken !== "string") return false;
  const a = Buffer.from(session.csrfToken);
  const b = Buffer.from(headerToken);
  return a.length === b.length && timingSafeEqual(a, b);
}

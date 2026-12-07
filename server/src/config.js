export function readConfig(env = process.env) {
  const isProd = env.NODE_ENV === "production";
  const port = Number.parseInt(env.PORT || "3000", 10);
  const mongoUri = env.MONGODB_URI || "";
  const sessionSecret = env.SESSION_SECRET || "dev-only-insecure-secret-change-me";
  const webOrigin = env.WEB_ORIGIN || "http://localhost:5173";

  if (isProd && !mongoUri) {
    throw new Error("MONGODB_URI es obligatorio en producción.");
  }
  if (isProd && (!env.SESSION_SECRET || env.SESSION_SECRET.length < 16)) {
    throw new Error("SESSION_SECRET debe tener al menos 16 caracteres en producción.");
  }

  return { isProd, port, mongoUri, sessionSecret, webOrigin };
}

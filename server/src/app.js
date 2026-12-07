import express from "express";
import session from "express-session";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { ensureCsrfToken, hashPassword, verifyCsrfToken, verifyPassword } from "./auth.js";

const registerSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80),
  email: z.string().trim().email("Correo electrónico inválido.").toLowerCase(),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres.").max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email("Correo electrónico inválido.").toLowerCase(),
  password: z.string().min(1, "Ingresa tu contraseña.").max(128),
});

const gameSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio.").max(120),
  platform: z.string().trim().min(1, "La plataforma es obligatoria.").max(40),
  genre: z.string().trim().min(1, "El género es obligatorio.").max(40),
  status: z.enum(["Pendiente", "Jugando", "Completado", "Abandonado"]),
  hoursPlayed: z.coerce.number().min(0, "Las horas no pueden ser negativas.").max(99999).default(0),
  rating: z
    .union([z.coerce.number().int().min(1).max(5), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  releaseYear: z
    .union([z.coerce.number().int().min(1970).max(2035), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  notes: z.string().trim().max(1000).optional().default(""),
});

function formatZodError(error) {
  return error.issues?.[0]?.message || "Datos inválidos.";
}

export function createApp({ store, sessionStore, config }) {
  const app = express();
  if (config.isProd) {
    app.set("trust proxy", 1);
  }

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: "64kb" }));

  const sessionMiddleware = session({
    name: "gamevault.sid",
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
      path: "/api",
      httpOnly: true,
      sameSite: "lax",
      secure: config.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  });

  app.use("/api", (req, res, next) => {
    if (req.path === "/health") return next();
    return sessionMiddleware(req, res, next);
  });

  // Verificación de origen y CSRF en rutas mutables
  app.use("/api", (req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.path === "/health") {
      return next();
    }
    const origin = req.get("origin");
    if (config.isProd && origin && origin !== config.webOrigin) {
      return res.status(403).json({ message: "Origen no autorizado." });
    }
    const token = req.get("x-csrf-token");
    if (!verifyCsrfToken(req.session, token)) {
      return res.status(403).json({ message: "Token CSRF inválido o expirado. Recarga e intenta de nuevo." });
    }
    return next();
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Demasiados intentos. Espera unos minutos." },
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "gamevault-api" });
  });

  app.get("/api/auth/csrf", (req, res) => {
    const csrfToken = ensureCsrfToken(req.session);
    res.json({ csrfToken });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session?.userId) {
      return res.status(401).json({ message: "No autenticado." });
    }
    const user = await store.findUserById(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: "Sesión no válida." });
    }
    const csrfToken = ensureCsrfToken(req.session);
    return res.json({ user, csrfToken });
  });

  app.post("/api/auth/register", authLimiter, async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }
    const { name, email, password } = parsed.data;
    const existing = await store.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: "Ya existe una cuenta registrada con ese correo." });
    }
    const passwordHash = await hashPassword(password);
    const user = await store.createUser({ name, email, passwordHash });

    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ message: "No se pudo iniciar la sesión." });
      req.session.userId = user.id;
      const csrfToken = ensureCsrfToken(req.session);
      return res.status(201).json({ user, csrfToken });
    });
  });

  app.post("/api/auth/login", authLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }
    const { email, password } = parsed.data;
    const found = await store.findUserByEmail(email);
    if (!found || !(await verifyPassword(password, found.passwordHash))) {
      return res.status(401).json({ message: "Correo o contraseña incorrectos." });
    }
    const user = {
      id: String(found._id),
      name: found.name,
      email: found.email,
      createdAt: found.createdAt,
    };

    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ message: "No se pudo iniciar la sesión." });
      req.session.userId = user.id;
      const csrfToken = ensureCsrfToken(req.session);
      return res.json({ user, csrfToken });
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("gamevault.sid", { path: "/api" });
      res.status(204).end();
    });
  });

  function requireAuth(req, res, next) {
    if (!req.session?.userId) {
      return res.status(401).json({ message: "Debes iniciar sesión para continuar." });
    }
    return next();
  }

  app.get("/api/games", requireAuth, async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    const platform = typeof req.query.platform === "string" ? req.query.platform : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const page = Number.parseInt(String(req.query.page || "1"), 10) || 1;
    const result = await store.listGames(req.session.userId, { q, platform, status, page, limit: 12 });
    return res.json(result);
  });

  app.get("/api/games/:id", requireAuth, async (req, res) => {
    const item = await store.getGame(req.session.userId, req.params.id);
    if (!item) return res.status(404).json({ message: "Videojuego no encontrado." });
    return res.json({ item });
  });

  app.post("/api/games", requireAuth, async (req, res) => {
    const parsed = gameSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }
    const item = await store.createGame(req.session.userId, parsed.data);
    return res.status(201).json({ item });
  });

  app.put("/api/games/:id", requireAuth, async (req, res) => {
    const parsed = gameSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }
    const item = await store.updateGame(req.session.userId, req.params.id, parsed.data);
    if (!item) return res.status(404).json({ message: "Videojuego no encontrado." });
    return res.json({ item });
  });

  app.delete("/api/games/:id", requireAuth, async (req, res) => {
    const deleted = await store.deleteGame(req.session.userId, req.params.id);
    if (!deleted) return res.status(404).json({ message: "Videojuego no encontrado." });
    return res.status(204).end();
  });

  app.use((err, _req, res, _next) => {
    console.error("Error no controlado:", err);
    res.status(500).json({ message: "Error interno del servidor." });
  });

  return app;
}

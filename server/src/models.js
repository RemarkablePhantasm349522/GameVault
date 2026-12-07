import mongoose from "mongoose";
import { randomBytes } from "node:crypto";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

const gameSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    platform: { type: String, required: true, trim: true, maxlength: 40 },
    genre: { type: String, required: true, trim: true, maxlength: 40 },
    status: {
      type: String,
      required: true,
      enum: ["Pendiente", "Jugando", "Completado", "Abandonado"],
      default: "Pendiente",
    },
    hoursPlayed: { type: Number, min: 0, max: 99999, default: 0 },
    rating: { type: Number, min: 1, max: 5, default: null },
    releaseYear: { type: Number, min: 1970, max: 2035, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true },
);

export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
export const GameModel = mongoose.models.Game || mongoose.model("Game", gameSchema);

function serializeUser(doc) {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    createdAt: doc.createdAt,
  };
}

function serializeGame(doc) {
  return {
    id: String(doc._id),
    title: doc.title,
    platform: doc.platform,
    genre: doc.genre,
    status: doc.status,
    hoursPlayed: doc.hoursPlayed ?? 0,
    rating: doc.rating ?? null,
    releaseYear: doc.releaseYear ?? null,
    notes: doc.notes ?? "",
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function computeStats(games) {
  return games.reduce(
    (acc, g) => {
      acc.total += 1;
      acc.totalHours += Number(g.hoursPlayed || 0);
      if (g.status === "Completado") acc.completed += 1;
      else if (g.status === "Jugando") acc.playing += 1;
      else if (g.status === "Pendiente") acc.backlog += 1;
      return acc;
    },
    { total: 0, completed: 0, playing: 0, backlog: 0, totalHours: 0 },
  );
}

export function createMongoStore() {
  return {
    async findUserByEmail(email) {
      return UserModel.findOne({ email: email.toLowerCase() }).lean();
    },
    async findUserById(id) {
      if (!mongoose.isValidObjectId(id)) return null;
      const user = await UserModel.findById(id).lean();
      return user ? serializeUser(user) : null;
    },
    async createUser({ name, email, passwordHash }) {
      const doc = await UserModel.create({ name, email: email.toLowerCase(), passwordHash });
      return serializeUser(doc);
    },
    async listGames(userId, { q = "", platform = "", status = "", page = 1, limit = 12 } = {}) {
      const allUserGames = await GameModel.find({ userId }).sort({ updatedAt: -1 }).lean();
      const stats = computeStats(allUserGames);

      const queryLower = q.trim().toLowerCase();
      const filtered = allUserGames.filter((g) => {
        if (platform && g.platform !== platform) return false;
        if (status && g.status !== status) return false;
        if (queryLower) {
          const hay = `${g.title} ${g.genre} ${g.platform} ${g.notes || ""}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
        }
        return true;
      });

      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(Math.max(1, page), totalPages);
      const start = (safePage - 1) * limit;
      const items = filtered.slice(start, start + limit).map(serializeGame);

      return { items, total, page: safePage, totalPages, stats };
    },
    async getGame(userId, gameId) {
      if (!mongoose.isValidObjectId(gameId)) return null;
      const doc = await GameModel.findOne({ _id: gameId, userId }).lean();
      return doc ? serializeGame(doc) : null;
    },
    async createGame(userId, payload) {
      const doc = await GameModel.create({ ...payload, userId });
      return serializeGame(doc);
    },
    async updateGame(userId, gameId, payload) {
      if (!mongoose.isValidObjectId(gameId)) return null;
      const doc = await GameModel.findOneAndUpdate(
        { _id: gameId, userId },
        { $set: payload },
        { new: true, runValidators: true },
      ).lean();
      return doc ? serializeGame(doc) : null;
    },
    async deleteGame(userId, gameId) {
      if (!mongoose.isValidObjectId(gameId)) return false;
      const res = await GameModel.deleteOne({ _id: gameId, userId });
      return res.deletedCount > 0;
    },
  };
}

export function createMemoryStore() {
  const users = [];
  const games = [];
  const newId = () => randomBytes(12).toString("hex");

  return {
    async findUserByEmail(email) {
      return users.find((u) => u.email === email.toLowerCase()) || null;
    },
    async findUserById(id) {
      const u = users.find((entry) => String(entry._id) === String(id));
      return u ? serializeUser(u) : null;
    },
    async createUser({ name, email, passwordHash }) {
      const now = new Date();
      const doc = { _id: newId(), name, email: email.toLowerCase(), passwordHash, createdAt: now };
      users.push(doc);
      return serializeUser(doc);
    },
    async listGames(userId, { q = "", platform = "", status = "", page = 1, limit = 12 } = {}) {
      const allUserGames = games
        .filter((g) => g.userId === userId)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const stats = computeStats(allUserGames);
      const queryLower = q.trim().toLowerCase();
      const filtered = allUserGames.filter((g) => {
        if (platform && g.platform !== platform) return false;
        if (status && g.status !== status) return false;
        if (queryLower) {
          const hay = `${g.title} ${g.genre} ${g.platform} ${g.notes || ""}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
        }
        return true;
      });
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const safePage = Math.min(Math.max(1, page), totalPages);
      const start = (safePage - 1) * limit;
      return {
        items: filtered.slice(start, start + limit).map(serializeGame),
        total,
        page: safePage,
        totalPages,
        stats,
      };
    },
    async getGame(userId, gameId) {
      const g = games.find((entry) => entry._id === gameId && entry.userId === userId);
      return g ? serializeGame(g) : null;
    },
    async createGame(userId, payload) {
      const now = new Date();
      const doc = { _id: newId(), userId, ...payload, createdAt: now, updatedAt: now };
      games.push(doc);
      return serializeGame(doc);
    },
    async updateGame(userId, gameId, payload) {
      const idx = games.findIndex((entry) => entry._id === gameId && entry.userId === userId);
      if (idx < 0) return null;
      games[idx] = { ...games[idx], ...payload, updatedAt: new Date() };
      return serializeGame(games[idx]);
    },
    async deleteGame(userId, gameId) {
      const idx = games.findIndex((entry) => entry._id === gameId && entry.userId === userId);
      if (idx < 0) return false;
      games.splice(idx, 1);
      return true;
    },
  };
}

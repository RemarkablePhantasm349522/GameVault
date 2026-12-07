import { useCallback, useEffect, useState } from "react";
import {
  Gamepad2,
  Plus,
  Search,
  LogOut,
  Pencil,
  Trash2,
  Clock,
  Star,
  Monitor,
  Globe,
  Loader2,
  CheckCircle2,
  PlayCircle,
  Bookmark,
  Layers,
} from "lucide-react";
import { useAuth } from "./auth/AuthContext.jsx";
import { api, isDesktopApp } from "./lib/api.js";
import { GameFormModal, PLATFORMS, STATUSES } from "./components/GameFormModal.jsx";

const STATUS_BADGES = {
  Pendiente: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Jugando: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  Completado: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  Abandonado: "border-slate-600/40 bg-slate-700/30 text-slate-300",
};

function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
    } catch (err) {
      setError(err.message || "No se pudo completar la autenticación.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
          <Gamepad2 className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">GameVault</h1>
        <p className="mt-1 text-sm text-slate-400">
          Tu colección personal de videojuegos, progreso y reseñas
        </p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300">
          {isDesktopApp ? <Monitor className="h-3.5 w-3.5 text-indigo-400" /> : <Globe className="h-3.5 w-3.5 text-emerald-400" />}
          {isDesktopApp ? "Versión de escritorio (Electron)" : "Versión web"}
        </span>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
        <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              mode === "login" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`rounded-lg py-2 text-sm font-medium transition ${
              mode === "register" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          {mode === "register" && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">Nombre</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre o gamertag"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "login" ? "Entrar a mi colección" : "Crear cuenta"}
          </button>
        </form>
      </div>
    </div>
  );
}

function CollectionDashboard() {
  const { user, logout } = useAuth();
  const [games, setGames] = useState([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, playing: 0, backlog: 0, totalHours: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState(null);

  const loadGames = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (platformFilter) params.set("platform", platformFilter);
      if (statusFilter) params.set("status", statusFilter);
      params.set("page", String(page));
      const data = await api(`/games?${params.toString()}`);
      setGames(data.items);
      setStats(data.stats);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err.message || "Error al cargar la colección.");
    } finally {
      setLoading(false);
    }
  }, [search, platformFilter, statusFilter, page]);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  async function handleSaveGame(payload) {
    if (editingGame) {
      await api(`/games/${editingGame.id}`, { method: "PUT", body: payload });
    } else {
      await api("/games", { method: "POST", body: payload });
    }
    await loadGames();
  }

  async function handleEditOpen(gameId) {
    try {
      const { item } = await api(`/games/${gameId}`);
      setEditingGame(item);
      setModalOpen(true);
    } catch (err) {
      setError(err.message || "No se pudo abrir el registro.");
    }
  }

  async function handleDelete(game) {
    if (!window.confirm(`¿Eliminar "${game.title}" de tu colección?`)) return;
    try {
      await api(`/games/${game.id}`, { method: "DELETE" });
      await loadGames();
    } catch (err) {
      setError(err.message || "No se pudo eliminar el registro.");
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-white">GameVault</span>
                <span className="hidden rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 sm:inline-flex">
                  {isDesktopApp ? "Escritorio" : "Web"}
                </span>
              </div>
              <p className="text-xs text-slate-400">Sesión de {user.name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEditingGame(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nuevo juego</span>
              <span className="sm:hidden">Nuevo</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total</span>
              <Layers className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Jugando</span>
              <PlayCircle className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.playing}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Completados</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.completed}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Pendientes</span>
              <Bookmark className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{stats.backlog}</p>
          </div>
          <div className="col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:col-span-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Horas totales</span>
              <Clock className="h-4 w-4 text-purple-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-white">{Math.round(stats.totalHours * 10) / 10}h</p>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Buscar por título, género o notas..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={platformFilter}
            onChange={(e) => {
              setPlatformFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Todas las plataformas</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Todos los estados</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-indigo-400" />
            <p className="text-sm">Cargando videojuegos...</p>
          </div>
        ) : games.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-16 text-center">
            <Gamepad2 className="mx-auto mb-3 h-10 w-10 text-slate-600" />
            <h3 className="text-base font-semibold text-white">No hay videojuegos para mostrar</h3>
            <p className="mt-1 text-sm text-slate-400">
              {stats.total === 0
                ? "Agrega tu primer videojuego para empezar a organizar tu colección."
                : "Prueba limpiando los filtros de búsqueda."}
            </p>
            {stats.total === 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingGame(null);
                  setModalOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" />
                Agregar mi primer juego
              </button>
            )}
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {games.map((game) => (
                <article
                  key={game.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-white">{game.title}</h3>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGES[game.status] || STATUS_BADGES.Pendiente
                        }`}
                      >
                        {game.status}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5">{game.platform}</span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5">{game.genre}</span>
                      {game.releaseYear && (
                        <span className="rounded-md bg-slate-800 px-2 py-0.5">{game.releaseYear}</span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        {game.hoursPlayed} h
                      </span>
                      {game.rating ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {game.rating}/5
                        </span>
                      ) : (
                        <span>Sin calificar</span>
                      )}
                    </div>

                    {game.notes && (
                      <p className="mt-3 line-clamp-3 text-sm text-slate-300">{game.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-800/80 pt-3">
                    <button
                      type="button"
                      onClick={() => handleEditOpen(game.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(game)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </section>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-sm text-slate-300 disabled:opacity-40"
                >
                  Anterior
                </button>
                <span className="text-sm text-slate-400">
                  Página {page} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-1.5 text-sm text-slate-300 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        )}
      </main>

      <GameFormModal
        open={modalOpen}
        initialGame={editingGame}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveGame}
      />
    </div>
  );
}

export default function App() {
  const { user, ready, bootError, retryBoot } = useAuth();

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center">
        <Loader2 className="mb-4 h-10 w-10 animate-spin text-indigo-500" />
        <h1 className="text-lg font-semibold text-white">Conectando con GameVault...</h1>
        <p className="mt-1 max-w-sm text-sm text-slate-400">
          Si la API en Render estaba en reposo, puede tardar unos segundos en despertar.
        </p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center">
        <Gamepad2 className="mb-3 h-10 w-10 text-rose-400" />
        <h1 className="text-lg font-semibold text-white">No pudimos conectar con el servidor</h1>
        <p className="mt-1 max-w-md text-sm text-slate-400">{bootError}</p>
        <button
          type="button"
          onClick={retryBoot}
          className="mt-5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Reintentar conexión
        </button>
      </div>
    );
  }

  return user ? <CollectionDashboard /> : <AuthScreen />;
}

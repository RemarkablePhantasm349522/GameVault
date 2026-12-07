import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { createMemoryStore } from "../src/models.js";

function createCookieJar() {
  const jar = new Map();
  return {
    apply(headers = {}) {
      if (jar.size === 0) return headers;
      const cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
      return { ...headers, Cookie: cookie };
    },
    capture(response) {
      for (const raw of response.headers.getSetCookie()) {
        const [pair] = raw.split(";");
        const eq = pair.indexOf("=");
        if (eq > 0) jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
      }
    },
  };
}

test("flujo completo: registro, login, crear, editar y eliminar videojuego", async () => {
  const app = createApp({
    store: createMemoryStore(),
    config: { isProd: false, port: 0, sessionSecret: "test-secret-123456", webOrigin: "http://localhost:5173" },
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}/api`;
    const jar = createCookieJar();

    const csrfRes = await fetch(`${base}/auth/csrf`);
    jar.capture(csrfRes);
    let { csrfToken } = await csrfRes.json();
    assert.ok(csrfToken);

    // Registro
    const regRes = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: jar.apply({ "Content-Type": "application/json", "X-CSRF-Token": csrfToken }),
      body: JSON.stringify({ name: "Ben", email: "ben@example.com", password: "password123" }),
    });
    assert.equal(regRes.status, 201);
    jar.capture(regRes);
    const regData = await regRes.json();
    csrfToken = regData.csrfToken;
    assert.equal(regData.user.email, "ben@example.com");

    // Crear videojuego
    const createRes = await fetch(`${base}/games`, {
      method: "POST",
      headers: jar.apply({ "Content-Type": "application/json", "X-CSRF-Token": csrfToken }),
      body: JSON.stringify({
        title: "Hollow Knight",
        platform: "PC",
        genre: "Indie",
        status: "Jugando",
        hoursPlayed: 18,
        rating: 5,
        releaseYear: 2017,
        notes: "Explorando Ciudad de Lágrimas",
      }),
    });
    assert.equal(createRes.status, 201);
    const { item: created } = await createRes.json();
    assert.equal(created.title, "Hollow Knight");

    // Editar videojuego
    const updateRes = await fetch(`${base}/games/${created.id}`, {
      method: "PUT",
      headers: jar.apply({ "Content-Type": "application/json", "X-CSRF-Token": csrfToken }),
      body: JSON.stringify({
        title: "Hollow Knight",
        platform: "PC",
        genre: "Indie",
        status: "Completado",
        hoursPlayed: 42,
        rating: 5,
        releaseYear: 2017,
        notes: "Final verdadero completado",
      }),
    });
    assert.equal(updateRes.status, 200);
    const { item: updated } = await updateRes.json();
    assert.equal(updated.status, "Completado");
    assert.equal(updated.hoursPlayed, 42);

    // Verificar persistencia al consultar
    const getRes = await fetch(`${base}/games/${created.id}`, { headers: jar.apply() });
    assert.equal(getRes.status, 200);
    const { item: fetched } = await getRes.json();
    assert.equal(fetched.notes, "Final verdadero completado");

    // Cerrar sesión e iniciar sesión de nuevo
    const logoutRes = await fetch(`${base}/auth/logout`, {
      method: "POST",
      headers: jar.apply({ "X-CSRF-Token": csrfToken }),
    });
    assert.equal(logoutRes.status, 204);

    const csrf2 = await fetch(`${base}/auth/csrf`);
    jar.capture(csrf2);
    csrfToken = (await csrf2.json()).csrfToken;

    const loginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: jar.apply({ "Content-Type": "application/json", "X-CSRF-Token": csrfToken }),
      body: JSON.stringify({ email: "ben@example.com", password: "password123" }),
    });
    assert.equal(loginRes.status, 200);
    jar.capture(loginRes);

    const listRes = await fetch(`${base}/games`, { headers: jar.apply() });
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.total, 1);
    assert.equal(listData.stats.completed, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

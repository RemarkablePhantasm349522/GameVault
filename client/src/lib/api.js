let csrfToken;
let csrfRequest;

export const isDesktopApp = Boolean(typeof window !== "undefined" && window.gamevaultDesktop);

export async function api(path, { method = "GET", body } = {}) {
  try {
    if (window.gamevaultDesktop) {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const { status, data } = await window.gamevaultDesktop.request({ path, method, body: payload });
      if (status >= 400) {
        throw Object.assign(new Error(data?.message || "No se pudo completar la solicitud."), {
          status,
        });
      }
      return data;
    }

    if (method !== "GET" && !csrfToken) {
      await csrf();
    }

    const response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = response.status === 204 ? null : await response.json();
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        csrfToken = undefined;
        csrfRequest = undefined;
      }
      throw Object.assign(new Error(data?.message || "No se pudo completar la solicitud."), {
        status: response.status,
      });
    }
    if (data?.csrfToken) {
      csrfToken = data.csrfToken;
    }
    return data;
  } catch (error) {
    if (error.status) throw error;
    throw new Error(
      "No pudimos conectar con GameVault. Si el servidor está en reposo, espera unos segundos e intenta de nuevo.",
    );
  }
}

export function csrf() {
  if (window.gamevaultDesktop) return Promise.resolve();
  csrfRequest ??= api("/auth/csrf").catch((error) => {
    csrfRequest = undefined;
    throw error;
  });
  return csrfRequest;
}

export function resetCsrf() {
  csrfToken = undefined;
  csrfRequest = undefined;
}

let readinessRequest;
export async function waitForApi() {
  readinessRequest ??= probeApi().finally(() => {
    readinessRequest = undefined;
  });
  return readinessRequest;
}

async function probeApi() {
  const deadline = performance.now() + 90000;
  while (performance.now() < deadline) {
    try {
      if (window.gamevaultDesktop) {
        if ((await api("/health"))?.status === "ok") return;
        throw new Error("API no disponible.");
      }
      const remaining = Math.ceil(deadline - performance.now());
      const response = await fetch("/api/health", {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        signal: AbortSignal.timeout(Math.max(1, Math.min(12000, remaining))),
      });
      if (response.ok && (await response.json())?.status === "ok") return;
    } catch {
      // Durante la reactivación en Render el proxy puede tardar unos segundos.
    }
    const pause = Math.min(3000, deadline - performance.now());
    if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
  }
  throw new Error("El servidor todavía no responde. Reintenta la conexión.");
}

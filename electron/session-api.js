const cookieName = "gamevault.sid";

export function createSessionApi({ cookies, apiOrigin, webOrigin }) {
  let csrfToken;
  let pending = Promise.resolve();

  async function saveCookie(response, url) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split(";").map((entry) => entry.trim());
      const prefix = `${cookieName}=`;
      if (!pair.startsWith(prefix)) continue;

      const fields = new Map(
        attributes.map((entry) => {
          const index = entry.indexOf("=");
          return index < 0
            ? [entry.toLowerCase(), true]
            : [entry.slice(0, index).toLowerCase(), entry.slice(index + 1)];
        }),
      );

      const secure = new URL(url).protocol === "https:";
      const expiresRaw = fields.get("expires");
      const expirationDate = expiresRaw ? Date.parse(expiresRaw) / 1000 : Date.now() / 1000 + 7 * 24 * 3600;

      if (expirationDate <= Date.now() / 1000) {
        await cookies.remove(url, cookieName);
      } else {
        await cookies.set({
          url,
          name: cookieName,
          value: pair.slice(prefix.length),
          path: "/api",
          httpOnly: true,
          sameSite: "lax",
          secure,
          expirationDate,
        });
      }
      await cookies.flushStore();
    }
  }

  async function send({ path, method, body }) {
    const url = new URL(`/api${path}`, apiOrigin).href;
    const isHealth = path === "/health";
    const stored = isHealth ? [] : await cookies.get({ url, name: cookieName });

    const response = await fetch(url, {
      method,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(isHealth ? 12000 : 20000),
      headers: {
        Origin: webOrigin,
        ...(stored.length ? { Cookie: stored.map(({ name, value }) => `${name}=${value}`).join("; ") } : {}),
        ...(typeof body === "string" ? { "Content-Type": "application/json" } : {}),
        ...(method !== "GET" && csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
    });

    if (!isHealth) await saveCookie(response, url);
    const data = response.status === 204 ? null : await response.json();

    if ([401, 403].includes(response.status) || path === "/auth/logout") {
      csrfToken = undefined;
    }
    if (data && Object.hasOwn(data, "csrfToken")) {
      csrfToken = data.csrfToken;
      delete data.csrfToken;
    }
    return { status: response.status, data };
  }

  return (action) => {
    if (action.path === "/health") return send(action);
    const result = pending.then(async () => {
      if (action.method !== "GET" && !csrfToken) {
        const response = await send({ path: "/auth/csrf", method: "GET" });
        if (!csrfToken) return response;
      }
      return send(action);
    });
    pending = result.catch(() => {});
    return result;
  };
}

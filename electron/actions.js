const idPattern = "[a-f0-9]{24}";
const gameRoute = new RegExp(`^/games/${idPattern}$`);
const allowedQueries = new Set(["page", "q", "platform", "status"]);

export function getAction(request) {
  const { path, method, body } = request ?? {};
  if (typeof path !== "string" || path.length > 1500) return;

  const [route, query, extra] = path.split("?");
  if (
    extra !== undefined ||
    (query !== undefined &&
      (route !== "/games" ||
        method !== "GET" ||
        [...new URLSearchParams(query).keys()].some((k) => !allowedQueries.has(k))))
  ) {
    return;
  }

  if (
    method === "GET" &&
    body === undefined &&
    (["/health", "/auth/me", "/games"].includes(route) || gameRoute.test(route))
  ) {
    return { path, method };
  }

  if (body === undefined && ((method === "DELETE" && gameRoute.test(route)) || (method === "POST" && route === "/auth/logout"))) {
    return { path, method };
  }

  if (
    (method === "POST" && ["/auth/register", "/auth/login", "/games"].includes(route)) ||
    (method === "PUT" && gameRoute.test(route))
  ) {
    if (typeof body === "string" && Buffer.byteLength(body) <= 16384) {
      return { path, method, body };
    }
  }
}

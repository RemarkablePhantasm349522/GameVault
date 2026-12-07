import { app, BrowserWindow, ipcMain, net, protocol, session } from "electron";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { getAction } from "./actions.js";
import { createSessionApi } from "./session-api.js";

const appPage = "gamevault://app/index.html";

function loadOrigins() {
  let fileConfig = {};
  try {
    const raw = readFileSync(resolve(app.getAppPath(), "electron/config.json"), "utf8");
    fileConfig = JSON.parse(raw);
  } catch {
    fileConfig = {};
  }
  return {
    apiOrigin: process.env.GAMEVAULT_API_URL || fileConfig.apiOrigin || "http://127.0.0.1:3000",
    webOrigin: process.env.GAMEVAULT_WEB_URL || fileConfig.webOrigin || "http://localhost:5173",
  };
}

protocol.registerSchemesAsPrivileged([
  { scheme: "gamevault", privileges: { standard: true, secure: true } },
]);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 360,
    minHeight: 560,
    backgroundColor: "#020617",
    title: "GameVault — Gestor de Colección de Videojuegos",
    webPreferences: {
      preload: resolve(app.getAppPath(), "electron/preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event) => event.preventDefault());
  mainWindow.on("closed", () => {
    mainWindow = undefined;
  });

  void mainWindow.loadURL(appPage);
}

app.whenReady().then(() => {
  const files = resolve(app.getAppPath(), "client/dist");

  protocol.handle("gamevault", async (request) => {
    const url = new URL(request.url);
    const filename = resolve(files, `.${url.pathname}`);
    if (
      request.method !== "GET" ||
      url.host !== "app" ||
      !filename.startsWith(files + sep) ||
      (url.pathname !== "/index.html" && !/^\/assets\/[\w.-]+$/.test(url.pathname))
    ) {
      return new Response(null, { status: 404 });
    }
    const response = await net.fetch(pathToFileURL(filename).href);
    const headers = new Headers(response.headers);
    headers.set(
      "Content-Security-Policy",
      [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        "object-src 'none'",
      ].join("; "),
    );
    return new Response(response.body, { status: response.status, headers });
  });

  const renderer = session.defaultSession;
  renderer.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  renderer.setPermissionCheckHandler(() => false);

  const { apiOrigin, webOrigin } = loadOrigins();
  const transport = createSessionApi({
    cookies: session.fromPartition("persist:gamevault-api").cookies,
    apiOrigin,
    webOrigin,
  });

  ipcMain.handle("gamevault:request", (event, request) => {
    const frame = event.senderFrame;
    if (
      event.sender !== mainWindow?.webContents ||
      !frame ||
      frame.parent ||
      frame.url.split("#")[0] !== appPage
    ) {
      throw new Error("Remitente de GameVault inválido.");
    }
    const action = getAction(request);
    if (!action) {
      throw new Error("Acción de GameVault no permitida.");
    }
    return transport(action);
  });

  createWindow();
  app.on("activate", () => {
    if (!mainWindow) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

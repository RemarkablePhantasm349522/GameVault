# GameVault — Gestor de Colección de Videojuegos

Aplicación web y de escritorio (Electron) para organizar tu colección personal de videojuegos, inspirada en la arquitectura y flujos de las guías GPB.

## Funcionalidades

- **Registro e inicio de sesión** con sesiones persistentes en MongoDB (`connect-mongo`), contraseñas cifradas con `scrypt` y protección CSRF.
- **Gestión CRUD de videojuegos**: crear, editar, consultar y eliminar registros con título, plataforma, género, estado (`Pendiente`, `Jugando`, `Completado`, `Abandonado`), horas jugadas, calificación (1–5), año de lanzamiento y notas.
- **Dashboard y filtros**: estadísticas en tiempo real, búsqueda por texto y filtros por plataforma y estado.
- **Doble plataforma**: versión web publicada en línea (Render) y aplicación de escritorio con **Electron** conectada a la misma API.

---

## Requisitos

- **Node.js** 20 o superior (probado con Node 22.14.0)
- **npm** 10 o superior
- Cuenta y clúster en **MongoDB Atlas**

---

## Ejecución en desarrollo (local)

1. Instala las dependencias desde la raíz del proyecto:
   ```sh
   npm install
   ```

2. Configura `server/.env` a partir de `server/.env.example`:
   ```env
   PORT=3000
   NODE_ENV=development
   MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>.mongodb.net/gamevault?retryWrites=true&w=majority&appName=Cluster0
   SESSION_SECRET=tu-secreto-largo-y-aleatorio
   WEB_ORIGIN=http://localhost:5173
   ```

3. Verifica la conexión a MongoDB Atlas:
   ```sh
   npm run check:atlas
   ```

4. Inicia el servidor y el cliente en dos terminales separadas:
   ```sh
   # Terminal 1 (API)
   npm run dev:server

   # Terminal 2 (Web)
   npm run dev:client
   ```
   Abre `http://localhost:5173` en tu navegador.

5. Ejecutar pruebas automatizadas de la API:
   ```sh
   npm test
   ```

---

## Abrir la versión de escritorio (Electron)

1. Con la API corriendo (ya sea localmente con `npm run dev:server` o apuntando a tu URL de Render en `electron/config.json`):
   ```sh
   npm run desktop
   ```

2. Para conectar Electron con la API desplegada en Render, edita `electron/config.json`:
   ```json
   {
     "apiOrigin": "https://tu-servicio-api.onrender.com",
     "webOrigin": "https://tu-sitio-web.onrender.com"
   }
   ```

3. (Opcional) Para empaquetar un ejecutable portable en Windows:
   ```sh
   npm run package:win
   ```

---

## Despliegue en Render (Versión Web en Línea)

1. Sube este repositorio a **GitHub** (asegúrate de que `server/.env` **no** se suba; ya está en `.gitignore`).
2. En **MongoDB Atlas** -> **Network Access**, permite el acceso desde Render (`0.0.0.0/0`).
3. En **Render**, crea un nuevo **Blueprint** conectando tu repositorio de GitHub (usará el archivo `render.yaml`):
   - En el servicio **`gamevault-api`**, configura las variables de entorno:
     - `MONGODB_URI`: tu cadena de conexión de MongoDB Atlas.
     - `WEB_ORIGIN`: la URL pública de tu sitio estático en Render (ej. `https://gamevault-web.onrender.com`).
   - En el servicio **`gamevault-web`**, verifica que la regla de rewrite `/api/*` apunte a la URL real de tu servicio `gamevault-api`.

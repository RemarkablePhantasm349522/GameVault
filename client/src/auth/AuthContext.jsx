import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, resetCsrf, waitForApi } from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState("");

  const bootstrap = useCallback(async () => {
    setBootError("");
    try {
      await waitForApi();
      const data = await api("/auth/me");
      setUser(data.user);
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
      } else {
        setBootError(error.message || "Error al conectar con el servidor.");
      }
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  async function login({ email, password }) {
    const data = await api("/auth/login", { method: "POST", body: { email, password } });
    setUser(data.user);
    return data.user;
  }

  async function register({ name, email, password }) {
    const data = await api("/auth/register", { method: "POST", body: { name, email, password } });
    setUser(data.user);
    return data.user;
  }

  async function logout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      resetCsrf();
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, ready, bootError, retryBoot: bootstrap, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}

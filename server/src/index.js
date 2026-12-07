import mongoose from "mongoose";
import MongoStore from "connect-mongo";
import { readConfig } from "./config.js";
import { createApp } from "./app.js";
import { createMemoryStore, createMongoStore } from "./models.js";

const config = readConfig();

async function start() {
  let store;
  let sessionStore;

  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri);
    console.log("Conectado a MongoDB Atlas.");
    store = createMongoStore();
    sessionStore = MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: "sessions",
      ttl: 7 * 24 * 60 * 60,
    });
  } else {
    console.warn("MONGODB_URI no configurado; usando almacenamiento en memoria (solo desarrollo).");
    store = createMemoryStore();
  }

  const app = createApp({ store, sessionStore, config });
  app.listen(config.port, "0.0.0.0", () => {
    console.log(`GameVault API escuchando en http://127.0.0.1:${config.port}`);
  });
}

start().catch((error) => {
  console.error("No se pudo iniciar el servidor:", error);
  process.exit(1);
});

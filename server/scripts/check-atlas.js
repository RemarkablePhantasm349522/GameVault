import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("Falta MONGODB_URI en server/.env");
  process.exit(1);
}

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const admin = mongoose.connection.db.admin();
  const ping = await admin.ping();
  console.log("Conexión exitosa a MongoDB Atlas:", ping);
  await mongoose.disconnect();
} catch (error) {
  console.error("Error conectando a MongoDB Atlas:", error.message);
  process.exit(1);
}

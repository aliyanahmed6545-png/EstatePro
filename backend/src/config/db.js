import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env.js";

// On this Windows network, Node's DNS lookup for "mongodb+srv://" addresses is refused.
// Use public DNS servers in development. The production host (Vercel) doesn't need this.
if (!env.isProduction) {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

// On Vercel the same function instance handles many requests, and each one calls connectDB().
// We keep the first connection promise and reuse it, so only ONE connection is ever opened.
let connectionPromise = null;

const connectDB = () => {
  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.mongoUri, {
        serverSelectionTimeoutMS: 10000, // fail after 10 s instead of hanging
      })
      .then((conn) => {
        console.log(`MongoDB connected: ${conn.connection.name}`);
        mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));
        mongoose.connection.on("reconnected", () => console.log("MongoDB reconnected"));
        return conn;
      })
      .catch((error) => {
        connectionPromise = null; // let the next request try again
        throw error;
      });
  }
  return connectionPromise;
};

// Mongoose readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

export const getDbStatus = () => DB_STATES[mongoose.connection.readyState] ?? "unknown";

export default connectDB;

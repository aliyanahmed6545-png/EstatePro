import { env } from "./config/env.js"; // first: loads and checks .env
import app from "./app.js";
import connectDB from "./config/db.js";

const startServer = async () => {
  try {
    await connectDB(); // connect to the database first...
    app.listen(env.port, () => {
      console.log(`EstatePro API running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1); // ...and stop if it fails
  }
};

startServer();

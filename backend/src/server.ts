import { createApp } from "./app.ts";
import { connect } from "./db.ts";

const prisma = connect();
const port = Number(process.env.API_PORT) || 4000;
// This computer only: browsers reach it through the frontend, which passes /api on
createApp(prisma)
  .on("error", (error) => {
    console.error(`The API could not start: ${error.message}`);
    process.exit(1);
  })
  .listen(port, "127.0.0.1", () => console.log(`API ready on http://127.0.0.1:${port}/api`));

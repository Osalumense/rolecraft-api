import { createServer } from "./src/server";

const { app, env } = createServer();

app.listen(env.PORT);

// eslint-disable-next-line no-console
console.log(`rolecraft-api listening on http://localhost:${env.PORT}`);
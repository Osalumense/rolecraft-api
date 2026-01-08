import { createServer } from "./src/server";

const { app, config } = createServer();

app.listen(config.server.port);

// eslint-disable-next-line no-console
console.log(`rolecraft-api listening on http://localhost:${config.server.port}`);
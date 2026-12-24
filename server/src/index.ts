import { createApp } from "./app.ts";
import { type Config, loadConfig } from "./config.ts";
import { createLogger } from "./logging.ts";

function readConfig(): Config {
  try {
    return loadConfig(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const config = readConfig();
const logger = createLogger(config.LOG_LEVEL);

// 127.0.0.1 keeps the server off the network until the app has a login (F6).
createApp(logger).listen(config.PORT, "127.0.0.1", (error) => {
  if (error) throw error;
  logger.info({ port: config.PORT }, "server started");
});

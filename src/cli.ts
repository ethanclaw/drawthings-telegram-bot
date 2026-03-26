#!/usr/bin/env node

import { startBot } from "./bot.js";

const EXIT_RUNTIME_ERROR = 1;

void startBot().catch((error: unknown) => {
  if (error instanceof Error) {
    console.error(`Failed to start bot: ${error.message}`);
  } else {
    console.error(`Failed to start bot: ${String(error)}`);
  }
  process.exit(EXIT_RUNTIME_ERROR);
});
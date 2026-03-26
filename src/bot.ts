import { Bot, Context, GrammyError, HttpError, InputFile } from "grammy";
import { loadConfig } from "./config.js";
import { drawThingsApi, GenerateRequest } from "./drawthings-api.js";
import fs from "fs";

function parseCommand(text: string): { command: string; args: string } | null {
  const match = text.match(/^\/(\w+)(.*)$/);
  if (!match) return null;
  return {
    command: match[1],
    args: match[2].trim(),
  };
}

function parseGenerationParams(
  args: string,
): Partial<GenerateRequest> & { prompt: string } {
  const params: Partial<GenerateRequest> & { prompt: string } = {
    prompt: args,
  };

  const negativeMatch = args.match(/--negative\s+([^-]+?)(?=\s+--|\s*$)/);
  if (negativeMatch) {
    params.negativePrompt = negativeMatch[1].trim();
    args = args.replace(negativeMatch[0], "");
  }

  const seedMatch = args.match(/--seed\s+(\d+)/);
  if (seedMatch) {
    params.seed = parseInt(seedMatch[1], 10);
    args = args.replace(seedMatch[0], "");
  }

  const widthMatch = args.match(/--width\s+(\d+)/);
  if (widthMatch) {
    params.width = parseInt(widthMatch[1], 10);
    args = args.replace(widthMatch[0], "");
  }

  const heightMatch = args.match(/--height\s+(\d+)/);
  if (heightMatch) {
    params.height = parseInt(heightMatch[1], 10);
    args = args.replace(heightMatch[0], "");
  }

  const stepsMatch = args.match(/--steps\s+(\d+)/);
  if (stepsMatch) {
    params.steps = parseInt(stepsMatch[1], 10);
    args = args.replace(stepsMatch[0], "");
  }

  const guidanceMatch = args.match(/--guidance\s+([\d.]+)/);
  if (guidanceMatch) {
    params.guidanceScale = parseFloat(guidanceMatch[1]);
    args = args.replace(guidanceMatch[0], "");
  }

  const samplerMatch = args.match(/--sampler\s+(\S+)/);
  if (samplerMatch) {
    params.sampler = samplerMatch[1];
    args = args.replace(samplerMatch[0], "");
  }

  const modelMatch = args.match(/--model\s+(\S+)/);
  if (modelMatch) {
    params.model = modelMatch[1];
    args = args.replace(modelMatch[0], "");
  }

  params.prompt = args.trim();

  return params;
}

async function handleImageGeneration(
  ctx: Context,
  prompt: string,
  negativePrompt?: string,
  seed?: number,
  width?: number,
  height?: number,
  steps?: number,
  guidanceScale?: number,
  sampler?: string,
  model?: string,
): Promise<void> {
  await ctx.reply("🎨 Generating image... Please wait.");

  const cfg = loadConfig();

  const fullPrompt = cfg.defaultPositivePrompt
    ? `${cfg.defaultPositivePrompt}, ${prompt}`
    : prompt;

  const finalNegativePrompt = negativePrompt || cfg.defaultNegativePrompt;

  const result = await drawThingsApi.generateImage({
    prompt: fullPrompt,
    negativePrompt: finalNegativePrompt,
    seed,
    width: width ?? cfg.defaultWidth,
    height: height ?? cfg.defaultHeight,
    steps: steps ?? cfg.defaultSteps,
    guidanceScale: guidanceScale ?? cfg.defaultGuidanceScale,
    sampler: sampler || cfg.defaultSampler,
    model,
  });

  if (!result.success || !result.filepath) {
    await ctx.reply(`❌ Generation failed: ${result.error}`);
    return;
  }

  try {
    await ctx.replyWithPhoto(
      new InputFile(fs.createReadStream(result.filepath)),
    );
    await ctx.reply(`✅ Generated: ${result.filename}`);
  } catch (error) {
    await ctx.reply(
      `❌ Failed to send image: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    );
  }
}

export function createBot(): Bot {
  const cfg = loadConfig();
  const bot = new Bot(cfg.telegramBotToken);

  bot.use(async (ctx, next) => {
    const userId = ctx.from?.id.toString();
    if (userId !== cfg.allowedUserId) {
      console.warn(`Unauthorized access attempt from user ID: ${userId}`);
      return;
    }
    await next();
  });

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "Welcome to DrawThings Bot! 🎨\n\n" +
        "Send me a prompt to generate an image.\n\n" +
        "Options:\n" +
        "--negative <text> - Negative prompt\n" +
        "--seed <number> - Random seed\n" +
        "--width <pixels> - Image width (default 1024)\n" +
        "--height <pixels> - Image height (default 1024)\n" +
        "--steps <number> - Number of steps\n" +
        "--guidance <number> - Guidance scale\n" +
        "--sampler <name> - Sampler name\n" +
        "--model <name> - Model name\n\n" +
        "Example:\n" +
        "/generate a beautiful sunset --negative blurry --width 512 --height 512",
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "DrawThings Bot Help:\n\n" +
        "/start - Show welcome message\n" +
        "/generate <prompt> - Generate an image\n" +
        "/health - Check DrawThings API status\n" +
        "/help - Show this help message",
    );
  });

  bot.command("health", async (ctx) => {
    const isHealthy = await drawThingsApi.checkHealth();
    if (isHealthy) {
      await ctx.reply("✅ DrawThings API is connected");
    } else {
      await ctx.reply("❌ DrawThings API is not reachable");
    }
  });

  bot.command("generate", async (ctx) => {
    const parsed = parseCommand(ctx.message?.text || "");
    if (!parsed || !parsed.args) {
      await ctx.reply(
        "Usage: /generate <prompt> [options]\n\n" +
          "Options:\n" +
          "--negative <text>\n" +
          "--seed <number>\n" +
          "--width <pixels>\n" +
          "--height <pixels>\n" +
          "--steps <number>\n" +
          "--guidance <number>\n" +
          "--sampler <name>\n" +
          "--model <name>",
      );
      return;
    }

    const params = parseGenerationParams(parsed.args);
    await handleImageGeneration(ctx, params.prompt);
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text;
    if (text.startsWith("/")) return;

    await handleImageGeneration(ctx, text);
  });

  bot.catch((err) => {
    const ctx = err.ctx;
    if (err instanceof GrammyError) {
      console.error(`Grammy error: ${err.message}`);
    } else if (err instanceof HttpError) {
      console.error(`HTTP error: ${err.message}`);
    } else {
      console.error(`Unknown error: ${err}`);
    }

    if (ctx) {
      ctx.reply("An error occurred while processing your request.");
    }
  });

  return bot;
}

export async function startBot(): Promise<void> {
  const bot = createBot();
  const cfg = loadConfig();

  console.log("DrawThings Telegram Bot is starting...");
  console.log(`Authorized user ID: ${cfg.allowedUserId}`);
  console.log(`Output directory: ${cfg.outputDirectory}`);
  console.log(`DrawThings API: ${cfg.drawThingsApiBase}`);

  await bot.start();
  console.log("Bot is running!");

  const stopSignal = async () => {
    console.log("\nStopping bot...");
    await bot.stop();
    process.exit(0);
  };

  process.on("SIGINT", stopSignal);
  process.on("SIGTERM", stopSignal);
}

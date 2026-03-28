import {
  Bot,
  Context,
  GrammyError,
  HttpError,
  InputFile,
  NextFunction,
} from "grammy";
import { loadConfig } from "./config.js";
import { drawThingsApi, GenerateRequest } from "./drawthings-api.js";
import {
  keyboardManager,
  DEFAULT_NEGATIVE_PROMPT,
} from "./keyboard/manager.js";
import { BOT_COMMANDS } from "./bot/commands/definitions.js";
import {
  showRatioSelectionMenu,
  handleRatioSelect,
} from "./bot/handlers/ratio.js";
import {
  showStepsSelectionMenu,
  handleStepsSelect,
  handleCustomStepsInput,
} from "./bot/handlers/steps.js";
import {
  showNegativePromptMenu,
  handleNegativePromptSelect,
  handleNegativePromptInput,
  isAwaitingNegativePrompt,
} from "./bot/handlers/negative.js";
import fs from "fs";

function parseGenerationParams(
  args: string,
): Partial<GenerateRequest> & { prompt: string } {
  const params: Partial<GenerateRequest> & { prompt: string } = {
    prompt: args,
  };

  const seedMatch = args.match(/--seed\s+(\d+)/);
  if (seedMatch) {
    params.seed = parseInt(seedMatch[1], 10);
    args = args.replace(seedMatch[0], "");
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
  seed?: number,
  guidanceScale?: number,
  sampler?: string,
  model?: string,
): Promise<void> {
  await ctx.reply("🎨 正在生成图片，请稍候...");

  const cfg = loadConfig();

  const fullPrompt = cfg.defaultPositivePrompt
    ? `${cfg.defaultPositivePrompt}, ${prompt}`
    : prompt;

  const ratio = keyboardManager.getAspectRatio();
  const stepsOption = keyboardManager.getSteps();
  const finalSteps = stepsOption.isCustom
    ? stepsOption.value
    : stepsOption.value;

  const customNegPrompt = keyboardManager.getCustomNegativePrompt();
  const finalNegativePrompt = customNegPrompt || DEFAULT_NEGATIVE_PROMPT;

  keyboardManager.setCustomNegativePrompt(undefined);

  const result = await drawThingsApi.generateImage({
    prompt: fullPrompt,
    negativePrompt: finalNegativePrompt,
    seed,
    width: ratio.width,
    height: ratio.height,
    steps: finalSteps,
    guidanceScale: guidanceScale ?? cfg.defaultGuidanceScale,
    sampler: sampler || cfg.defaultSampler,
    model,
  });

  if (!result.success || !result.filepath) {
    await ctx.reply(`❌ 生成失败: ${result.error}`, {
      reply_markup: keyboardManager.getKeyboard(),
    });
    return;
  }

  try {
    await ctx.replyWithPhoto(
      new InputFile(fs.createReadStream(result.filepath)),
    );

    await ctx.reply(
      `✅ 已生成: ${result.filename}\n📐 ${ratio.label} | 🔢 ${finalSteps} 步`,
      {
        reply_markup: keyboardManager.getKeyboard(),
      },
    );
  } catch (error) {
    await ctx.reply(
      `❌ 发送图片失败: ${error instanceof Error ? error.message : "未知错误"}`,
    );
  }
}

let commandsInitialized = false;

async function ensureCommandsInitialized(
  ctx: Context,
  next: NextFunction,
): Promise<void> {
  const cfg = loadConfig();
  if (
    commandsInitialized ||
    !ctx.from ||
    ctx.from.id.toString() !== cfg.allowedUserId
  ) {
    await next();
    return;
  }

  if (!ctx.chat) {
    await next();
    return;
  }

  try {
    await ctx.api.setMyCommands(BOT_COMMANDS, {
      scope: { type: "chat", chat_id: ctx.chat.id },
    });
    commandsInitialized = true;
    console.log("[Bot] Commands registered for user:", ctx.chat.id);
  } catch (err) {
    console.error("[Bot] Failed to set commands:", err);
  }

  await next();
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

  bot.use(ensureCommandsInitialized);

  bot.command("start", async (ctx) => {
    keyboardManager.getState();
    await ctx.reply(
      "👋 欢迎使用 DrawThings 图片生成机器人！\n\n" +
        "发送图片描述即可生成图片。\n" +
        "使用下方按钮设置图片比例、步数和负向提示词。\n\n" +
        "📐 比例 - 1:1, 16:9, 9:16\n" +
        "🔢 步数 - 8, 自定义\n" +
        "❌ 负向提示词 - low quality（默认）",
      {
        reply_markup: keyboardManager.getKeyboard(),
      },
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "📖 DrawThings 帮助\n\n" +
        "命令：\n" +
        "/start - 欢迎信息\n" +
        "/health - 检查 API 状态\n" +
        "/help - 显示帮助\n\n" +
        "参数：\n" +
        "--seed <数字> - 随机种子\n" +
        "--guidance <数字> - 引导强度\n" +
        "--sampler <名称> - 采样器\n" +
        "--model <名称> - 模型\n\n" +
        "使用下方按钮设置比例、步数和负向提示词。",
      {
        reply_markup: keyboardManager.getKeyboard(),
      },
    );
  });

  bot.command("health", async (ctx) => {
    const isHealthy = await drawThingsApi.checkHealth();
    if (isHealthy) {
      await ctx.reply("✅ DrawThings API 连接正常", {
        reply_markup: keyboardManager.getKeyboard(),
      });
    } else {
      await ctx.reply("❌ DrawThings API 无法连接", {
        reply_markup: keyboardManager.getKeyboard(),
      });
    }
  });

  bot.hears(/^📐\s.+$/, async (ctx) => {
    await showRatioSelectionMenu(ctx);
  });

  bot.hears(/^🔢\s.+$/, async (ctx) => {
    await showStepsSelectionMenu(ctx);
  });

  bot.hears(/^❌/, async (ctx) => {
    await showNegativePromptMenu(ctx);
  });

  bot.callbackQuery(/^ratio:/, async (ctx) => {
    await handleRatioSelect(ctx);
  });

  bot.callbackQuery(/^steps:/, async (ctx) => {
    await handleStepsSelect(ctx);
  });

  bot.callbackQuery(/^neg:/, async (ctx) => {
    await handleNegativePromptSelect(ctx);
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text;
    if (text.startsWith("/")) return;

    if (await handleRatioSelect(ctx)) return;
    if (await handleStepsSelect(ctx)) return;
    if (await handleNegativePromptSelect(ctx)) return;

    if (isAwaitingNegativePrompt()) {
      await handleNegativePromptInput(ctx, text);
      return;
    }

    if (text.match(/^\d+$/)) {
      const customValue = parseInt(text, 10);
      await handleCustomStepsInput(ctx, customValue);
      return;
    }

    const params = parseGenerationParams(text);
    await handleImageGeneration(
      ctx,
      params.prompt,
      params.seed,
      params.guidanceScale,
      params.sampler,
      params.model,
    );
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
      ctx.reply("处理请求时发生错误。");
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

import { Context, InlineKeyboard } from "grammy";
import {
  keyboardManager,
  DEFAULT_NEGATIVE_PROMPT,
} from "../../keyboard/manager.js";

let awaitingNegativePrompt = false;

export function isAwaitingNegativePrompt(): boolean {
  return awaitingNegativePrompt;
}

export function setAwaitingNegativePrompt(value: boolean): void {
  awaitingNegativePrompt = value;
}

export async function showNegativePromptMenu(ctx: Context): Promise<void> {
  const keyboard = buildNegativePromptMenu();

  await ctx.reply("负向提示词设置：", {
    reply_markup: keyboard,
  });
}

export function buildNegativePromptMenu(): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  keyboard.text("✏️ 设置负向提示词...", "neg:set").row();
  keyboard
    .text("🔄 恢复默认 (" + DEFAULT_NEGATIVE_PROMPT + ")", "neg:reset")
    .row();

  return keyboard;
}

export async function handleNegativePromptSelect(
  ctx: Context,
): Promise<boolean> {
  const callbackQuery = ctx.callbackQuery;

  if (!callbackQuery?.data || !callbackQuery.data.startsWith("neg:")) {
    return false;
  }

  const action = callbackQuery.data.replace("neg:", "");

  if (action === "set") {
    await ctx.reply("请输入负向提示词：");
    await ctx.deleteMessage().catch(() => {});
    setAwaitingNegativePrompt(true);
    return true;
  }

  if (action === "reset") {
    keyboardManager.setCustomNegativePrompt(undefined);
    const keyboard = keyboardManager.getKeyboard();

    await ctx.answerCallbackQuery({
      text: "已恢复默认负向提示词",
    });

    await ctx.reply("🔄 已恢复默认负向提示词: " + DEFAULT_NEGATIVE_PROMPT, {
      reply_markup: keyboard,
    });

    await ctx.deleteMessage().catch(() => {});
    return true;
  }

  return false;
}

export async function handleNegativePromptInput(
  ctx: Context,
  text: string,
): Promise<void> {
  if (!text || text.trim() === "") {
    await ctx.reply("⚠️ 负向提示词不能为空，请重新输入：");
    return;
  }

  const trimmed = text.trim();
  keyboardManager.setCustomNegativePrompt(trimmed);
  setAwaitingNegativePrompt(false);

  const keyboard = keyboardManager.getKeyboard();

  await ctx.reply("✏️ 负向提示词已设置（本次生效）: " + trimmed, {
    reply_markup: keyboard,
  });
}

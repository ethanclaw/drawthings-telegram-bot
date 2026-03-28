import { Context, InlineKeyboard } from "grammy";
import { keyboardManager } from "../../keyboard/manager.js";

export async function showStepsSelectionMenu(ctx: Context): Promise<void> {
  const currentSteps = keyboardManager.getSteps();
  const keyboard = buildStepsSelectionMenu(currentSteps);

  await ctx.reply("选择生成步数:", {
    reply_markup: keyboard,
  });
}

export function buildStepsSelectionMenu(
  currentSteps: UserSteps,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  const isSelected8 = !currentSteps.isCustom && currentSteps.value === 8;
  keyboard.text(isSelected8 ? `🔢 8 ✅` : `🔢 8`, "steps:8").row();

  if (currentSteps.isCustom) {
    keyboard.text(`🔢 ${currentSteps.value} (自定义) ✅`, "steps:custom").row();
  } else {
    keyboard.text("🔢 自定义...", "steps:custom").row();
  }

  return keyboard;
}

export interface UserSteps {
  value: number;
  isCustom: boolean;
}

export async function handleStepsSelect(ctx: Context): Promise<boolean> {
  const callbackQuery = ctx.callbackQuery;

  if (!callbackQuery?.data || !callbackQuery.data.startsWith("steps:")) {
    return false;
  }

  const stepsValue = callbackQuery.data.replace("steps:", "");

  if (stepsValue === "custom") {
    await ctx.answerCallbackQuery({
      text: "请输入自定义步数（8-100）",
      show_alert: true,
    });
    await ctx.reply("请输入自定义步数（8-100）：");
    await ctx.deleteMessage().catch(() => {});
    return true;
  }

  const value = parseInt(stepsValue, 10);
  if (isNaN(value)) {
    return false;
  }

  const newSteps: UserSteps = { value, isCustom: false };
  keyboardManager.updateSteps(newSteps);

  const keyboard = keyboardManager.getKeyboard();

  await ctx.answerCallbackQuery({
    text: `✅ Steps 已设为 ${value}`,
  });

  await ctx.reply(`🔢 Steps 已设为 ${value}`, {
    reply_markup: keyboard,
  });

  await ctx.deleteMessage().catch(() => {});

  return true;
}

export async function handleCustomStepsInput(
  ctx: Context,
  customValue: number,
): Promise<void> {
  if (customValue < 8 || customValue > 100) {
    await ctx.reply("⚠️ 步数必须在 8-100 之间，请重新输入：");
    return;
  }

  const newSteps: UserSteps = { value: customValue, isCustom: true };
  keyboardManager.updateSteps(newSteps);

  const keyboard = keyboardManager.getKeyboard();

  await ctx.reply(`🔢 Steps 已设为自定义值 ${customValue}`, {
    reply_markup: keyboard,
  });
}

import { Context, InlineKeyboard } from "grammy";
import {
  keyboardManager,
  ASPECT_RATIOS,
  AspectRatio,
} from "../../keyboard/manager.js";

export async function showRatioSelectionMenu(ctx: Context): Promise<void> {
  const currentRatio = keyboardManager.getAspectRatio();
  const keyboard = buildRatioSelectionMenu(currentRatio);

  await ctx.reply("选择图片比例:", {
    reply_markup: keyboard,
  });
}

export function buildRatioSelectionMenu(
  currentRatio: AspectRatio,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const ratio of ASPECT_RATIOS) {
    const isSelected = ratio.label === currentRatio.label;
    const label = isSelected
      ? `📐 ${ratio.label} (${ratio.width}×${ratio.height}) ✅`
      : `📐 ${ratio.label} (${ratio.width}×${ratio.height})`;

    keyboard.text(label, `ratio:${ratio.label}`).row();
  }

  return keyboard;
}

export async function handleRatioSelect(ctx: Context): Promise<boolean> {
  const callbackQuery = ctx.callbackQuery;

  if (!callbackQuery?.data || !callbackQuery.data.startsWith("ratio:")) {
    return false;
  }

  const ratioLabel = callbackQuery.data.replace("ratio:", "");
  const ratio = ASPECT_RATIOS.find((r) => r.label === ratioLabel);

  if (!ratio) {
    return false;
  }

  keyboardManager.updateAspectRatio(ratio);

  const keyboard = keyboardManager.getKeyboard();

  await ctx.answerCallbackQuery({
    text: `✅ 比例已设为 ${ratio.label}`,
  });

  await ctx.reply(
    `📐 比例已设为 ${ratio.label} (${ratio.width}×${ratio.height})`,
    {
      reply_markup: keyboard,
    },
  );

  await ctx.deleteMessage().catch(() => {});

  return true;
}

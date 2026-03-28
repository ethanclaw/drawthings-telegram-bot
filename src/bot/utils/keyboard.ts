import { InlineKeyboard } from "grammy";
import {
  AspectRatio,
  UserSteps,
  ASPECT_RATIOS,
} from "../../keyboard/manager.js";

export function createAspectRatioKeyboard(
  currentRatio: AspectRatio,
): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  for (const r of ASPECT_RATIOS) {
    const isSelected = r.label === currentRatio.label;
    const label = isSelected ? "📐 " + r.label + " ✅" : "📐 " + r.label;
    keyboard.text(label, "ratio:" + r.label);
  }
  keyboard.row();

  return keyboard;
}

export function createStepsKeyboard(currentSteps: UserSteps): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  const isSelected8 = !currentSteps.isCustom && currentSteps.value === 8;
  const label8 = isSelected8 ? "🔢 8 ✅" : "🔢 8";
  keyboard.text(label8, "steps:8");
  keyboard.row();

  if (currentSteps.isCustom) {
    const labelCustom = "🔢 " + currentSteps.value + " (自定义) ✅";
    keyboard.text(labelCustom, "steps:custom");
  } else {
    keyboard.text("🔢 自定义...", "steps:custom");
  }
  keyboard.row();

  return keyboard;
}

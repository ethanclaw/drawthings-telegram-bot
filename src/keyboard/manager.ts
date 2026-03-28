import { Keyboard } from "grammy";

export interface AspectRatio {
  label: string;
  width: number;
  height: number;
}

export interface UserSteps {
  value: number;
  isCustom: boolean;
}

export const ASPECT_RATIOS: AspectRatio[] = [
  { label: "1:1", width: 1024, height: 1024 },
  { label: "16:9", width: 1344, height: 768 },
  { label: "9:16", width: 768, height: 1344 },
];

export const DEFAULT_NEGATIVE_PROMPT = "low quality";

export interface KeyboardState {
  aspectRatio: AspectRatio;
  steps: UserSteps;
  customNegativePrompt?: string;
}

class KeyboardManager {
  private state: KeyboardState = {
    aspectRatio: ASPECT_RATIOS[0],
    steps: { value: 8, isCustom: false },
  };

  updateAspectRatio(ratio: AspectRatio): void {
    this.state.aspectRatio = ratio;
  }

  updateSteps(steps: UserSteps): void {
    this.state.steps = steps;
  }

  setCustomNegativePrompt(text: string | undefined): void {
    this.state.customNegativePrompt = text;
  }

  getCustomNegativePrompt(): string | undefined {
    return this.state.customNegativePrompt;
  }

  getNegativePromptDisplay(): string {
    const maxLen = 15;
    if (this.state.customNegativePrompt) {
      const text = this.state.customNegativePrompt;
      if (text.length > maxLen) {
        return "❌ " + text.substring(0, maxLen) + "...";
      }
      return "❌ " + text;
    }
    if (DEFAULT_NEGATIVE_PROMPT.length > maxLen) {
      return "❌ " + DEFAULT_NEGATIVE_PROMPT.substring(0, maxLen) + "...";
    }
    return "❌ " + DEFAULT_NEGATIVE_PROMPT;
  }

  getState(): KeyboardState {
    return this.state;
  }

  getAspectRatio(): AspectRatio {
    return this.state.aspectRatio;
  }

  getSteps(): UserSteps {
    return this.state.steps;
  }

  getKeyboard(): Keyboard {
    const keyboard = new Keyboard();
    const ratio = this.state.aspectRatio;
    const steps = this.state.steps;

    const ratioText = "📐 " + ratio.label;
    const stepsText = steps.isCustom
      ? "🔢 " + steps.value
      : "🔢 " + steps.value;

    keyboard.text(ratioText).text(stepsText).row();
    keyboard.text(this.getNegativePromptDisplay()).row();

    return keyboard.resized().persistent();
  }
}

export const keyboardManager = new KeyboardManager();

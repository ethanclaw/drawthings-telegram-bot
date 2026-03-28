# Telegram Bot 开发指南

本文档介绍如何使用 grammY 框架开发 Telegram Bot，涵盖命令注册、Reply Keyboard 管理和 Inline Keyboard 选择菜单的实现。

## 目录

1. 命令注册到 Telegram
2. Reply Keyboard（持久化键盘）
3. Inline Keyboard（内联选择菜单）
4. 状态管理（KeyboardManager）
5. 完整代码示例

---

## 1. 命令注册到 Telegram

### 概述

通过 `setMyCommands` API 将 Bot 命令注册到 Telegram，注册后：

- 输入框左边会显示命令菜单按钮
- 输入 `/` 时会显示所有命令

### 实现方式

```typescript
import { Bot, Context, NextFunction } from "grammy";

// 定义命令列表
const BOT_COMMANDS = [
  { command: "start", description: "欢迎信息" },
  { command: "help", description: "帮助信息" },
  { command: "health", description: "检查状态" },
];

// 确保命令只注册一次
let commandsInitialized = false;

// 命令初始化中间件
async function ensureCommandsInitialized(ctx: Context, next: NextFunction) {
  // 仅对授权用户注册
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
    // 注册命令到当前用户的 chat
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

// 创建 Bot
const bot = new Bot(config.telegramBotToken);
bot.use(ensureCommandsInitialized);
```

### 关键点

- 使用 `ctx.api.setMyCommands()` 而非 `bot.api.setMyCommands()`
- 通过 `scope: { type: 'chat', chat_id: ctx.chat.id }` 只对授权用户显示命令
- 使用 `commandsInitialized` 标志确保只注册一次
- 命令在用户第一次交互时自动注册

---

## 2. Reply Keyboard（持久化键盘）

### 概述

Reply Keyboard 是显示在输入框下方的自定义键盘，具有以下特性：

- 使用 `.persistent()` 保持键盘显示
- 使用 `.resized()` 自动调整按钮大小
- 用户输入文字时键盘自动隐藏

### 创建 Reply Keyboard

```typescript
import { Keyboard } from "grammy";

function createMainKeyboard(): Keyboard {
  const keyboard = new Keyboard();

  // 第一行：比例按钮
  keyboard.text("📐 1:1").text("📐 16:9").text("📐 9:16").row();

  // 第二行：Steps 按钮
  keyboard.text("🔢 8").text("🔢 自定义").row();

  // 第三行：负向提示词
  keyboard.text("❌ low quality").row();

  // 返回带持久化和自动调整的键盘
  return keyboard.resized().persistent();
}
```

### 关键方法

| 方法            | 作用                     |
| --------------- | ------------------------ |
| `.text(label)`  | 添加文本按钮             |
| `.row()`        | 换行                     |
| `.resized()`    | 自动调整按钮大小         |
| `.persistent()` | 保持键盘显示，不自动隐藏 |

### 在消息中附带键盘

```typescript
// 每个回复都附带键盘，保持显示状态
await ctx.reply("消息内容", {
  reply_markup: keyboardManager.getKeyboard(),
});
```

---

## 3. Inline Keyboard（内联选择菜单）

### 概述

Inline Keyboard 是嵌入消息中的按钮，点击后会触发 `callback_query` 事件，不会隐藏输入框。常用于临时选择菜单。

### 创建 Inline Keyboard

```typescript
import { InlineKeyboard } from "grammy";

function createSelectionMenu(): InlineKeyboard {
  const keyboard = new InlineKeyboard();

  // 添加按钮，每个按钮有回调数据
  keyboard.text("📐 1:1 (1024×1024)", "ratio:1:1").row();
  keyboard.text("📐 16:9 (1344×768)", "ratio:16:9").row();
  keyboard.text("📐 9:16 (768×1344)", "ratio:9:16").row();

  return keyboard;
}
```

### 关键区别

| 特性     | Reply Keyboard       | Inline Keyboard         |
| -------- | -------------------- | ----------------------- |
| 位置     | 输入框下方           | 嵌入消息中              |
| 触发方式 | 点击按钮发送文本消息 | 点击触发 callback_query |
| 用途     | 持久状态显示         | 临时选择菜单            |

### 显示菜单并处理选择

```typescript
// 显示菜单
async function showSelectionMenu(ctx: Context) {
  const keyboard = createSelectionMenu();
  await ctx.reply("选择比例：", {
    reply_markup: keyboard,
  });
}

// 处理按钮点击（通过 hears 匹配按钮文本）
bot.hears(/^📐\s/, async (ctx) => {
  await showSelectionMenu(ctx);
});

// 处理 callback_query
bot.callbackQuery(/^ratio:/, async (ctx) => {
  const ratioLabel = ctx.callbackQuery.data.replace("ratio:", "");
  // 更新状态...

  // 确认选择
  await ctx.answerCallbackQuery({ text: `已选择 ${ratioLabel}` });

  // 删除菜单消息
  await ctx.deleteMessage().catch(() => {});

  // 发送新键盘
  await ctx.reply(`✅ 已选择 ${ratioLabel}`, {
    reply_markup: keyboardManager.getKeyboard(),
  });
});
```

---

## 4. 状态管理（KeyboardManager）

### 概述

使用单例模式管理键盘状态，便于在多处访问和更新。

### 实现 KeyboardManager

```typescript
import { Keyboard } from "grammy";

interface AspectRatio {
  label: string;
  width: number;
  height: number;
}

interface UserSteps {
  value: number;
  isCustom: boolean;
}

interface KeyboardState {
  aspectRatio: AspectRatio;
  steps: UserSteps;
  customNegativePrompt?: string;
}

class KeyboardManager {
  private state: KeyboardState = {
    aspectRatio: { label: "1:1", width: 1024, height: 1024 },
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

  getKeyboard(): Keyboard {
    const keyboard = new Keyboard();
    const ratio = this.state.aspectRatio;
    const steps = this.state.steps;

    // 第一行：比例
    const ratioRow = [
      ratio.label === "1:1" ? "✅ 📐 1:1" : "📐 1:1",
      ratio.label === "16:9" ? "✅ 📐 16:9" : "📐 16:9",
      ratio.label === "9:16" ? "✅ 📐 9:16" : "📐 9:16",
    ];
    keyboard.text(ratioRow[0]).text(ratioRow[1]).text(ratioRow[2]).row();

    // 第二行：Steps
    const stepsText = steps.isCustom
      ? `✅ 🔢 ${steps.value}`
      : steps.value === 8
        ? "✅ 🔢 8"
        : "🔢 8";
    keyboard.text(stepsText).row();

    return keyboard.resized().persistent();
  }
}

export const keyboardManager = new KeyboardManager();
```

---

## 5. 完整代码示例

### 项目结构

```
src/
├── bot.ts                    # 主 Bot 文件
├── keyboard/
│   └── manager.ts           # KeyboardManager 单例
└── handlers/
    ├── ratio.ts             # 比例选择处理
    ├── steps.ts             # Steps 选择处理
    └── negative.ts           # 负向提示词处理
```

### 主 Bot 文件核心代码

```typescript
import { Bot, Context, GrammyError, HttpError, InputFile } from "grammy";
import { keyboardManager } from "./keyboard/manager.js";
import { handleRatioSelect, showRatioSelectionMenu } from "./handlers/ratio.js";
import { handleStepsSelect, showStepsSelectionMenu } from "./handlers/steps.js";
import {
  handleNegativePromptSelect,
  showNegativePromptMenu,
} from "./handlers/negative.js";

export function createBot(): Bot {
  const bot = new Bot(config.telegramBotToken);

  // 认证中间件
  bot.use(async (ctx, next) => {
    if (ctx.from?.id.toString() !== config.allowedUserId) {
      return;
    }
    await next();
  });

  // 命令初始化（注册命令到 Telegram）
  bot.use(ensureCommandsInitialized);

  // 命令处理器
  bot.command("start", async (ctx) => {
    await ctx.reply("欢迎使用！", {
      reply_markup: keyboardManager.getKeyboard(),
    });
  });

  // 按钮点击处理
  bot.hears(/^📐\s/, async (ctx) => {
    await showRatioSelectionMenu(ctx);
  });

  bot.hears(/^🔢\s/, async (ctx) => {
    await showStepsSelectionMenu(ctx);
  });

  bot.hears(/^❌/, async (ctx) => {
    await showNegativePromptMenu(ctx);
  });

  // Callback Query 处理
  bot.callbackQuery(/^ratio:/, handleRatioSelect);
  bot.callbackQuery(/^steps:/, handleStepsSelect);
  bot.callbackQuery(/^neg:/, handleNegativePromptSelect);

  // 普通消息处理
  bot.on("message:text", async (ctx) => {
    // 处理用户输入...
  });

  return bot;
}
```

---

## 6. 最佳实践

### 1. 使用中间件分层

```typescript
// 1. 认证
// 2. 命令初始化
// 3. 业务逻辑
bot.use(authMiddleware);
bot.use(ensureCommandsInitialized);
bot.use(businessLogicMiddleware);
```

### 2. 保持状态同步

每次状态更新后，重新发送带新键盘的回复：

```typescript
// 状态更新后
keyboardManager.updateAspectRatio(newRatio);

// 发送确认消息并附带新键盘
await ctx.reply(`已选择 ${newRatio.label}`, {
  reply_markup: keyboardManager.getKeyboard(),
});
```

### 3. 删除临时消息

选择完成后删除 Inline Keyboard 菜单消息：

```typescript
await ctx.deleteMessage().catch(() => {});
```

### 4. 避免弹窗干扰

负面提示词等需要用户输入的场景，不要用 `answerCallbackQuery` 的弹窗：

```typescript
// 不推荐：弹窗会打断输入
await ctx.answerCallbackQuery({ text: "请输入...", show_alert: true });
await ctx.reply("请输入：");

// 推荐：直接提示输入
await ctx.reply("请输入：");
await ctx.deleteMessage().catch(() => {});
setAwaitingInput(true);
```

---

## 7. 参考资源

- grammY 官方文档：https://grammy.dev/
- Telegram Bot API - setMyCommands：https://core.telegram.org/bots/api#setmycommands
- Telegram Bot API - reply_markup：https://core.telegram.org/bots/api#replymarkup

---

_最后更新：2026年3月_

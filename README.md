# DrawThings Telegram Bot

一个基于 grammY 框架开发的 Telegram 机器人，用于调用 DrawThings API 生成图片。

## 功能特性

- 通过 Telegram 发送图片描述即可生成图片
- 支持多种图片比例：1:1, 16:9, 9:16
- 可调节生成步数（Steps）
- 可自定义负向提示词（本次生效）
- 命令注册到 Telegram，输入框左侧显示命令菜单
- 全中文界面

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制 `.env.example` 为 `.env`，并填写配置：

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_ALLOWED_USER_ID=your_user_id
DRAWTHINGS_API_BASE=http://localhost:7860
OUTPUT_DIRECTORY=./images
DEFAULT_NEGATIVE_PROMPT=low quality
DEFAULT_WIDTH=1024
DEFAULT_HEIGHT=1024
DEFAULT_STEPS=20
DEFAULT_GUIDANCE_SCALE=7.0
DEFAULT_SAMPLER=DPM++ 2M Karras
```

### 3. 构建和运行

```bash
# 构建
npm run build

# 运行
npm start

# 开发模式（构建并运行）
npm run dev
```

### 4. 使用 PM2 运行（生产环境）

```bash
pm2 start dist/index.js --name drawthingbot
pm2 restart drawthingbot
pm2 logs drawthingbot
```

## 使用方法

### 命令

| 命令      | 说明                     |
| --------- | ------------------------ |
| `/start`  | 显示欢迎信息             |
| `/help`   | 显示帮助信息             |
| `/health` | 检查 DrawThings API 状态 |

### 按钮操作

机器人底部显示三个按钮：

| 按钮           | 说明                                |
| -------------- | ----------------------------------- |
| 📐 1:1         | 点击选择图片比例（1:1, 16:9, 9:16） |
| 🔢 8           | 点击选择生成步数（8 或自定义）      |
| ❌ low quality | 点击设置负向提示词                  |

### 生成图片

直接发送图片描述即可生成图片：

```
一只可爱的猫咪在草地上玩耍
```

支持以下参数：

| 参数                | 说明       |
| ------------------- | ---------- |
| `--seed <数字>`     | 随机种子   |
| `--guidance <数字>` | 引导强度   |
| `--sampler <名称>`  | 采样器名称 |
| `--model <名称>`    | 模型名称   |

## 项目结构

```
src/
├── bot.ts                    # 主 Bot 文件
├── config.ts                 # 配置文件
├── drawthings-api.ts         # DrawThings API 客户端
├── keyboard/
│   └── manager.ts            # 键盘状态管理
├── bot/
│   ├── commands/
│   │   └── definitions.ts    # 命令定义
│   ├── handlers/
│   │   ├── ratio.ts          # 比例选择处理
│   │   ├── steps.ts           # 步数选择处理
│   │   └── negative.ts        # 负向提示词处理
│   └── utils/
│       └── keyboard.ts        # 键盘创建辅助函数
```

## 技术栈

- [grammy](https://grammy.dev/) - Telegram Bot 框架
- TypeScript
- Node.js

## License

MIT

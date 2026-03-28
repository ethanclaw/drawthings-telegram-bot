export interface BotCommandDefinition {
  command: string;
  description: string;
}

export const BOT_COMMANDS: BotCommandDefinition[] = [
  { command: "start", description: "欢迎信息" },
  { command: "help", description: "帮助信息" },
  { command: "health", description: "检查 DrawThings API 状态" },
];

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface Config {
  telegramBotToken: string;
  allowedUserId: string;
  outputDirectory: string;
  drawThingsApiBase: string;
  defaultPositivePrompt: string;
  defaultNegativePrompt: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultSteps: number;
  defaultGuidanceScale: number;
  defaultSampler: string;
}

function getRequiredEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getOptionalEnvVar(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

export function loadConfig(): Config {
  return {
    telegramBotToken: getRequiredEnvVar("TELEGRAM_BOT_TOKEN"),
    allowedUserId: getRequiredEnvVar("TELEGRAM_ALLOWED_USER_ID"),
    outputDirectory: getOptionalEnvVar(
      "OUTPUT_DIRECTORY",
      path.join(__dirname, "..", "images"),
    ),
    drawThingsApiBase: getOptionalEnvVar(
      "DRAWTHINGS_API_BASE",
      "http://localhost:7860",
    ),
    defaultPositivePrompt: getOptionalEnvVar(
      "DEFAULT_POSITIVE_PROMPT",
      "masterpiece, best quality, highly detailed, intricate details",
    ),
    defaultNegativePrompt: getOptionalEnvVar(
      "DEFAULT_NEGATIVE_PROMPT",
      "lowres, bad anatomy, bad hands, text, watermark, error, worst quality",
    ),
    defaultWidth: parseInt(getOptionalEnvVar("DEFAULT_WIDTH", "1024"), 10),
    defaultHeight: parseInt(getOptionalEnvVar("DEFAULT_HEIGHT", "1024"), 10),
    defaultSteps: parseInt(getOptionalEnvVar("DEFAULT_STEPS", "20"), 10),
    defaultGuidanceScale: parseFloat(
      getOptionalEnvVar("DEFAULT_GUIDANCE_SCALE", "7.0"),
    ),
    defaultSampler: getOptionalEnvVar("DEFAULT_SAMPLER", "DPM++ 2M Karras"),
  };
}

import { loadConfig } from "./config.js";
import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

export interface GenerateRequest {
  prompt: string;
  negativePrompt?: string;
  seed?: number;
  width?: number;
  height?: number;
  steps?: number;
  guidanceScale?: number;
  sampler?: string;
  model?: string;
  batchCount?: number;
}

export interface GenerateResult {
  success: boolean;
  filename?: string;
  filepath?: string;
  error?: string;
}

export interface JobStatus {
  jobId: string;
  status: "pending" | "processing" | "completed" | "failed";
  prompt: string;
  result?: {
    filename: string;
    filepath: string;
  };
  error?: string;
}

class DrawThingsApiClient {
  private timeoutMs = 1800000;

  async generateImage(req: GenerateRequest): Promise<GenerateResult> {
    const cfg = loadConfig();
    const jobId = uuidv4().slice(0, 8);
    const outputPath = path.join(cfg.outputDirectory, "txt2img");

    console.log(
      `[Generate] Starting with prompt: ${req.prompt.substring(0, 50)}...`,
    );

    if (!fs.existsSync(outputPath)) {
      fs.mkdirSync(outputPath, { recursive: true });
    }

    try {
      const payload = {
        prompt: req.prompt,
        negative_prompt: req.negativePrompt || "",
        seed: req.seed ?? -1,
        width: req.width ?? cfg.defaultWidth,
        height: req.height ?? cfg.defaultHeight,
        steps: req.steps ?? cfg.defaultSteps,
        guidance_scale: req.guidanceScale ?? cfg.defaultGuidanceScale,
        sampler: req.sampler ?? cfg.defaultSampler,
        batch_count: req.batchCount ?? 1,
        ...(req.model && { model: req.model }),
      };

      console.log(
        `[Generate] Payload: width=${payload.width}, height=${payload.height}, steps=${payload.steps}, guidance=${payload.guidance_scale}, sampler=${payload.sampler}`,
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      const response = await fetch(
        `${cfg.drawThingsApiBase}/sdapi/v1/txt2img`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        },
      );

      clearTimeout(timeoutId);

      console.log(`[Generate] Response status: ${response.status}`);

      if (!response.ok) {
        return {
          success: false,
          error: `API error: ${response.status} ${response.statusText}`,
        };
      }

      const result = await response.json();

      if (!result.images || result.images.length === 0) {
        return {
          success: false,
          error: "No image in response",
        };
      }

      const imageData = result.images[0];
      const filename = `drawthings_${jobId}.png`;
      const filepath = path.join(outputPath, filename);

      const imageBuffer = Buffer.from(imageData, "base64");
      fs.writeFileSync(filepath, imageBuffer);

      console.log(`[Generate] Success: ${filename}`);

      return {
        success: true,
        filename,
        filepath,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return {
          success: false,
          error: `Request timeout after ${this.timeoutMs}ms`,
        };
      }
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  async checkHealth(): Promise<boolean> {
    const cfg = loadConfig();
    try {
      const response = await fetch(`${cfg.drawThingsApiBase}/`, {
        method: "GET",
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

export const drawThingsApi = new DrawThingsApiClient();

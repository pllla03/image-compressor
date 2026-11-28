import { z } from "zod";

// The compression settings a batch, an image or a preset carries. Shared by
// the page (to check what a person types) and the server (to refuse it).

export const FORMATS = ["original", "jpeg", "webp", "avif", "png"] as const;
export type Format = (typeof FORMATS)[number];
export type OutputFormat = Exclude<Format, "original">;

export const FORMAT_LABELS: Record<Format, string> = {
  original: "Keep original",
  jpeg: "JPEG",
  webp: "WebP",
  avif: "AVIF",
  png: "PNG",
};

const dimension = z
  .number()
  .int("Sizes are whole pixels")
  .min(1, "Sizes start at 1 pixel")
  .max(16384, "Sizes go up to 16384 pixels")
  .nullable();

export const settingsSchema = z
  .object({
    format: z.enum(FORMATS),
    quality: z
      .number()
      .int("Quality is a whole number")
      .min(0, "Quality goes from 0 to 100")
      .max(100, "Quality goes from 0 to 100"),
    maxWidth: dimension,
    maxHeight: dimension,
    optimizePng: z.boolean(),
  })
  .strict();

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  format: "webp",
  quality: 75,
  maxWidth: null,
  maxHeight: null,
  optimizePng: false,
};

export const presetName = z
  .string()
  .trim()
  .min(1, "Give the preset a name")
  .max(80, "Names go up to 80 characters");

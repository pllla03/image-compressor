/// <reference lib="webworker" />
// Decodes, resizes and re-encodes one image at a time, off the page's thread.
// Everything happens on the person's device.
import type { OutputFormat, Settings } from "@/shared/settings";
import { targetSize } from "./files";

export interface EncodeRequest {
  jobId: number;
  file: Blob;
  format: OutputFormat;
  settings: Settings;
}

export type EncodeResponse =
  | { jobId: number; ok: true; blob: Blob; width: number; height: number }
  | { jobId: number; ok: false; error: string };

const MIME: Record<OutputFormat, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

async function encode(
  image: ImageData,
  format: OutputFormat,
  settings: Settings,
): Promise<ArrayBuffer> {
  const { quality } = settings;
  switch (format) {
    case "jpeg":
      return (await import("@jsquash/jpeg/encode")).default(image, { quality });
    case "webp":
      return (await import("@jsquash/webp/encode")).default(image, { quality });
    case "avif":
      return (await import("@jsquash/avif/encode")).default(image, {
        quality,
        speed: 8,
      });
    case "png":
      return settings.optimizePng
        ? (await import("@jsquash/oxipng/optimise")).default(image, {
            level: 2,
          })
        : (await import("@jsquash/png/encode")).default(image);
  }
}

async function run({ file, format, settings }: EncodeRequest) {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This file couldn't be read as an image.");
  }
  const { width, height } = targetSize(bitmap.width, bitmap.height, settings);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't process images.");
  if (format === "jpeg") {
    // JPEG has no transparency: put see-through pixels on white.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const pixels = context.getImageData(0, 0, width, height);
  const bytes = await encode(pixels, format, settings);
  return { blob: new Blob([bytes], { type: MIME[format] }), width, height };
}

self.onmessage = async (event: MessageEvent<EncodeRequest>) => {
  const { jobId } = event.data;
  try {
    const result = await run(event.data);
    self.postMessage({ jobId, ok: true, ...result } satisfies EncodeResponse);
  } catch (error) {
    self.postMessage({
      jobId,
      ok: false,
      error:
        error instanceof Error && error.message
          ? error.message
          : "The encoder stopped on this image.",
    } satisfies EncodeResponse);
  }
};

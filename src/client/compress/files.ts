import type { Format, OutputFormat, Settings } from "@/shared/settings";

/** The input types the workspace takes; GIFs use their first frame. */
export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
] as const;

const SOURCE_FORMATS: Record<string, OutputFormat> = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  // GIF has no encoder here; its first frame keeps a lossless format.
  "image/gif": "png",
};

const EXTENSIONS: Record<OutputFormat, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  avif: "avif",
};

const BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};

/** The file's image type, from its MIME type or, failing that, its extension. */
export function imageType(file: File): string | null {
  if ((ACCEPTED_TYPES as readonly string[]).includes(file.type))
    return file.type;
  if (file.type && file.type !== "application/octet-stream") return null;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXTENSION[extension] ?? null;
}

export function outputFormat(format: Format, sourceType: string): OutputFormat {
  return format === "original" ? (SOURCE_FORMATS[sourceType] ?? "png") : format;
}

export function sourceLabel(sourceType: string): string {
  return sourceType.replace("image/", "").toUpperCase();
}

export function baseName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
}

export function outputName(name: string, format: OutputFormat): string {
  return `${baseName(name)}.${EXTENSIONS[format]}`;
}

/** Numbers repeated names: photo.webp, photo-2.webp, photo-3.webp. */
export function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((name) => {
    let candidate = name;
    for (let n = 2; seen.has(candidate.toLowerCase()); n++) {
      const dot = name.lastIndexOf(".");
      candidate =
        dot > 0
          ? `${name.slice(0, dot)}-${n}${name.slice(dot)}`
          : `${name}-${n}`;
    }
    seen.add(candidate.toLowerCase());
    return candidate;
  });
}

/** The pixel size an image takes under the max width and height, aspect kept. */
export function targetSize(
  width: number,
  height: number,
  { maxWidth, maxHeight }: Pick<Settings, "maxWidth" | "maxHeight">,
): { width: number; height: number } {
  const scale = Math.min(
    1,
    maxWidth ? maxWidth / width : 1,
    maxHeight ? maxHeight / height : 1,
  );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/** Percent saved, negative when the result grew. */
export function savedPercent(before: number, after: number): number {
  return before === 0 ? 0 : Math.round((1 - after / before) * 100);
}

export function settingsKey(settings: Settings): string {
  return JSON.stringify([
    settings.format,
    settings.quality,
    settings.maxWidth,
    settings.maxHeight,
    settings.optimizePng,
  ]);
}

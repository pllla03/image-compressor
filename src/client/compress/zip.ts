import { zipSync } from "fflate";

/** One ZIP of the given files, built in the browser. Images are stored as they are. */
export async function zipFiles(
  files: { name: string; blob: Blob }[],
): Promise<Blob> {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const file of files) {
    entries[file.name] = [
      new Uint8Array(await file.blob.arrayBuffer()),
      { level: 0 },
    ];
  }
  return new Blob([zipSync(entries)], { type: "application/zip" });
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

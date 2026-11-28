import { createClientOnlyFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import type { OutputFormat, Settings } from "@/shared/settings";
import type { EncodeRequest, EncodeResponse } from "./encode.worker";
import { imageType, outputFormat, settingsKey } from "./files";

export type ItemStatus = "queued" | "working" | "done" | "failed";

export interface ItemResult {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  /** The format of what downloads: the new one, or the original's when kept. */
  format: OutputFormat | null;
  /** The encoded file was larger, so the original is the output. */
  keptOriginal: boolean;
  /** The size the encoder produced, before any fallback to the original. */
  encodedSize: number;
}

export interface QueueItem {
  id: string;
  file: File;
  name: string;
  sourceType: string;
  thumbUrl: string;
  width: number;
  height: number;
  /** Settings for this image alone; null follows the batch. */
  override: Settings | null;
  status: ItemStatus;
  /** The settings the current or latest job encodes with. */
  key: string;
  result: ItemResult | null;
  error: string | null;
}

interface Job {
  jobId: number;
  itemId: string;
  key: string;
  format: OutputFormat;
}

const MAX_WORKERS = 3;

// Client-only, so the server build never bundles the encoders.
const startEncoder = createClientOnlyFn(
  () =>
    new Worker(new URL("./encode.worker.ts", import.meta.url), {
      type: "module",
    }),
);

export function effectiveSettings(item: QueueItem, batch: Settings): Settings {
  return item.override ?? batch;
}

/**
 * The batch: images in browser memory, a small pool of Web Workers, and the
 * settings each image is encoded with. A changed setting re-queues the
 * images it applies to; a result for settings no longer current is dropped.
 */
export function useBatch(batch: Settings) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const workers = useRef<{ worker: Worker; job: Job | null }[]>([]);
  const nextJob = useRef(1);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const batchRef = useRef(batch);
  batchRef.current = batch;

  const finish = useCallback((response: EncodeResponse, job: Job) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== job.itemId || item.key !== job.key) return item;
        if (!response.ok) {
          return { ...item, status: "failed", error: response.error };
        }
        if (item.result) URL.revokeObjectURL(item.result.url);
        const kept = response.blob.size > item.file.size;
        const blob = kept ? item.file : response.blob;
        return {
          ...item,
          status: "done",
          error: null,
          result: {
            blob,
            url: URL.createObjectURL(blob),
            width: kept ? item.width : response.width,
            height: kept ? item.height : response.height,
            format: kept ? null : job.format,
            keptOriginal: kept,
            encodedSize: response.blob.size,
          },
        };
      }),
    );
  }, []);

  // Start the pool once; end it with the page.
  useEffect(() => {
    const count = Math.max(
      1,
      Math.min(MAX_WORKERS, (navigator.hardwareConcurrency || 2) - 1),
    );
    const pool = Array.from({ length: count }, () => {
      const slot = {
        worker: startEncoder(),
        job: null as Job | null,
      };
      slot.worker.onmessage = (event: MessageEvent<EncodeResponse>) => {
        const job = slot.job;
        slot.job = null;
        if (job && job.jobId === event.data.jobId) finish(event.data, job);
        else setItems((current) => [...current]);
      };
      slot.worker.onerror = () => {
        const job = slot.job;
        slot.job = null;
        if (job) {
          finish(
            {
              jobId: job.jobId,
              ok: false as const,
              error: "The encoder stopped on this image.",
            },
            job,
          );
        }
      };
      return slot;
    });
    workers.current = pool;
    return () => {
      for (const slot of pool) slot.worker.terminate();
      workers.current = [];
    };
  }, [finish]);

  // Re-queue images whose settings changed.
  useEffect(() => {
    setItems((current) => {
      let changed = false;
      const next = current.map((item) => {
        const key = settingsKey(effectiveSettings(item, batch));
        if (key === item.key) return item;
        changed = true;
        return { ...item, key, status: "queued" as const, error: null };
      });
      return changed ? next : current;
    });
  }, [batch]);

  // Hand queued images to idle workers.
  useEffect(() => {
    const idle = workers.current.filter((slot) => !slot.job);
    if (idle.length === 0) return;
    const running = new Set(
      workers.current.flatMap((slot) =>
        slot.job ? [`${slot.job.itemId}:${slot.job.key}`] : [],
      ),
    );
    const waiting = items.filter(
      (item) =>
        item.status === "queued" && !running.has(`${item.id}:${item.key}`),
    );
    if (waiting.length === 0) return;
    const started = new Set<string>();
    for (const item of waiting) {
      const slot = idle.shift();
      if (!slot) break;
      const settings = effectiveSettings(item, batchRef.current);
      const job = {
        jobId: nextJob.current++,
        itemId: item.id,
        key: item.key,
        format: outputFormat(settings.format, item.sourceType),
      };
      slot.job = job;
      started.add(item.id);
      slot.worker.postMessage({
        jobId: job.jobId,
        file: item.file,
        format: job.format,
        settings,
      } satisfies EncodeRequest);
    }
    setItems((current) =>
      current.map((item) =>
        started.has(item.id) && item.status === "queued"
          ? { ...item, status: "working" }
          : item,
      ),
    );
  }, [items]);

  /** Adds the images among `files`; returns the names of those refused. */
  const add = useCallback(async (files: File[]): Promise<string[]> => {
    const refused: string[] = [];
    const added: QueueItem[] = [];
    for (const file of files) {
      const sourceType = imageType(file);
      if (!sourceType) {
        refused.push(file.name || "Unnamed file");
        continue;
      }
      let size: { width: number; height: number };
      try {
        const bitmap = await createImageBitmap(file);
        size = { width: bitmap.width, height: bitmap.height };
        bitmap.close();
      } catch {
        refused.push(file.name || "Unnamed file");
        continue;
      }
      const name = file.name || `pasted-image.${sourceType.split("/")[1]}`;
      added.push({
        id: crypto.randomUUID(),
        file,
        name,
        sourceType,
        thumbUrl: URL.createObjectURL(file),
        ...size,
        override: null,
        status: "queued",
        key: settingsKey(batchRef.current),
        result: null,
        error: null,
      });
    }
    if (added.length) setItems((current) => [...current, ...added]);
    return refused;
  }, []);

  const remove = useCallback((id: string) => {
    setItems((current) => {
      const gone = current.find((item) => item.id === id);
      if (gone) release(gone);
      return current.filter((item) => item.id !== id);
    });
  }, []);

  const clear = useCallback(() => {
    setItems((current) => {
      current.forEach(release);
      return [];
    });
  }, []);

  const setOverride = useCallback((id: string, override: Settings | null) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const key = settingsKey(override ?? batchRef.current);
        return key === item.key
          ? { ...item, override }
          : { ...item, override, key, status: "queued", error: null };
      }),
    );
  }, []);

  return { items, add, remove, clear, setOverride };
}

function release(item: QueueItem) {
  URL.revokeObjectURL(item.thumbUrl);
  if (item.result) URL.revokeObjectURL(item.result.url);
}

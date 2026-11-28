import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { SettingsPanel } from "@/client/components/SettingsPanel";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Label } from "@/client/components/ui/label";
import { formatBytes, sourceLabel } from "@/client/compress/files";
import type { QueueItem } from "@/client/compress/useBatch";
import { FORMAT_LABELS, type Settings } from "@/shared/settings";

const ZOOMS = [1, 2, 4, 8];

/** The original and the result under one draggable divider, with zoom, pan and this image's own settings. */
export function CompareDialog({
  item,
  batch,
  onOverride,
  onClose,
}: {
  item: QueueItem;
  batch: Settings;
  onOverride: (settings: Settings | null) => void;
  onClose: () => void;
}) {
  const [divider, setDivider] = useState(50);
  const [zoom, setZoom] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const viewer = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    mode: "divider" | "pan";
    x: number;
    y: number;
    start: { x: number; y: number };
  } | null>(null);

  const scale = ZOOMS[zoom]!;
  const transform = `translate(${offset.x}px, ${offset.y}px) scale(${scale})`;
  const result = item.result;

  function zoomTo(index: number) {
    const next = Math.max(0, Math.min(ZOOMS.length - 1, index));
    setZoom(next);
    if (next === 0) setOffset({ x: 0, y: 0 });
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const onHandle = (event.target as HTMLElement).closest("[data-divider]");
    drag.current = {
      mode: onHandle ? "divider" : "pan",
      x: event.clientX,
      y: event.clientY,
      start: offset,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (onHandle) moveDivider(event.clientX);
  }

  function moveDivider(clientX: number) {
    const box = viewer.current?.getBoundingClientRect();
    if (!box) return;
    setDivider(
      Math.round(
        Math.max(0, Math.min(100, ((clientX - box.left) / box.width) * 100)),
      ),
    );
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current) return;
    if (current.mode === "divider") moveDivider(event.clientX);
    else if (scale > 1) {
      setOffset({
        x: current.start.x + event.clientX - current.x,
        y: current.start.y + event.clientY - current.y,
      });
    }
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    zoomTo(zoom + (event.deltaY < 0 ? 1 : -1));
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[95dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-8">
            <span className="min-w-0 truncate">{item.name}</span>
            <StatusBadge status={item.status} testId="compare-status" />
          </DialogTitle>
        </DialogHeader>

        <div
          ref={viewer}
          className="relative h-[45dvh] touch-none overflow-hidden rounded-lg border border-border bg-muted select-none"
          style={{ cursor: scale > 1 ? "grab" : "default" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onWheel={onWheel}
        >
          <img
            src={item.thumbUrl}
            alt="Original"
            draggable={false}
            className="absolute inset-0 size-full object-contain"
            style={{ transform }}
          />
          {result ? (
            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 0 0 ${divider}%)` }}
            >
              <img
                src={result.url}
                alt="Compressed"
                draggable={false}
                className="absolute inset-0 size-full object-contain"
                style={{ transform }}
              />
            </div>
          ) : null}
          <div
            data-divider
            className="absolute inset-y-0 w-6 -translate-x-1/2 cursor-ew-resize"
            style={{ left: `${divider}%` }}
          >
            <div className="mx-auto h-full w-0.5 bg-primary" />
          </div>
          <span className="absolute top-2 left-2 rounded-md bg-background/80 px-2 py-0.5 text-xs">
            Original
          </span>
          <span className="absolute top-2 right-2 rounded-md bg-background/80 px-2 py-0.5 text-xs">
            Compressed
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor="compare-divider" className="sr-only">
            Divider
          </Label>
          <input
            id="compare-divider"
            data-testid="compare-divider"
            type="range"
            min={0}
            max={100}
            value={divider}
            onChange={(event) => setDivider(Number(event.target.value))}
            className="min-w-40 flex-1 accent-primary"
          />
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom out"
              disabled={zoom === 0}
              onClick={() => zoomTo(zoom - 1)}
            >
              <Minus />
            </Button>
            <span
              data-testid="zoom-level"
              className="w-12 text-center text-sm tabular-nums"
            >
              {scale * 100}%
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Zoom in"
              disabled={zoom === ZOOMS.length - 1}
              onClick={() => zoomTo(zoom + 1)}
            >
              <Plus />
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-muted-foreground">Original</dt>
            <dd>
              <span data-testid="compare-original-size">
                {formatBytes(item.file.size)}
              </span>
              {" · "}
              <span data-testid="compare-original-dims">
                {item.width} × {item.height}
              </span>
              {" · "}
              {sourceLabel(item.sourceType)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Compressed</dt>
            <dd>
              {result ? (
                <>
                  <span data-testid="compare-result-size">
                    {formatBytes(result.blob.size)}
                  </span>
                  {" · "}
                  <span data-testid="compare-result-dims">
                    {result.width} × {result.height}
                  </span>
                  {" · "}
                  <span data-testid="compare-result-format">
                    {result.format
                      ? FORMAT_LABELS[result.format]
                      : sourceLabel(item.sourceType)}
                  </span>
                  {result.keptOriginal ? (
                    <span className="block text-muted-foreground">
                      Kept the original: the result was{" "}
                      {formatBytes(result.encodedSize)}
                    </span>
                  ) : null}
                </>
              ) : item.status === "failed" ? (
                <span className="text-destructive">{item.error}</span>
              ) : (
                "…"
              )}
            </dd>
          </div>
        </dl>

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">This image</h3>
            {item.override ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOverride(null)}
              >
                Use batch settings
              </Button>
            ) : null}
          </div>
          <SettingsPanel
            value={item.override ?? batch}
            onChange={(settings) => onOverride(settings)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

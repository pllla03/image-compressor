import { Download, ScanSearch, X } from "lucide-react";
import { StatusBadge } from "@/client/components/StatusBadge";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  formatBytes,
  savedPercent,
  sourceLabel,
} from "@/client/compress/files";
import type { QueueItem } from "@/client/compress/useBatch";
import { FORMAT_LABELS } from "@/shared/settings";

export function QueueRow({
  item,
  onCompare,
  onDownload,
  onRemove,
}: {
  item: QueueItem;
  onCompare: () => void;
  onDownload: () => void;
  onRemove: () => void;
}) {
  const result = item.result;
  return (
    <li
      data-testid="queue-row"
      data-name={item.name}
      data-status={item.status}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
    >
      <img
        data-testid="row-thumb"
        src={item.thumbUrl}
        alt=""
        className="size-12 shrink-0 rounded-md border border-border object-cover"
      />
      <div className="min-w-0 flex-1 basis-40 space-y-1">
        <p className="truncate font-medium" title={item.name}>
          {item.name}
        </p>
        <p className="text-xs text-muted-foreground">
          <span data-testid="row-dims">
            {item.width} × {item.height}
          </span>
          {" · "}
          {sourceLabel(item.sourceType)}
          {" · "}
          <span data-testid="row-original">{formatBytes(item.file.size)}</span>
        </p>
      </div>
      <div className="min-w-0 basis-44 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={item.status} />
          {item.override ? (
            <Badge data-testid="override-badge" variant="outline">
              Custom
            </Badge>
          ) : null}
        </div>
        {result ? (
          <p className="text-xs text-muted-foreground">
            <span data-testid="row-output" className="text-foreground">
              {formatBytes(result.blob.size)}
            </span>
            {" · "}
            <span data-testid="row-format">
              {result.format
                ? FORMAT_LABELS[result.format]
                : sourceLabel(item.sourceType)}
            </span>
            {" · "}
            <span data-testid="row-output-dims">
              {result.width} × {result.height}
            </span>
            {" · "}
            <span data-testid="row-saved">
              {savedPercent(item.file.size, result.blob.size)}% saved
            </span>
          </p>
        ) : null}
        {result?.keptOriginal && item.status === "done" ? (
          <p data-testid="row-note" className="text-xs text-muted-foreground">
            Larger than the original, so the original is kept
          </p>
        ) : null}
        {item.status === "failed" && item.error ? (
          <p data-testid="row-error" className="text-xs text-destructive">
            {item.error}
          </p>
        ) : null}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Compare ${item.name}`}
          title="Compare"
          disabled={!result}
          onClick={onCompare}
        >
          <ScanSearch />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Download ${item.name}`}
          title="Download"
          disabled={item.status !== "done"}
          onClick={onDownload}
        >
          <Download />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove ${item.name}`}
          title="Remove"
          className="text-muted-foreground hover:text-destructive"
          onClick={onRemove}
        >
          <X />
        </Button>
      </div>
    </li>
  );
}

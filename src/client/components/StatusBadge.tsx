import { Badge } from "@/client/components/ui/badge";
import { Spinner } from "@/client/components/ui/spinner";
import type { ItemStatus } from "@/client/compress/useBatch";

const LABELS: Record<ItemStatus, string> = {
  queued: "Queued",
  working: "Working",
  done: "Done",
  failed: "Failed",
};

export function StatusBadge({
  status,
  testId,
}: {
  status: ItemStatus;
  testId?: string;
}) {
  return (
    <Badge
      data-testid={testId}
      variant={
        status === "failed"
          ? "destructive"
          : status === "done"
            ? "soft"
            : "secondary"
      }
    >
      {status === "working" ? <Spinner /> : null}
      {LABELS[status]}
    </Badge>
  );
}

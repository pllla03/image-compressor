import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { ConfirmDialog } from "@/client/components/ConfirmDialog";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { PresetNameDialog } from "@/client/components/PresetNameDialog";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  deletePreset,
  getPresets,
  updatePreset,
} from "@/serverFunctions/presets";
import type { Preset } from "@/server/presets";
import { FORMAT_LABELS } from "@/shared/settings";

export const Route = createFileRoute("/presets")({
  loader: () => getPresets(),
  head: () => ({ meta: [{ title: "Presets · Image Compressor" }] }),
  component: Presets,
});

function describe(preset: Preset): string {
  const parts = [FORMAT_LABELS[preset.format]];
  if (preset.format !== "png") parts.push(`quality ${preset.quality}`);
  if (preset.maxWidth || preset.maxHeight) {
    parts.push(
      `fits ${preset.maxWidth ?? "any"} × ${preset.maxHeight ?? "any"} px`,
    );
  }
  if (
    preset.optimizePng &&
    (preset.format === "png" || preset.format === "original")
  ) {
    parts.push("PNG optimized");
  }
  return parts.join(" · ");
}

function Presets() {
  const presets = Route.useLoaderData();
  const router = useRouter();
  const [renaming, setRenaming] = useState<Preset | null>(null);
  const [deleting, setDeleting] = useState<Preset | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function run(id: string, work: () => Promise<unknown>, done?: string) {
    setPending(id);
    try {
      await work();
      await router.invalidate();
      if (done) toast.success(done);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "That didn't work.");
    } finally {
      setPending(null);
    }
  }

  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title="Presets" />
      {presets.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="No presets yet"
          description="Choose settings on the Compress page and save them as a preset."
          action={
            <Button render={<Link to="/" />} variant="outline">
              Go to Compress
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          {presets.map((preset) => (
            <li
              key={preset.id}
              data-testid="preset-row"
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="min-w-0 flex-1 basis-48 space-y-1">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{preset.name}</span>
                  {preset.isDefault ? (
                    <Badge data-testid="default-badge" variant="soft">
                      Default
                    </Badge>
                  ) : null}
                </p>
                <p className="text-xs text-muted-foreground">
                  {describe(preset)}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-1">
                {preset.isDefault ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    pending={pending === preset.id}
                    onClick={() =>
                      run(preset.id, () =>
                        updatePreset({
                          data: { id: preset.id, isDefault: false },
                        }),
                      )
                    }
                  >
                    Remove default
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    pending={pending === preset.id}
                    onClick={() =>
                      run(preset.id, () =>
                        updatePreset({
                          data: { id: preset.id, isDefault: true },
                        }),
                      )
                    }
                  >
                    Make default
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRenaming(preset)}
                >
                  Rename
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => setDeleting(preset)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {renaming ? (
        <PresetNameDialog
          title="Rename preset"
          initialName={renaming.name}
          onClose={() => setRenaming(null)}
          onSubmit={async (name) => {
            await updatePreset({ data: { id: renaming.id, name } });
            await router.invalidate();
            setRenaming(null);
          }}
        />
      ) : null}
      {deleting ? (
        <ConfirmDialog
          title={`Delete “${deleting.name}”?`}
          confirmLabel="Delete"
          destructive
          pending={pending === deleting.id}
          onClose={() => setDeleting(null)}
          onConfirm={() =>
            void run(deleting.id, async () => {
              await deletePreset({ data: { id: deleting.id } });
              setDeleting(null);
            })
          }
        />
      ) : null}
    </AppShell>
  );
}

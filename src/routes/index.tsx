import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Download, ImagePlus, Images, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { CompareDialog } from "@/client/components/CompareDialog";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { QueueRow } from "@/client/components/QueueRow";
import { SavePresetDialog } from "@/client/components/SavePresetDialog";
import { SettingsPanel } from "@/client/components/SettingsPanel";
import {
  Alert,
  AlertAction,
  AlertDescription,
} from "@/client/components/ui/alert";
import { Button } from "@/client/components/ui/button";
import { Card, CardContent } from "@/client/components/ui/card";
import { Label } from "@/client/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import {
  ACCEPTED_TYPES,
  formatBytes,
  outputName,
  savedPercent,
  settingsKey,
  uniqueNames,
} from "@/client/compress/files";
import { useBatch, type QueueItem } from "@/client/compress/useBatch";
import { saveFile, zipFiles } from "@/client/compress/zip";
import { getPresets } from "@/serverFunctions/presets";
import { DEFAULT_SETTINGS, type Settings } from "@/shared/settings";

const SAMPLES = ["harbor-dusk.jpg", "alpine-meadow.jpg", "city-grid.png"];

export const Route = createFileRoute("/")({
  // Encoding needs the browser: workers, canvases and WebAssembly.
  ssr: false,
  loader: () => getPresets(),
  // Always fresh: the default preset sets the starting settings.
  gcTime: 0,
  head: () => ({ meta: [{ title: "Image Compressor" }] }),
  component: Workspace,
});

function toSettings(preset: Settings): Settings {
  return {
    format: preset.format,
    quality: preset.quality,
    maxWidth: preset.maxWidth,
    maxHeight: preset.maxHeight,
    optimizePng: preset.optimizePng,
  };
}

function downloadName(item: QueueItem): string {
  const result = item.result!;
  return result.format ? outputName(item.name, result.format) : item.name;
}

function Workspace() {
  const presets = Route.useLoaderData();
  const router = useRouter();
  const [batch, setBatch] = useState<Settings>(() => {
    const preferred = presets.find((preset) => preset.isDefault);
    return preferred ? toSettings(preferred) : DEFAULT_SETTINGS;
  });
  const [valid, setValid] = useState(true);
  const { items, add, remove, clear, setOverride } = useBatch(batch);
  const [refused, setRefused] = useState<string[]>([]);
  const [comparing, setComparing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [zipping, setZipping] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  async function addFiles(files: File[]) {
    if (files.length === 0) return;
    setRefused(await add(files));
  }

  // A pasted image joins the batch, wherever the focus is.
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length === 0) return;
      event.preventDefault();
      void addFiles(files);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  });

  async function addSamples() {
    const files = await Promise.all(
      SAMPLES.map(async (name) => {
        const response = await fetch(`/samples/${name}`);
        const blob = await response.blob();
        return new File([blob], name, { type: blob.type });
      }),
    );
    await addFiles(files);
  }

  const done = items.filter((item) => item.status === "done" && item.result);
  const busy = items.some(
    (item) => item.status === "queued" || item.status === "working",
  );
  const before = done.reduce((sum, item) => sum + item.file.size, 0);
  const after = done.reduce((sum, item) => sum + item.result!.blob.size, 0);

  const selectedPreset = useMemo(
    () =>
      presets.find(
        (preset) => settingsKey(toSettings(preset)) === settingsKey(batch),
      )?.id ?? null,
    [presets, batch],
  );
  const comparingItem = items.find((item) => item.id === comparing);

  async function downloadAll() {
    setZipping(true);
    try {
      const names = uniqueNames(done.map(downloadName));
      const zip = await zipFiles(
        done.map((item, index) => ({
          name: names[index]!,
          blob: item.result!.blob,
        })),
      );
      saveFile(zip, "compressed-images.zip");
    } finally {
      setZipping(false);
    }
  }

  return (
    <AppShell nav={<AppNav />}>
      <PageHeader
        title="Image Compressor"
        description="Images are compressed on this device and never uploaded."
        actions={
          <>
            <Button variant="outline" onClick={() => void addSamples()}>
              <Images />
              Add samples
            </Button>
            <Button onClick={() => picker.current?.click()}>
              <ImagePlus />
              Add images
            </Button>
          </>
        }
      />
      <input
        ref={picker}
        data-testid="file-input"
        type="file"
        multiple
        accept={ACCEPTED_TYPES.join(",")}
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void addFiles(files);
        }}
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            {presets.length > 0 ? (
              <div className="min-w-48 flex-1 space-y-2">
                <Label htmlFor="preset">Preset</Label>
                <Select
                  items={presets.map((preset) => ({
                    value: preset.id,
                    label: preset.name,
                  }))}
                  value={selectedPreset}
                  onValueChange={(id) => {
                    const preset = presets.find((p) => p.id === id);
                    if (preset) {
                      setBatch(toSettings(preset));
                      setValid(true);
                    }
                  }}
                >
                  <SelectTrigger
                    id="preset"
                    aria-label="Preset"
                    className="w-full"
                  >
                    <SelectValue placeholder="Custom settings" />
                  </SelectTrigger>
                  <SelectContent>
                    {presets.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {preset.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <Button
              variant="outline"
              disabled={!valid}
              onClick={() => setSaving(true)}
            >
              Save as preset
            </Button>
          </div>
          <SettingsPanel
            value={batch}
            onChange={setBatch}
            onValidity={setValid}
          />
        </CardContent>
      </Card>

      {refused.length > 0 ? (
        <Alert variant="destructive" data-testid="rejected-alert">
          <AlertDescription>
            Not a JPEG, PNG, WebP, AVIF or GIF image, so not added:{" "}
            {refused.join(", ")}
          </AlertDescription>
          <AlertAction>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss"
              onClick={() => setRefused([])}
            >
              <X />
            </Button>
          </AlertAction>
        </Alert>
      ) : null}

      <section
        data-testid="drop-zone"
        className={`space-y-3 rounded-xl ${dragging ? "ring-2 ring-primary ring-offset-4 ring-offset-background" : ""}`}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setDragging(false);
          }
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void addFiles(Array.from(event.dataTransfer.files));
        }}
      >
        {items.length === 0 ? (
          <div data-testid="empty-queue">
            <EmptyState
              icon={ImagePlus}
              title="No images yet"
              description="Drop, paste or choose JPEG, PNG, WebP, AVIF or GIF images."
              action={
                <Button onClick={() => picker.current?.click()}>
                  Choose files
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Before</dt>
                  <dd data-testid="summary-before" className="font-medium">
                    {formatBytes(before)}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">After</dt>
                  <dd data-testid="summary-after" className="font-medium">
                    {formatBytes(after)}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted-foreground">Saved</dt>
                  <dd data-testid="summary-saved" className="font-medium">
                    {savedPercent(before, after)}%
                  </dd>
                </div>
              </dl>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={clear}>
                  <Trash2 />
                  Clear all
                </Button>
                <Button
                  disabled={busy || done.length === 0}
                  pending={zipping}
                  onClick={() => void downloadAll()}
                >
                  <Download />
                  Download all
                </Button>
              </div>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xs">
              {items.map((item) => (
                <QueueRow
                  key={item.id}
                  item={item}
                  onCompare={() => setComparing(item.id)}
                  onDownload={() =>
                    saveFile(item.result!.blob, downloadName(item))
                  }
                  onRemove={() => remove(item.id)}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      {comparingItem ? (
        <CompareDialog
          item={comparingItem}
          batch={batch}
          onOverride={(settings) => setOverride(comparingItem.id, settings)}
          onClose={() => setComparing(null)}
        />
      ) : null}
      {saving ? (
        <SavePresetDialog
          settings={batch}
          onClose={() => setSaving(false)}
          onSaved={async () => {
            setSaving(false);
            await router.invalidate();
          }}
        />
      ) : null}
    </AppShell>
  );
}

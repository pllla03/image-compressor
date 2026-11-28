import { useEffect, useId, useState } from "react";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import { Slider } from "@/client/components/ui/slider";
import { Switch } from "@/client/components/ui/switch";
import {
  FORMAT_LABELS,
  FORMATS,
  settingsSchema,
  type Format,
  type Settings,
} from "@/shared/settings";

const FORMAT_ITEMS = FORMATS.map((value) => ({
  value,
  label: FORMAT_LABELS[value],
}));

interface Draft {
  format: Format;
  quality: string;
  maxWidth: string;
  maxHeight: string;
  optimizePng: boolean;
}

function toDraft(settings: Settings): Draft {
  return {
    format: settings.format,
    quality: String(settings.quality),
    maxWidth: settings.maxWidth === null ? "" : String(settings.maxWidth),
    maxHeight: settings.maxHeight === null ? "" : String(settings.maxHeight),
    optimizePng: settings.optimizePng,
  };
}

function parse(draft: Draft) {
  const number = (text: string) => (text.trim() === "" ? NaN : Number(text));
  const size = (text: string) => (text.trim() === "" ? null : Number(text));
  return settingsSchema.safeParse({
    format: draft.format,
    quality: number(draft.quality),
    maxWidth: size(draft.maxWidth),
    maxHeight: size(draft.maxHeight),
    optimizePng: draft.optimizePng,
  });
}

/**
 * Format, quality, maximum size and PNG optimization. Reports only valid
 * settings; while a field is invalid it says why and `onValidity(false)`.
 */
export function SettingsPanel({
  value,
  onChange,
  onValidity,
}: {
  value: Settings;
  onChange: (settings: Settings) => void;
  onValidity?: (valid: boolean) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(() => toDraft(value));
  const parsed = parse(draft);
  const error = parsed.success ? null : parsed.error.issues[0]?.message;

  // Settings loaded from outside (a preset) replace what's typed.
  useEffect(() => {
    setDraft((current) => {
      const now = parse(current);
      return now.success && JSON.stringify(now.data) === JSON.stringify(value)
        ? current
        : toDraft(value);
    });
  }, [value]);

  function update(change: Partial<Draft>) {
    const next = { ...draft, ...change };
    setDraft(next);
    const result = parse(next);
    onValidity?.(result.success);
    if (result.success) onChange(result.data);
  }

  const lossless = draft.format === "png";
  const pngApplies = draft.format === "png" || draft.format === "original";
  const qualityNumber = Number(draft.quality);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor={`${id}-format`}>Output format</Label>
        <Select
          items={FORMAT_ITEMS}
          value={draft.format}
          onValueChange={(format) => {
            if (format) update({ format });
          }}
        >
          <SelectTrigger
            id={`${id}-format`}
            aria-label="Output format"
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FORMAT_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-quality`}>Quality</Label>
        <div className="flex items-center gap-3">
          <Slider
            aria-label="Quality slider"
            min={0}
            max={100}
            value={
              Number.isFinite(qualityNumber)
                ? Math.min(100, Math.max(0, qualityNumber))
                : 0
            }
            onValueChange={(next) =>
              update({
                quality: String(Array.isArray(next) ? next[0] : next),
              })
            }
            disabled={lossless}
            className="flex-1"
          />
          <Input
            id={`${id}-quality`}
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            value={draft.quality}
            onChange={(event) => update({ quality: event.target.value })}
            disabled={lossless}
            className="w-20"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-width`}>Max width (px)</Label>
        <Input
          id={`${id}-width`}
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Any"
          value={draft.maxWidth}
          onChange={(event) => update({ maxWidth: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-height`}>Max height (px)</Label>
        <Input
          id={`${id}-height`}
          type="number"
          inputMode="numeric"
          min={1}
          placeholder="Any"
          value={draft.maxHeight}
          onChange={(event) => update({ maxHeight: event.target.value })}
        />
      </div>
      {pngApplies ? (
        <div className="flex items-center gap-3 sm:col-span-2">
          <Switch
            id={`${id}-png`}
            checked={draft.optimizePng}
            onCheckedChange={(optimizePng) => update({ optimizePng })}
          />
          <Label htmlFor={`${id}-png`}>Optimize PNG losslessly</Label>
        </div>
      ) : null}
      {error ? (
        <p
          data-testid="settings-error"
          role="alert"
          className="text-sm text-destructive sm:col-span-2"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

import { PresetNameDialog } from "@/client/components/PresetNameDialog";
import { createPreset } from "@/serverFunctions/presets";
import type { Settings } from "@/shared/settings";

/** Saves the batch settings as a new preset of the member's. */
export function SavePresetDialog({
  settings,
  onClose,
  onSaved,
}: {
  settings: Settings;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  return (
    <PresetNameDialog
      title="Save as preset"
      onClose={onClose}
      onSubmit={async (name) => {
        await createPreset({ data: { name, ...settings } });
        await onSaved();
      }}
    />
  );
}

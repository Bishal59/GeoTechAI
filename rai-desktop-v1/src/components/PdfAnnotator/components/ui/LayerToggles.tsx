import { Switch } from "@/components/ui/switch";
import type { Layer } from "../../../../types/types";

export function LayerToggles({
  layers,
  counts,
  onToggle,
}: {
  layers: Layer[];
  counts: Record<string, number>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      {layers
        .slice()
        .sort((a, b) => a.z - b.z)
        .map((l) => (
          <div
            key={l.id}
            className="flex items-center gap-2 text-sm"
          >
            <Switch
              checked={l.visible}
              onCheckedChange={() => onToggle(l.id)}
              disabled={l.locked}
              className="scale-75 data-[state=checked]:bg-blue-600"
            />
            <span className={l.visible ? "opacity-100" : "opacity-50"}>
              {l.name} ({counts[l.id] ?? 0})
            </span>
          </div>
        ))}
    </div>
  );
}

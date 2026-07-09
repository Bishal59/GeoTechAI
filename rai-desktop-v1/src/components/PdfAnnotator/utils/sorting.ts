import { Annot, Layer } from "../../../types/types";
export const byVisibleAndZ = <T extends Annot>(
  items: T[],
  getLayer: (id?: string) => Layer
): T[] =>
  items
    .filter((a) => getLayer((a as any).layerId)?.visible !== false)
    .sort(
      (a, b) =>
        (getLayer((a as any).layerId)?.z ?? 0) -
        (getLayer((b as any).layerId)?.z ?? 0)
    );

import { useCallback, useState } from "react";

export function usePdfRenderer(pdfDocRef: React.MutableRefObject<any>) {
  const [viewport, setViewport] = useState<any>(null);

  const renderPage = useCallback(
    async (
      pn: number,
      zoom: number,
      pdfCanvas: HTMLCanvasElement,
      overlayCanvas?: HTMLCanvasElement,
      container?: HTMLDivElement
    ) => {
      if (!pdfDocRef.current) return null;
      const page = await pdfDocRef.current.getPage(pn);

      const dpr = 1; // keep as in your code, or window.devicePixelRatio
      const vp = page.getViewport({ scale: zoom * dpr });
      setViewport(vp);

      const ctx = pdfCanvas.getContext("2d")!;
      pdfCanvas.width = Math.ceil(vp.width);
      pdfCanvas.height = Math.ceil(vp.height);
      pdfCanvas.style.width = `${Math.ceil(vp.width / dpr)}px`;
      pdfCanvas.style.height = `${Math.ceil(vp.height / dpr)}px`;

      if (container) {
        container.style.width = pdfCanvas.style.width;
        container.style.height = pdfCanvas.style.height;
      }

      ctx.clearRect(0, 0, pdfCanvas.width, pdfCanvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;

      if (overlayCanvas) {
        overlayCanvas.width = Math.ceil(vp.width);
        overlayCanvas.height = Math.ceil(vp.height);
        overlayCanvas.style.width = pdfCanvas.style.width;
        overlayCanvas.style.height = pdfCanvas.style.height;
      }

      return vp;
    },
    []
  );

  return { viewport, renderPage };
}

import { useEffect, useRef, useState } from "react";
import pdfjsLib from "@/utils/pdfWorker";
import { readPdfFile } from "@/utils/pdfIO";

export function usePdfDocument(filePath: string, fileData?: Uint8Array, id?: string) {
  const pdfDocRef = useRef<any>(null);
  const [pageCount, setPageCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        let data = fileData;
        if (!data) {
           data = await readPdfFile(filePath, id);
        }
        
        if (cancelled) return;
        
        // Clone the data to ensure it's a plain, cloneable Uint8Array
        // This fixes "The object can not be cloned" error when passing data to the worker
        const dataCopy = new Uint8Array(data);
        
        const doc = await pdfjsLib.getDocument({ data: dataCopy }).promise;
        if (cancelled) return;
        pdfDocRef.current = doc;
        setPageCount(doc.numPages);
        setIsLoading(false);
      } catch (err: any) {
        if (!cancelled) {
          setError(`Failed to load PDF: ${err?.message ?? "Unknown error"}`);
          setIsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [filePath, fileData]);

  return { pdfDocRef, pageCount, isLoading, error, setIsLoading };
}

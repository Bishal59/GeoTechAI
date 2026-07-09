import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { get, set } from "idb-keyval"; // Import idb-keyval

const isTauri = (): boolean => {
  return (
    typeof window !== "undefined" &&
    (window as any).__TAURI_INTERNALS__ !== undefined
  );
};

const fileCache = new Map<string, File>();

export async function pickPdfPath(id?: string): Promise<string | null> {
  if (!isTauri()) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "application/pdf";
      input.style.display = "none";
      
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const url = URL.createObjectURL(file);
          fileCache.set(url, file);
          try {
            if (id) {
              await set(`pdf_id_${id}`, file);
            }
            await set(`pdf_${file.name}`, file);
          } catch (err) {
            console.error("Failed to persist PDF to IndexedDB", err);
          }

          resolve(url);
        } else {
          resolve(null);
        }
      };

      document.body.appendChild(input);
      input.click();
      
      // Cleanup
      setTimeout(() => {
        document.body.removeChild(input);
      }, 1000);
    });
  }

  const p = await open({
    multiple: false,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  return typeof p === "string" ? p : null;
}

export async function readPdfFile(filePath: string, id?: string): Promise<Uint8Array> {
  if (!isTauri()) {
    try {
      // 1. Check memory cache (fastest)
      if (fileCache.has(filePath)) {
        const file = fileCache.get(filePath)!;
        const buffer = await file.arrayBuffer();
        return new Uint8Array(buffer);
      }
      try {
        if (id) {
          const savedFile = await get<File>(`pdf_id_${id}`);
          if (savedFile) {
            console.log(`Restored PDF for ID ${id} from IndexedDB`);
            const buffer = await savedFile.arrayBuffer();
            return new Uint8Array(buffer);
          }
        }

        // Priority B: Try by filename from the path
        const filename = filePath.split(/[/\\]/).pop();
        if (filename) {
          const savedFile = await get<File>(`pdf_${filename}`);
          if (savedFile) {
             console.log(`Restored ${filename} from IndexedDB`);
             const buffer = await savedFile.arrayBuffer();
             return new Uint8Array(buffer);
          }
        }
      } catch (dbErr) {
        console.warn("Failed to retrieve from IndexedDB", dbErr);
      }
      const response = await fetch(filePath);
      if (!response.ok) {
        throw new Error(`Failed to fetch PDF: ${response.statusText}`);
      }
      const buffer = await response.arrayBuffer();
      return new Uint8Array(buffer);
    } catch (error: any) {
      console.error("Error fetching PDF in web mode:", error);
      if (filePath.startsWith("blob:")) {
        throw new Error(
          "PDF session expired. Please re-select the file.",
        );
      }

      if (
        error.name === "TypeError" &&
        (error.message === "NetworkError" ||
          error.message.includes("fetch") ||
          error.message.includes("Failed to fetch"))
      ) {
        throw new Error(
          "Cannot access local file path directly in browser. Please re-select the file.",
        );
      }
      throw error;
    }
  }
  const data = await readFile(filePath);
  return data;
}

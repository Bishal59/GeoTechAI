import { useEffect, useRef } from "react";
import TauriWebSocket from "@tauri-apps/plugin-websocket";

type WsPayload =
  | {
      event: "processing";
      fileId: string;
      progress?: number;
      content: string;
      page: number;
    }
  | { event: "completed"; fileId: string; content: string; page: number } // output is JSON string (like result.output)
  | { event: "error"; fileId: string; error: string };

export function useBackendWs(onCompleted: (pages: any) => void) {
  const wsRef = useRef<any>(null);

  const isTauri = (): boolean => {
    return (
      typeof window !== "undefined" &&
      (window as any).__TAURI_INTERNALS__ !== undefined
    );
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    let url: string;

    if (isTauri()) {
      url = `ws://localhost:4000/api/ws?token=${token}`;
    } else {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      url = `${protocol}//${window.location.host}/api/ws?token=${token}`;
    }

    let isMounted = true;

    const handleMessage = (data: string) => {
      const payload = JSON.parse(data) as WsPayload;

      if (payload.event === "completed") {
        const content = payload?.content as unknown as Array<any>;
        const pageData = content.map((p: any) => {
          const findings = JSON.parse(p.content);
          return {
            page_number: p.page,
            findings: findings.findings,
          };
        });
        onCompleted({ pages: pageData });
      }

      if (payload.event === "error") {
        console.error("WS job error:", payload.fileId, payload.error);
      }
    };

    (async () => {
      if (isTauri()) {
        const ws = await TauriWebSocket.connect(url);
        if (!isMounted) {
          // Cleanup if component unmounted during connect
          return;
        }
        wsRef.current = ws;
        ws.addListener((msg: any) => {
          if (msg.type === "Text") {
            handleMessage(msg.data);
          }
        });
      } else {
        const ws = new WebSocket(url);
        wsRef.current = ws;
        ws.onmessage = (event) => {
          if (typeof event.data === "string") {
            handleMessage(event.data);
          }
        };
        ws.onerror = (error) => {
          console.error("Browser WS error:", error);
        };
      }
    })();

    return () => {
      isMounted = false;
      // Note: Tauri and browser WS have different close mechanisms,
      // but usually we want to keep it simple unless it causes issues.
    };
  }, [onCompleted]);

  return wsRef;
}

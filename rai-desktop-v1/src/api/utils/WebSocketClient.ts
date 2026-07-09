import TauriWebSocket from "@tauri-apps/plugin-websocket";
import { isTauri } from "@/utils/env";

export default function WebSocketClient() {
  const token = localStorage.getItem("token");

  let url: string;
  if (isTauri()) {
    url = `ws://localhost:4000/api/ws?token=${token}`;
  } else {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    url = `${protocol}//${window.location.host}/api/ws?token=${token}`;
  }

  const initializeWebsocket = async () => {
    if (isTauri()) {
      const ws = await TauriWebSocket.connect(url);
      ws.addListener((msg) => {
        console.log(msg);
      });
    } else {
      const ws = new WebSocket(url);
      ws.onmessage = (event) => {
        console.log("Browser WS message:", event.data);
      };
      ws.onerror = (error) => {
        console.error("Browser WS error:", error);
      };
    }
  };

  initializeWebsocket();
}

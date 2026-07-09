package websocket

import (
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

type GinWebSocket struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func NewGinWebSocket(conn *websocket.Conn) *GinWebSocket {
	ws := &GinWebSocket{conn: conn}

	go func() {
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()

		for range ticker.C {
			ws.mu.Lock()
			err := ws.conn.WriteControl(
				websocket.PingMessage,
				nil,
				time.Now().Add(time.Second),
			)
			ws.mu.Unlock()

			if err != nil {
				ws.conn.Close()
				return
			}
		}
	}()

	return ws
}
func (ws *GinWebSocket) Send(v any) error {
	ws.mu.Lock()
	defer ws.mu.Unlock()
	return ws.conn.WriteJSON(v)
}

func (ws *GinWebSocket) Close() error {
	ws.mu.Lock()
	defer ws.mu.Unlock()
	return ws.conn.Close()
}

package ws

import (
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

type GinWS struct {
	conn *websocket.Conn
	mu   sync.Mutex
}

func NewGinWS(conn *websocket.Conn) *GinWS {
	ws := &GinWS{conn: conn}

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
				ws.Close()
				return
			}
		}
	}()

	return ws
}

func (ws *GinWS) Send(v any) error {
	ws.mu.Lock()
	defer ws.mu.Unlock()
	return ws.conn.WriteJSON(v)
}

func (ws *GinWS) Close() error {
	ws.mu.Lock()
	defer ws.mu.Unlock()
	return ws.conn.Close()
}

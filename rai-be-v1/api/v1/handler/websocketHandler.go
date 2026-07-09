package handler

import (
	"log"

	"github.com/Swetraj/golang-base/internal/ws"
	"github.com/gin-gonic/gin"
)

func (h *RoutesHandler) InitSessionWS(c *gin.Context) {

	sessionID := c.Query("token")
	if sessionID == "" {
		log.Println("no token")
		return
	}
	conn, err := ws.Upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		return
	}

	socket := ws.NewGinWS(conn)
	h.wsManager.Set(sessionID, socket)

	socket.Send(gin.H{"type": "connected"})

	defer func() {
		h.wsManager.Remove(sessionID)
		socket.Close()
	}()

	for {
		if _, _, err := conn.ReadMessage(); err != nil {
			return
		}
	}
}

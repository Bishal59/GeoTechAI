package ws

import "sync"

type Manager struct {
	conns sync.Map // map[sessionID]WS
}

func NewManager() *Manager {
	return &Manager{}
}

func (m *Manager) Set(sessionID string, ws WS) {
	m.conns.Store(sessionID, ws)
}

func (m *Manager) Get(sessionID string) (WS, bool) {
	v, ok := m.conns.Load(sessionID)
	if !ok {
		return nil, false
	}
	return v.(WS), true
}

func (m *Manager) Remove(sessionID string) {
	m.conns.Delete(sessionID)
}

// Temporary debug method - remove after fixing the issue
func (m *Manager) ListAll() []string {
	keys := make([]string, 0)
	m.conns.Range(func(key, value any) bool {
		keys = append(keys, key.(string))
		return true
	})
	return keys
}

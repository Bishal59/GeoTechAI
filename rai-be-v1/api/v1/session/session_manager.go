package session

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// Session holds session metadata
type Session struct {
	UserID    uint
	CreatedAt time.Time
}

// SessionStore manages one session per user
type SessionStore struct {
	mu       sync.Mutex
	sessions map[string]*Session // sessionID -> Session
	userMap  map[uint]string     // userID -> sessionID
}

// NewSessionStore initializes a new store
func NewSessionStore() *SessionStore {
	return &SessionStore{
		sessions: make(map[string]*Session),
		userMap:  make(map[uint]string),
	}
}

// GenerateSessionID creates a random 128-bit hex string
func GenerateSessionID() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

// CreateOrGet returns the existing sessionID for a user, or creates a new one
func (s *SessionStore) CreateOrGet(userID uint) string {
	s.mu.Lock()
	defer s.mu.Unlock()

	if sid, ok := s.userMap[userID]; ok {
		return sid
	}

	sessionID := GenerateSessionID()
	s.sessions[sessionID] = &Session{
		UserID:    userID,
		CreatedAt: time.Now(),
	}
	s.userMap[userID] = sessionID

	return sessionID
}

// GetUserID returns the userID for a sessionID
func (s *SessionStore) GetUserID(sessionID string) (uint, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	session, ok := s.sessions[sessionID]
	if !ok {
		return 0, false
	}
	return session.UserID, true
}

// GetSessionID returns the sessionID for a userID
func (s *SessionStore) GetSessionID(userID uint) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	sid, ok := s.userMap[userID]
	return sid, ok
}

// Delete removes a session
func (s *SessionStore) Delete(sessionID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	session, ok := s.sessions[sessionID]
	if !ok {
		return
	}

	delete(s.sessions, sessionID)
	delete(s.userMap, session.UserID)
}

// CleanupExpired removes old sessions
func (s *SessionStore) CleanupExpired(maxAge time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()

	now := time.Now()
	for id, sess := range s.sessions {
		if now.Sub(sess.CreatedAt) > maxAge {
			delete(s.sessions, id)
			delete(s.userMap, sess.UserID)
		}
	}
}

package ws

type WS interface {
	Send(v any) error
	Close() error
}

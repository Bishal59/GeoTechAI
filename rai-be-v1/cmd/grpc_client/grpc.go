// Package grpcclient
package grpcclient

import (
	"log"

	chatgptpb "github.com/Swetraj/golang-base/api/proto"
	"google.golang.org/grpc"

	"google.golang.org/grpc/credentials/insecure"
)

type Client struct {
	conn *grpc.ClientConn
	SVC  chatgptpb.ChatGPTServiceClient
}

func NewGRPCClient(addr string) (*Client, error) {
	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		return nil, err
	}

	log.Println("[gRPC] Connected to", addr)

	return &Client{
		conn,
		chatgptpb.NewChatGPTServiceClient(conn),
	}, nil
}

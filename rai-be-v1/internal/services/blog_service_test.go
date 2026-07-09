package services

import "testing"

func TestBuildBlogImageURL(t *testing.T) {
	got := buildBlogImageURL("hel_20260614_191855.webp")
	want := "http://localhost:1420/api/blog/media/hel_20260614_191855.webp"
	if got != want {
		t.Fatalf("buildBlogImageURL() = %q, want %q", got, want)
	}
}

# ── Build stage ────────────────────────────────────────────────────────────────
FROM golang:1.24-bookworm AS build

# gosseract needs libtesseract-dev + libleptonica-dev
# go-fitz links against libmupdf-dev (static on Debian bookworm)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libtesseract-dev \
    libleptonica-dev \
    libmupdf-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=1 go build -trimpath -o /out/server  ./cmd/server \
 && CGO_ENABLED=1 go build -trimpath -o /out/migrate ./db/migrate

# ── Runtime stage ──────────────────────────────────────────────────────────────
FROM debian:bookworm-slim

# MuPDF is statically linked on Debian bookworm — no runtime lib needed for it.
# Only Tesseract and Poppler runtime packages are required here.
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    tesseract-ocr \
    tesseract-ocr-eng \
    poppler-utils \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --create-home app

WORKDIR /app
COPY --from=build /out/ /usr/local/bin/
COPY data.json ./data.json
RUN mkdir -p uploads media blog/media \
 && chown -R app:app /app

USER app
ENV PORT=4000 GIN_MODE=release
EXPOSE 4000
CMD ["server"]

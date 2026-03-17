FROM golang:1.22-alpine AS builder
WORKDIR /app
COPY go.mod ./
COPY . .
RUN go mod tidy
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o kanban-api ./main.go

FROM alpine:3.21
RUN apk add --no-cache wget ca-certificates
RUN adduser -D -g '' appuser
WORKDIR /app
COPY --from=builder /app/kanban-api .
COPY --from=builder /app/migrations ./migrations
USER appuser
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:8080/health || exit 1
CMD ["./kanban-api"]

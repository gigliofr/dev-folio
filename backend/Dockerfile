# API Go di dev-folio (gokit). Build: docker build -f backend/Dockerfile backend
FROM golang:1.24-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/devfolio-api ./cmd/devfolio-api

FROM alpine:3.20
RUN apk --no-cache add ca-certificates tzdata && adduser -D -u 10001 app && mkdir -p /data/uploads && chown -R app /data
WORKDIR /app
COPY --from=build /out/devfolio-api ./devfolio-api
USER app
ENV PORT=8080 \
    ENVIRONMENT=production \
    UPLOAD_DIR=/data/uploads
EXPOSE 8080
VOLUME ["/data/uploads"]
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/health >/dev/null || exit 1
ENTRYPOINT ["./devfolio-api"]

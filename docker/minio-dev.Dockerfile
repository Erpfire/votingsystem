FROM golang:1.25-bookworm AS build
WORKDIR /src
ARG MINIO_RELEASE=RELEASE.2025-10-15T17-29-55Z
RUN curl --fail --silent --show-error --location --retry 3 \
      "https://codeload.github.com/minio/minio/tar.gz/refs/tags/${MINIO_RELEASE}" -o /tmp/minio.tar.gz \
    && tar --strip-components=1 -xzf /tmp/minio.tar.gz
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -X github.com/minio/minio/cmd.Version=2025-10-15T17:29:55Z -X github.com/minio/minio/cmd.ReleaseTag=${MINIO_RELEASE}" -o /out/minio .

FROM debian:bookworm-slim
RUN apt-get update && apt-get install --no-install-recommends -y ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/minio /usr/local/bin/minio
ENTRYPOINT ["minio"]

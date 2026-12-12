FROM ubuntu:24.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl xz-utils tar xvfb xauth dbus \
    libgtk-3-0t64 libnss3 libasound2t64 libgbm1 libxss1 libxtst6 \
    libatk-bridge2.0-0t64 libatk1.0-0t64 libdrm2 libxkbcommon0 libxdamage1 \
    libxrandr2 libcups2t64 libpango-1.0-0 libcairo2 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*
ARG NODE_VERSION=22.12.0
RUN arch="$(dpkg --print-architecture)"; \
    case "$arch" in amd64) n=x64;; arm64) n=arm64;; *) echo "arch $arch"; exit 1;; esac; \
    curl -fsSL "https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-${n}.tar.xz" \
      | tar -xJ -C /usr/local --strip-components=1 \
    && node --version && npm --version
WORKDIR /app
COPY run.sh /usr/local/bin/run-linux-tests
RUN sed -i 's/\r$//' /usr/local/bin/run-linux-tests && chmod +x /usr/local/bin/run-linux-tests
# Roda como root: o sandbox do Chromium não funciona sem user namespaces, então o run.sh usa --no-sandbox.
CMD ["run-linux-tests"]

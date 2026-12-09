FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Shanghai

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl wget git jq unzip xz-utils \
    xvfb x11-utils xdotool imagemagick \
    fonts-wqy-zenhei fonts-wqy-microhei fonts-noto-cjk \
    python3 python3-pip \
    nodejs npm \
    && rm -rf /var/lib/apt/lists/*

# Chrome
RUN wget -q https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
    && apt-get update && apt-get install -y ./google-chrome-stable_current_amd64.deb \
    && rm google-chrome-stable_current_amd64.deb \
    && rm -rf /var/lib/apt/lists/*

# Playwright
RUN npm install -g playwright-core@1.49.0 \
    && npx playwright-core install chromium --with-deps 2>/dev/null || true

# 常用 python 包
RUN pip3 install --break-system-packages --no-cache-dir requests beautifulsoup4 lxml

WORKDIR /work
CMD ["/bin/bash"]

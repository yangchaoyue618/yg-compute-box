FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Shanghai

# 基础工具
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl wget git jq unzip xz-utils gnupg lsb-release \
    xvfb x11-utils xdotool imagemagick \
    fonts-wqy-zenhei fonts-wqy-microhei fonts-noto-cjk \
    python3 python3-pip python3-venv \
    && rm -rf /var/lib/apt/lists/*

# Node.js 22
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# Chrome
RUN wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb \
    && apt-get update && apt-get install -y /tmp/chrome.deb \
    && rm /tmp/chrome.deb \
    && rm -rf /var/lib/apt/lists/*

# Playwright
RUN npm install -g playwright-core@1.49.0 && npx playwright-core install --with-deps chromium 2>/dev/null || true

# Python 常用包
RUN pip3 install --break-system-packages --no-cache-dir \
    requests beautifulsoup4 lxml httpx aiohttp

# 跳过 Chrome 首次运行
RUN mkdir -p /root/.config && \
    echo '{"browser":{"check_default_browser":false}}' > /root/.config/google-chrome-initialized 2>/dev/null || true

WORKDIR /work

# 启动脚本
RUN printf '#!/bin/bash\nexport DISPLAY=:99\nXvfb :99 -screen 0 1280x900x24 >/dev/null 2>&1 &\nsleep 2\nexec "$@"\n' > /usr/local/bin/box-start && chmod +x /usr/local/bin/box-start

CMD ["/bin/bash"]

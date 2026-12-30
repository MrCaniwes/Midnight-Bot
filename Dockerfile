FROM node:22-alpine

RUN apk add --no-cache ffmpeg python3 py3-pip ttf-dejavu && \
    pip install --break-system-packages -U "yt-dlp[default]"

WORKDIR /app

# Bağımlılık dosyalarını kopyala ve deterministik kurulum yap
COPY package*.json ./
RUN npm ci --omit=dev

# Tüm proje dosyalarını kopyala
COPY . .

EXPOSE 4000

# Botu başlat
CMD ["node", "index.js"]

FROM node:20-alpine

RUN apk add --no-cache ffmpeg python3 py3-pip && \
    pip install --break-system-packages -U yt-dlp

WORKDIR /app

# Bağımlılık dosyalarını kopyala ve paketleri yükle
COPY package*.json ./
RUN npm install

# Tüm proje dosyalarını kopyala
COPY . .

EXPOSE 4000

# Botu başlat
CMD ["node", "index.js"]

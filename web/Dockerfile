FROM node:20-alpine AS base

WORKDIR /app

# Bağımlılıkları lockfile üzerinden deterministik yükle
COPY package*.json ./
RUN npm ci

# Projeyi kopyala
COPY . .

# Build esnasında Prisma ve Next.js derlemesi için dummy env
ENV DATABASE_URL="postgresql://midnight:build_placeholder@localhost:5432/midnight_db?schema=public"
ENV NEXT_TELEMETRY_DISABLED=1

# Prisma istemcisini oluştur ve build al
RUN npx prisma generate
RUN npm run build

EXPOSE 3000

ENV PORT=3000
ENV NODE_ENV=production
ENV DATABASE_URL="postgresql://midnight:build_placeholder@db:5432/midnight_db?schema=public"
ENV BOT_API_URL="http://bot:4000"

CMD ["sh", "-c", "npx prisma db push --skip-generate || true; npm start"]

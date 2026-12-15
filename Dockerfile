# 開発用。ソースは docker-compose.yml でマウントする
FROM node:24-alpine

WORKDIR /app

# Prisma のエンジンが使う
RUN apk add --no-cache openssl

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma generate

EXPOSE 3000
CMD ["npm", "run", "dev"]

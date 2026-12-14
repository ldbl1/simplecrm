FROM node:20-alpine AS builder
RUN apk add --no-cache openssl
WORKDIR /app

# 1. Compilar Frontend
COPY frontend/package*.json ./frontend/
RUN npm --prefix frontend ci
COPY frontend ./frontend
RUN npm --prefix frontend run build

# 2. Compilar Backend
COPY backend/package*.json ./backend/
RUN npm --prefix backend ci
COPY backend ./backend
RUN cd backend && npx prisma generate && npm run build

# 3. Imagen final
FROM node:20-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/package*.json ./
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/backend/prisma ./prisma
COPY --from=builder /app/frontend/dist ./public

RUN mkdir -p /app/storage/branding /app/storage/invoices

EXPOSE 3005
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]

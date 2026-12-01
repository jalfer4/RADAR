FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/
RUN npm install

COPY backend ./backend
COPY frontend ./frontend
COPY docs/manual-usuario ./docs/manual-usuario

RUN npm --workspace=frontend run build && npm --workspace=backend run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3080

COPY --from=builder /app/backend/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund

COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/frontend/dist ./public
COPY --from=builder /app/docs/manual-usuario ./docs/manual-usuario

EXPOSE 3080
CMD ["node", "dist/Host/Api/server.js"]

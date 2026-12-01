# --- Stage 1: build the Vue client ------------------------------------------
FROM node:22-alpine AS client
WORKDIR /src/gotta-catch-em-all-FRONTEND
COPY gotta-catch-em-all-FRONTEND/package*.json ./
RUN npm ci
COPY gotta-catch-em-all-FRONTEND/ ./
# vite.config.js writes the build into ../gotta-catch-em-all-BACKEND/public
RUN npm run build

# --- Stage 2: Express server that serves the API and the built client --------
FROM node:22-alpine
ENV NODE_ENV=production PORT=8081 SAVE_FILE=/app/data/save.json
WORKDIR /app
COPY gotta-catch-em-all-BACKEND/package*.json ./
RUN npm ci --omit=dev
COPY gotta-catch-em-all-BACKEND/app.js ./
COPY gotta-catch-em-all-BACKEND/src ./src
COPY --from=client /src/gotta-catch-em-all-BACKEND/public ./public
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
EXPOSE 8081
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:8081/initial_info >/dev/null || exit 1
CMD ["node", "app.js"]

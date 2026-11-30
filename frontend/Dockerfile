# syntax=docker/dockerfile:1

# 1. Compila Angular para produccion (environment.prod.ts: el API en /api, mismo origen).
FROM node:24-alpine AS compilacion
ENV NG_CLI_ANALYTICS=false
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# 2. Nginx sirve la aplicacion y reenvia /api, /docs y /openapi.yaml al backend.
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=compilacion /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
    CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1

# The website. Build from the repository root; the addresses are built in, so make one image for each environment:
#   docker build -f server/Dockerfile --build-arg VITE_API_URL=https://api.trustfort.in \
#     --build-arg SITE_URL=https://trustfort.in -t trustfort-website .
FROM node:24-alpine AS build
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ARG VITE_TURNSTILE_SITE_KEY=""
ARG SITE_URL
ENV VITE_API_URL=$VITE_API_URL VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY SITE_URL=$SITE_URL
RUN test -n "$VITE_API_URL" && test -n "$SITE_URL" && npm run build

FROM node:24-alpine
WORKDIR /site
ENV NODE_ENV=production PORT=8080
COPY --from=build /site/dist dist
COPY server/server.mjs server/server.mjs
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]
CMD ["node", "server/server.mjs"]

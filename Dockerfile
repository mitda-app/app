# The web app (mitda.de): docs/tech/ARCHITECTURE.md → "Web hosting". Deployed on Coolify, base directory /.
# EXPO_PUBLIC_* are needed twice: the browser bundle gets them at build time, server rendering reads them at runtime.
# In Coolify, mark each one as a build variable; the ENV lines below carry them into the running container.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG EXPO_PUBLIC_CONVEX_URL EXPO_PUBLIC_CONVEX_SITE_URL EXPO_PUBLIC_CONVEX_HTTP_URL EXPO_PUBLIC_WEB_URL \
    EXPO_PUBLIC_IOS_STORE_URL EXPO_PUBLIC_ANDROID_STORE_URL
# Universal links / App Links verification (docs/tech/SHARING.md "Deep links"): without them every link opens the site.
ARG APPLE_TEAM_ID ANDROID_CERT_SHA256
RUN node scripts/well-known.mjs && npx expo export --platform web

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
ARG EXPO_PUBLIC_CONVEX_URL EXPO_PUBLIC_CONVEX_SITE_URL EXPO_PUBLIC_CONVEX_HTTP_URL EXPO_PUBLIC_WEB_URL \
    EXPO_PUBLIC_IOS_STORE_URL EXPO_PUBLIC_ANDROID_STORE_URL
ENV EXPO_PUBLIC_CONVEX_URL=$EXPO_PUBLIC_CONVEX_URL EXPO_PUBLIC_CONVEX_SITE_URL=$EXPO_PUBLIC_CONVEX_SITE_URL \
    EXPO_PUBLIC_CONVEX_HTTP_URL=$EXPO_PUBLIC_CONVEX_HTTP_URL EXPO_PUBLIC_WEB_URL=$EXPO_PUBLIC_WEB_URL \
    EXPO_PUBLIC_IOS_STORE_URL=$EXPO_PUBLIC_IOS_STORE_URL EXPO_PUBLIC_ANDROID_STORE_URL=$EXPO_PUBLIC_ANDROID_STORE_URL
# expo-server has no dependencies of its own, so this one folder is the whole runtime.
COPY --from=build /app/node_modules/expo-server node_modules/expo-server
COPY --from=build /app/dist dist
COPY scripts/web-server.mjs scripts/
COPY scripts/lib/serve.mjs scripts/lib/
USER node
EXPOSE 3000
CMD ["node", "scripts/web-server.mjs", "dist"]

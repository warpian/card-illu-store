# illu-card as one container: the Nuxt server (Nitro) with the site, built from this folder.
# Built and shipped by the transip project (sites/card-illu-store); needs ANTHROPIC_API_KEY at run time.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# without scripts: postinstall (nuxt prepare) needs the sources, which come next
RUN npm ci --ignore-scripts
COPY . .
# readable for the "node" user whatever the permissions in the project folder (some files there are owner-only)
RUN npm run build && chmod -R a+rX .output

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/.output ./.output
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

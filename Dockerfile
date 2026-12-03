FROM node:22.23-alpine3.24

ENV NODE_ENV=production
WORKDIR /app

COPY --chown=node:node package.json package-lock.json ./
# --omit=optional: gomulu PostgreSQL ikilileri yalnizca `npm run standalone`
# (Docker'siz kurulum) icindir; imajda veritabani ayri bir servistir.
RUN npm ci --omit=dev --omit=optional --ignore-scripts && npm cache clean --force

COPY --chown=node:node src ./src
COPY --chown=node:node knexfile.js ./
# Bakim CLI'lari (make-admin, cleanup-logos, seed-demo) container icinde
# calistirilabilmeli — README bunlari `docker compose exec api` ile belgeliyor.
COPY --chown=node:node scripts ./scripts
RUN mkdir -p /app/data/logos && chown -R node:node /app/data

USER node
EXPOSE 3000
CMD ["node", "src/index.js"]

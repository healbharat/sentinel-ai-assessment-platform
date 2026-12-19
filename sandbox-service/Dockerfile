FROM node:22-alpine

RUN addgroup -S sandbox && adduser -S sandbox -G sandbox
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server.js ./
RUN chown -R sandbox:sandbox /app

USER sandbox
ENV NODE_ENV=production
EXPOSE 8090

CMD ["node", "server.js"]

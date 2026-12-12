FROM node:22-alpine
WORKDIR /app
COPY lab/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY lab/server.js lab/data.js lab/desk.html ./
COPY index.html TZ.html TZ.txt practice.html club.png ./course/
COPY data/ ./course/data/
USER node
CMD ["node", "server.js"]

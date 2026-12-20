FROM node:22-alpine
WORKDIR /app
COPY lab/package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY lab/inspect.js lab/server.js lab/data.js lab/pg-demo.js lab/desk.html ./
COPY clients.html explorer.html index.html architecture.html inside.html services.html engine.html workbook.html Workbook.pdf speed.html scale.html opening.png TZ.html TZ.txt practice.html club.png ./course/
COPY data/ ./course/data/
USER node
CMD ["node", "server.js"]

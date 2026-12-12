FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY lab.js design.js meeting.js tickets.js ticket-contract.js index.html ./
USER node
CMD ["node","lab.js"]

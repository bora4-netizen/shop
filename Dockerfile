FROM node:22-alpine
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production PORT=3001 DB_PATH=/app/data/cafe.sqlite
VOLUME ["/app/data"]
EXPOSE 3001
CMD ["npm", "run", "server"]

FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy source
COPY . .

# Build Vite frontend and Express backend. (strip-types can just be run with node 23)
RUN echo "Building applet"
RUN npm run build
RUN npx tsc --noEmit

# Production image
FROM node:22-alpine

WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/node_modules ./node_modules

EXPOSE 3000

ENV NODE_ENV=production

# The start script uses --experimental-strip-types
CMD ["node", "--experimental-strip-types", "server.ts"]

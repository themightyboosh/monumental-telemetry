# Monumental Telemetry - Docker Image
# Multi-stage build for telemetry service

FROM node:20-alpine AS base

# Install pnpm
RUN npm install -g pnpm@10

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-workspace.yaml ./
COPY packages/server/package.json ./packages/server/
COPY packages/mcp/package.json ./packages/mcp/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source files
COPY packages/server/ ./packages/server/
COPY packages/mcp/ ./packages/mcp/

# Build server
RUN pnpm --filter server build

# Production stage
FROM node:20-alpine

# Install pnpm
RUN npm install -g pnpm@10

WORKDIR /app

# Copy package files
COPY package.json pnpm-workspace.yaml ./
COPY packages/server/package.json ./packages/server/

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Copy built server
COPY --from=base /app/packages/server/dist ./packages/server/dist
COPY packages/server/package.json ./packages/server/

# Create log directory
RUN mkdir -p /app/logs

# Expose port
EXPOSE 8093

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:8093/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

# Run server
CMD ["node", "packages/server/dist/server.js"]

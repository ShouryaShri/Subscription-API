# Use official Node.js image (lightweight Alpine version)
FROM node:18-alpine

# Set working directory inside the container
WORKDIR /app

# Copy package.json first (for efficient caching)
# If package.json hasn't changed, Docker reuses cached node_modules
COPY package*.json ./

# Install ALL dependencies (including devDependencies for nodemon)
# Using npm ci instead of npm install — faster and more reliable in Docker
# npm ci installs exact versions from package-lock.json
RUN npm ci --only=production

# Copy the rest of the source code
COPY . .

# Create logs directory
RUN mkdir -p logs

# SECURITY: Run as non-root user — if container is compromised,
# attacker gets limited-privilege user, not root
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Expose the port the app runs on
EXPOSE 3000

# Start the server
CMD ["node", "src/server.js"]

# Step 1 — Use official Node.js image (lightweight Alpine version)
FROM node:18-alpine

# Step 2 — Set working directory inside the container
WORKDIR /app

# Step 3 — Copy package.json first (for efficient caching)
# If package.json hasn't changed, Docker reuses cached node_modules
COPY package*.json ./

# Step 4 — Install dependencies
RUN npm install --production

# Step 5 — Copy the rest of the source code
COPY . .

# Step 6 — Create logs directory
RUN mkdir -p logs

# Step 7 — Expose the port the app runs on
EXPOSE 3000

# Step 8 — Start the server
CMD ["node", "src/server.js"]

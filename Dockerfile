FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY contracts/ contracts/
COPY src/ src/
RUN node src/compilar.js && node src/prueba.js
USER node
CMD ["node", "src/api.js"]

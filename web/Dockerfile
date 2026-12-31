FROM node:24-bookworm-slim
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci --no-fund --no-audit
COPY openapi.yaml ../
COPY web/ ./
RUN npm run generate
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--strictPort"]

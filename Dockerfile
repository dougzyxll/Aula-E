FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates poppler-utils && rm -rf /var/lib/apt/lists/*
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && node -e "Promise.all(['pg','nodemailer','@aws-sdk/client-s3'].map(p=>import(p))).catch(()=>process.exit(1))"
COPY --chown=node:node src ./src
COPY --chown=node:node db ./db
COPY --chown=node:node public ./public
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node server.js ./
RUN mkdir -p data && chown node:node data
USER node
EXPOSE 3000
CMD ["node","server.js"]

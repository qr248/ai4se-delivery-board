FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY index.html styles.css ./
COPY src ./src
COPY scripts ./scripts

ENV PORT=4173
EXPOSE 4173

CMD ["npm", "start"]

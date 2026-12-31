FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY server.js db.js telegram.js duolingo_exercises.js curriculum_pack.js ./
COPY public ./public

ENV PORT=3000
ENV HOST=0.0.0.0
ENV DEMO_MODE=false

EXPOSE 3000

CMD ["node", "server.js"]

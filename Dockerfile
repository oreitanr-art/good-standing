# Good Standing at its own address, as Railway builds it. Nothing is installed: the page is joined from src/, and the server needs only Node.
# README.md has the steps. On a computer, "npm run build" and "npm start" do the same.
FROM node:26-slim
WORKDIR /app
COPY package.json ./
COPY scripts scripts
COPY src src
COPY server server
RUN node scripts/build.mjs
CMD ["node", "--disable-warning=ExperimentalWarning", "server/server.mjs"]

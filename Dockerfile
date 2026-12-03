FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY server.js ./
COPY public ./public
# 数据目录（建议挂载 volume，否则容器重建后账号与任务会丢失）
RUN mkdir -p /app/data
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]

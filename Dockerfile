FROM denoland/deno:alpine-2.5.6
WORKDIR /app
COPY --chown=deno:deno . .
USER deno
EXPOSE 8000
CMD ["run","--allow-net","--allow-env=PORT,HOST,ALLOWED_ORIGINS,ROOM_REDIS_URL","--allow-read=.","server.js"]

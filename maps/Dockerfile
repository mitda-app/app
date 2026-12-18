# Google Maps browser service (scripts/maps-browser.mjs, docs/tech/FINDS.md "Google Maps"). Deployed on Coolify like the
# route planner: base directory /, Dockerfile maps/Dockerfile, no public domain; the backend reaches it on the internal
# network and gets MAPS_URL=http://<this service's name>:8080.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY scripts/maps-browser.mjs scripts/
COPY scripts/lib/chrome.mjs scripts/lib/
# Berlin like a person here: the browser is told too (Emulation), this covers the rest of the process.
ENV CHROME=/usr/bin/chromium MAPS_PROFILE=/home/node/maps-profile PORT=8080 TZ=Europe/Berlin
USER node
EXPOSE 8080
CMD ["node", "scripts/maps-browser.mjs"]

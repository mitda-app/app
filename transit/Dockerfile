# Route planner for "Wie komm ich heim?" (docs/tech/TRANSIT.md). Deployed on Coolify, base directory /transit.
FROM ghcr.io/motis-project/motis:2.11.4
USER root
RUN apk add --no-cache python3 su-exec
WORKDIR /app
COPY cut_saxony.py test_cut_saxony.py config.yml run.sh ./
RUN python3 -m unittest test_cut_saxony
# Web folder MOTIS serves statically: only timetable_metrics.json, written by run.sh (uid 100).
RUN mkdir ui && chown 100:101 ui
EXPOSE 8080
VOLUME /data
ENTRYPOINT ["/bin/sh", "/app/run.sh"]

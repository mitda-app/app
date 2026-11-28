#!/bin/sh
# Keeps MOTIS serving the newest Saxony timetable (docs/tech/TRANSIT.md).
# First start: download + import (3-5 min), then serve. Every night at 02:xx UTC: check the feed, re-import
# only if it changed, then swap the data folder and restart the server. The old data keeps serving meanwhile.
set -u
FEED_URL=${FEED_URL:-https://download.gtfs.de/germany/free/latest.zip}
OSM_URL=${OSM_URL:-https://download.geofabrik.de/europe/germany/sachsen-latest.osm.pbf}
D=/data
PID=

# Volumes from Coolify are root-owned; MOTIS runs unprivileged (uid 100), so fix ownership once and drop root.
if [ "$(id -u)" = 0 ]; then
  mkdir -p $D && chown -R 100:101 $D
  exec su-exec 100:101 /bin/sh "$0"
fi
mkdir -p $D/in

# Returns 0 only when a new, fully imported data folder is in place. Every step checks itself, so a failed
# download or import never replaces working data.
update() {
  wget -q -O $D/in/feed.new "$FEED_URL" || { echo "feed download failed"; rm -f $D/in/feed.new; return 1; }
  sha=$(sha256sum $D/in/feed.new | cut -d' ' -f1)
  if [ -d $D/current ] && [ "$sha" = "$(cat $D/in/feed.sha 2>/dev/null)" ]; then
    echo "feed unchanged"; rm -f $D/in/feed.new; return 1
  fi
  if [ ! -s $D/in/sachsen.osm.pbf ] || [ -n "$(find $D/in/sachsen.osm.pbf -mtime +30)" ]; then
    wget -q -O $D/in/osm.new "$OSM_URL" && mv $D/in/osm.new $D/in/sachsen.osm.pbf \
      || { echo "osm download failed"; rm -f $D/in/osm.new; [ -s $D/in/sachsen.osm.pbf ] || return 1; }
  fi
  python3 /app/cut_saxony.py $D/in/feed.new $D/in/sachsen.zip || { echo "cut failed"; return 1; }
  rm -rf $D/next
  /motis import -c /app/config.yml -d $D/next || { echo "import failed"; rm -rf $D/next; return 1; }
  echo "$sha" > $D/in/feed.sha
  rm -f $D/in/feed.new
  rm -rf $D/old
  [ -d $D/current ] && mv $D/current $D/old
  mv $D/next $D/current && rm -rf $D/old
  echo "new timetable imported"
}

serve() {
  # Published timetable range for "Fahrplan noch nicht veröffentlicht": MOTIS serves its web folder (/app/ui, relative
  # to the working dir) as static files, so Convex reads it at TRANSIT_URL/timetable_metrics.json. Copied, since
  # MOTIS doesn't follow symlinks there.
  cp $D/current/timetable_metrics.json /app/ui/ 2>/dev/null || echo "no timetable metrics"
  /motis server -d $D/current &
  PID=$!
}

until [ -d $D/current ] || update; do echo "first import failed, retrying in 10 min"; sleep 600; done
serve
LAST=$(date -u +%F)
while true; do
  sleep 300
  kill -0 "$PID" 2>/dev/null || { echo "server died, restarting"; serve; }
  if [ "$(date -u +%H)" = 02 ] && [ "$(date -u +%F)" != "$LAST" ]; then
    LAST=$(date -u +%F)
    if update; then kill "$PID"; wait "$PID"; serve; fi
  fi
done

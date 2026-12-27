# Nightly copy of the live backend, fetched from another server (docs/tech/BACKUP.md has the setup and the restore).
# One file on purpose: Coolify takes it pasted, without the repo. `backup` and `restore` are run inside the container.
FROM node:22-alpine
RUN apk add --no-cache restic libjxl-tools libarchive-tools zip && mkdir /app /backups && chown node:node /app /backups
WORKDIR /app
USER node
RUN npm init -y >/dev/null && npm install --no-audit --no-fund convex@1.51.0 && npm cache clean --force
ENV PATH=/app/node_modules/.bin:$PATH RESTIC_REPOSITORY=/backups RESTIC_CACHE_DIR=/tmp/restic RESTIC_COMPRESSION=max
VOLUME /backups

COPY --chmod=755 <<'SH' /usr/local/bin/backup
#!/bin/sh
# Needs CONVEX_SELF_HOSTED_URL, CONVEX_SELF_HOSTED_ADMIN_KEY, RESTIC_PASSWORD.
set -eu
umask 077
exec 9>/tmp/backup.lock
flock -n 9 || { echo "already running"; exit 1; }
S=/tmp/snapshot # always the same path: restic finds the night before by it
step=start
note() { convex run jobs:note "$1" >/dev/null; }
end() {
  code=$?
  rm -rf "$S" /tmp/export.zip
  [ $code = 0 ] || { echo "FAILED at: $step"; note "{\"name\":\"backup\",\"error\":\"backup failed: $step\"}" || true; }
}
trap end EXIT
trap 'exit 1' INT TERM
rm -rf "$S" /tmp/export.zip
mkdir -p "$S/data"

step=export
convex export --include-file-storage --path /tmp/export.zip
bsdtar -xf /tmp/export.zip -C "$S/data" # checks every file's checksum; unzip calls every export broken
rm /tmp/export.zip
[ -s "$S/data/users/documents.jsonl" ] || { echo "no users in the export"; exit 1; }

step=settings
convex env list --include-values > "$S/env"
[ -s "$S/env" ]

# JPEGs as JPEG XL: a sixth smaller, and the very same file comes out again (compared here, one by one).
step=pictures
find "$S/data/_storage" -type f ! -name '*.jsonl' -print0 | nice -n 19 xargs -0 -r -n 8 -P 2 sh -c '
  for f; do
    [ "$(head -c 2 "$f" | od -An -tx1 | tr -d " ")" = ffd8 ] || continue
    if cjxl --quiet --lossless_jpeg=1 -e 7 "$f" "$f.jxl" 2>/dev/null && djxl --quiet "$f.jxl" "$f.back.jpg" 2>/dev/null && cmp -s "$f" "$f.back.jpg"; then rm "$f"; else rm -f "$f.jxl"; fi
    rm -f "$f.back.jpg"
  done' sh

step=store
[ -f "$RESTIC_REPOSITORY/config" ] || restic init --quiet
restic unlock --quiet # left by a container that was stopped mid-run; the lock above keeps a second run out
restic backup --quiet --host mitda "$S"
step=prune
restic forget --quiet --group-by host --keep-daily 7 --keep-weekly 4 --prune --max-unused 0
# A seventh of the stored bytes is read back each night.
step=check
restic check --quiet --read-data-subset="$(date +%u)/7"

step=note
note '{"name":"backup"}'
restic snapshots --compact
restic stats --quiet --mode raw-data
SH

COPY --chmod=755 <<'SH' /usr/local/bin/restore
#!/bin/sh
# restore <night|latest> env|data, into TO_URL with TO_KEY: never into the live backend unless you name it there.
set -eu
umask 077
night=${1:?which night: latest, or an id from "restic snapshots"}
what=${2:?env or data}
export CONVEX_SELF_HOSTED_URL="${TO_URL:?where to}" CONVEX_SELF_HOSTED_ADMIN_KEY="${TO_KEY:?its admin key}"
W=$(mktemp -d)
trap 'rm -rf "$W"' EXIT
trap 'exit 1' INT TERM
restic restore --quiet "$night" --target "$W"
cd "$W/tmp/snapshot"

case $what in
env) cd /app && convex env set --force --from-file "$W/tmp/snapshot/env" ;;
data)
  cd data
  find _storage -name '*.jxl' -print0 | xargs -0 -r -n 8 -P 2 sh -c 'for f; do djxl --quiet "$f" "$f.jpg" 2>/dev/null && mv "$f.jpg" "${f%.jxl}" && rm "$f" || exit 255; done' sh
  # A worker saved in the middle of its run would wait for a run that is not in the backup.
  find _components -path '*batchWorker/workers/documents.jsonl' -exec sed -i 's/"kind":"running"/"kind":"idle"/g' {} +
  zip -q -r -1 "$W/import.zip" .
  cd /app
  convex import --replace-all --yes "$W/import.zip"
  convex run restore:rearm
  ;;
*) echo "env or data"; exit 1 ;;
esac
SH

# Coolify's scheduled task starts `backup`; between the nights nothing runs.
STOPSIGNAL SIGKILL
CMD ["sleep", "infinity"]

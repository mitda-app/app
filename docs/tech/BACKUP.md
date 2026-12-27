# Backup and restore

Every night a container on the Hetzner server fetches everything from the live backend at dashserv, packs it, encrypts
it and keeps it for about a month. Two providers: losing either one loses no data.

Code: `backup/Dockerfile` (the container with its two commands, `backup` and `restore`), `convex/restore.ts` (wakes what
was planned), `jobs.backup` in `convex/jobs.ts` (tells us when a night is missing).

## What is in it

| In | Not in |
|---|---|
| Every table, the sign-in components included; every stored picture and file | Our code: it is in git |
| The backend's settings and keys (`convex env`) | Planned runs of the scheduler: `restore:rearm` makes them again |
| | `INSTANCE_SECRET` and the settings of the Coolify service: in the password manager |

- **Lost at worst:** what was written since the last night.
- **Kept:** 7 daily and 4 weekly copies. Older ones are deleted for good, and with them what people deleted meanwhile.
- **Size:** JPEGs are stored as JPEG XL (17 % smaller, and the same file to the byte comes out; the container compares
  each one before it drops the original), everything else with zstd at its highest. What did not change is stored once,
  however many nights hold it. Measured on 210 MB: about 180 MB for the first night, then only what is new.
- **Load:** the live server only writes one export; packing happens on Hetzner, at low priority. Between the nights the
  container sleeps.
- **Checked:** each file's checksum on arrival, that there are users in it at all, and each night a seventh of what is
  stored is read back.

## Setting it up (Coolify, once)

1. New resource → **Dockerfile** → the Hetzner server (not the one of `convex-prod`). Paste `backup/Dockerfile`. Name
   `backup`, no domain, health check off.
2. Environment variables (runtime only, not build time), as text:

   ```
   CONVEX_SELF_HOSTED_URL=https://serve.mitda.de
   CONVEX_SELF_HOSTED_ADMIN_KEY=<the live admin key>
   RESTIC_PASSWORD=<long and random; also in the password manager: without it the backups cannot be opened>
   ```
3. Persistent storage: a volume at `/backups`. Then deploy.
4. Scheduled task: command `backup`, frequency `30 5 * * *`, timeout 1800. Run it once by hand and read its output: it
   ends with the list of nights.

The nightly note reaches the live backend through `jobs:note`. **Mehr → Abläufe** shows it as "Nächtliche Sicherung";
two to three hours after a missed night the admins get a push, and `GET /health` says 503.

A change to `backup/Dockerfile` has to be pasted again. Its `convex` version follows `package.json`.

## Restoring

In the container's terminal, `restic snapshots` lists the nights. Rehearsed on 2026-12-27 on two local backends:
documents and pictures came back identical, and the planned runs with them.

**One thing deleted by mistake** is not a case for this: the bin holds it for 30 days ([BIN.md](BIN.md)).

**The live server is gone:**

1. A new Convex service in Coolify, with internet access (the deploy installs packages). Give it the old
   `INSTANCE_NAME` and `INSTANCE_SECRET` and the old admin key works again. The same domains, else the app does not find it.
2. In the backup container's terminal:

   ```
   export TO_URL=https://serve.mitda.de TO_KEY=<its admin key>
   restore latest env
   ```
   The settings come first: the code does not deploy without them.
3. From the repo: `npm run deploy:backend`.
4. `restore latest data` (or a night's id instead of `latest`). It **replaces everything** in that backend, then wakes
   what was planned: publishing later, paused deals, announcements, reminders for the way home, promised deletions.
5. People who deleted their account after that night are back. Delete them again as far as known (their request mails,
   the old server's audit log if it can still be read).

**The live data is broken, the server runs:** only step 4, into the live backend. Make a fresh backup first.

**A rehearsal** (twice a year, and after a larger change to the tables): into a throwaway backend, never with real keys
and never with internet access once the data is in it. The data holds real addresses, and the jobs start by themselves.
Set dummy values for the required settings, deploy, cut the network, then `restore latest data`. Delete the backend with
its volume afterwards.

## A new planned run

`convex/restore.test.ts` fails on a new `scheduler.runAt` or delayed `runAfter` until `restore.ts` wakes it, or the test
names why it may be lost.

## Limits

- The Hetzner server holds the live admin key. If it is broken into: a new `INSTANCE_SECRET`
  ([SECURITY.md](SECURITY.md)).
- An export stays on the live server's disk until the backend clears it away. Look at the disk now and then.
- The backend builds the export as one file and reads it into memory (convex-backend issue 687). At a few GB of
  pictures, check its memory or move to copying the volume.

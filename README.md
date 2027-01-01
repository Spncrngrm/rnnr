# Rnnr

Original Phaser cave tag game. Play solo against CPUs or create a real online room with Socket.IO.

## Run locally

Install Node.js 20+:

```bash
npm ci
npm start
```

Open http://localhost:3000 in two browsers. Create a room and enter its six-character code in the second browser. Ready up and start. Hunt requires at least three total players; enable CPU fill if there are fewer humans. Clients sharing a LAN can use the host computer's LAN IP with port 3000.

## Render

Create a Node Web Service connected to this repository (or deploy from the included Blueprint). Build: `npm ci`. Start: `npm start`. Health check: `/health`. Choose a free instance for testing. The server uses Render's PORT and serves both the game and Socket.IO on one HTTPS origin. Share that origin with friends. Free hosting can sleep between sessions; room state is intentionally ephemeral and resets if the service restarts.

## Architecture

- Authoritative 30 Hz simulation, server-side collision, tags, timers, AI and mode rules.
- 20 Hz role-filtered snapshots; remote interpolation and local input prediction/reconciliation.
- Rooms, quick play, ready status, CPU fill, host settings, reconnect tokens (90 seconds), host migration, rematches.
- All five game modes use the shared solo/online movement rules.
- One process; no accounts, persistent statistics or cross-instance rooms.

```bash
npm test
```

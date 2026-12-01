# Last Survivor — Dedicated Multiplayer Server

The authoritative Node.js + Express + WebSocket (`ws`) multiplayer server lives at the repository root in `server.ts`.

## Running Locally

```bash
npm install
npm run dev
```

The server listens on port `3000` with WebSocket endpoint `/ws`, handling:
- Online presence & friend status updates
- Squad party rooms (up to 4 players, invite/accept/reject, kick, ready state, voice toggle, party chat)
- Matchmaking (`match:find` -> `match:assigned`)
- Real-time combatant position/yaw/stance sync and loot pickup state
- RTT ping/pong heartbeat & disconnect cleanup

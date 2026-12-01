# LAST SURVIVOR – 3D Battle Royale Online (Season 1: Sakura & Bermuda)

Original 3D multiplayer Battle Royale engineered for Android Landscape (Godot 4.3 Mobile + Node.js/WebSocket Authoritative Server + Firebase Auth/Firestore), accompanied by a live playable WebGL/Three.js + React client on port `3000`.

## Season 1 Features

- **Startup & Firebase Authentication**: Real boot resource loader -> Operator Login Screen supporting **Guest (Anonymous)**, **Google**, and **Facebook** sign-in, plus Guest-to-Google/Facebook account upgrade (`linkWithPopup`), logout, and WebSocket auto-reconnect.
- **Lobby & Economy**: 3D Lobby Stage, **Season 1: Sakura Pass** (Free & Elite tracks), **Shop**, **Vault & Loadout**, **Lucky Royale**, **Friends & Party**, **Mail**, **Settings & HUD Layout Customizer**.
- **Game Modes & Queues**: **Classic**, **Ranked**, and **Training Ground**, with **Solo**, **Duo**, and **Squad** separate authoritative server matchmaking queues (`Classic:Solo`, `Classic:Duo`, `Classic:Squad`, `Ranked:Solo`, `Ranked:Duo`, `Ranked:Squad`).
- **Bermuda Map**: Textured 3D island with 10 named zones (**Clock Tower, Peak, Hangar, Factory, Mill, Riverside, Bimasakti Strip, Observatory, Shipyard, Cape Town**), bridge, harbor crates, colliders, and mobile performance optimization.
- **Match Intro Cinematic**: 3D **Transport Aircraft** flyover across Bermuda with visible seated operators, trailing camera, spoken `"WELCOME TO WAR!"` announcer + subtitle, countdown, Jump/Eject, Parachute deploy & glide, and landing.
- **Ranked System**: **Bronze, Silver, Gold, Platinum, Diamond, Heroic, Master** tiers, live **Leaderboard** (`/api/leaderboard` + Firestore), **Season Reset**, **Match History**, and server-side match result validation (`POST /api/match/validate`).
- **Android Landscape Controls**: Large virtual joystick, explicit **RUN** sprint button + auto-sprint, Jump, Crouch, Prone, draggable Left/Right Fire, Aim, Reload, Weapon Switch, Quick Scope Bar, and interactive HUD editor.
- **Barebone Character System**: Articulated humanoid Barebone skeletal rig (cranium, jaw, spine, ribcage, pelvis, limb bones) with procedural calcium PBR textures and damped animations (`lobbyIdle`, `select`, `walk`, `run`, `jump`, `crouch`, `prone`, `equip`, `reload`), integrated with Lobby, Character Selection, and Vault.
- **Scope System (1x–4x)**: Lootable **Scope 1x Red Dot**, **2x Holo**, **3x BDC**, and **4x Precision** optics with per-weapon compatibility rules, bag inventory equip/unequip, dynamic ADS FOV zoom, scaled ADS sensitivity, custom reticles, and smooth ADS transitions.
- **Bermuda Collision Audit**: Multi-pass sliding collision, walkable Riverside Bridge & roof decks, bullet wall/terrain occlusion, spring-arm camera obstruction avoidance, validated loot/spawn/dismount coordinates, and anatomical Barebone hitboxes.

## Project Structure

- `server.ts` — Authoritative Express + WebSocket (`/ws`) multiplayer server (separate queues per mode/teamSize, Bermuda `flightPath`, `POST /api/match/validate`, `GET /api/leaderboard`)
- `src/` — Playable 3D Web/Mobile-touch client (Three.js Bermuda Arena, Season 1 Pass, Ranked Leaderboard, Transport Aircraft drop cinematic)
- `LastSurvivor/` — Godot 4.3 Android Landscape project (`project.godot`, `export_presets.cfg`, GDScript 4 controllers & managers)
- `.github/workflows/android-apk.yml` — Automated Godot 4 Android APK build pipeline

## Quick Start (Multiplayer Server & Web/Touch Client)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in landscape desktop or mobile browser.

## Firebase Setup

1. Copy `.env.example` and configure your Firebase project credentials in `firebase-applet-config.json` (Web) or `LastSurvivor/Config/firebase_config.json` (Godot).
2. Deploy `firestore.rules` to your Firebase project (`firebase deploy --only firestore:rules`).
3. In **Firebase Console -> Authentication -> Sign-in method**, enable **Google**, **Anonymous (Guest)**, and **Facebook** (with your Meta App ID & Secret).

## Android APK Build (Godot 4)

See `LastSurvivor/Android/README.md` or trigger the GitHub Actions workflow `.github/workflows/android-apk.yml`.

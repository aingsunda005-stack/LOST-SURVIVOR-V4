# Last Survivor — Cloud Download Center (`CloudDownload/`)

Modular resource-pack download, HTTP Range resume, SHA-256 verification, and Android storage management system for **Last Survivor**.

## Architecture Overview

- `ResourceManifest.gd`: Parses and validates remote HTTPS manifests and enforces the 7 pack categories (`CORE PACK`, `BERMUDA MAP PACK`, `HD TEXTURE PACK`, `CHARACTER PACK`, `WEAPON PACK`, `AUDIO PACK`, `SAKURA SEASON PACK`).
- `DownloadManager.gd`: Executes chunked HTTPS `GET` downloads with `Range: bytes=<offset>-` for Pause (`JEDA`), Resume (`LANJUTKAN`), Cancel (`BATAL`), and Retry (`COBA LAGI`).
- `DownloadProgress.gd`: Computes authentic transfer throughput (`MB/s` / `KB/s`) and remaining ETA from real bytes received.
- `ChecksumValidator.gd`: Performs streaming `HASH_SHA256` integrity checks, file-size validation, and `LSPAK1` container magic verification.
- `StorageManager.gd`: Manages `user://resources/` free-space capacity checks and protects required `CORE PACK` assets from accidental deletion.
- `ResourceInstaller.gd`: Stages downloads in `user://resources/.partial/` and atomically replaces installed packages while preserving the previous working version if verification fails.
- `NetworkMonitor.gd`: Enforces Wi-Fi-only / cellular confirmation policies and lobby auto-download rules.

## Web & Node.js Integration

The playable web client mirrors this architecture cleanly:
- Express backend routes in `/server/cloudRoutes.ts` serve `/api/cloud/manifest` and real HTTP Range `/api/cloud/packs/:packId` streams.
- Browser client service `/src/services/cloudDownloadManager.ts` persists partial bytes and installed resources in IndexedDB.
- UI overlay `/src/components/CloudDownloadPanel.tsx` implements the 16:9 tactical `UNDUH DATA TAMBAHAN` interface.

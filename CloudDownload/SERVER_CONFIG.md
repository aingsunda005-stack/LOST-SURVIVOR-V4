# Last Survivor — Cloud Resource Server Configuration

## 1. Required HTTP Endpoints

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/cloud/manifest` | `GET` | Returns JSON pack catalog (`id`, `version`, `sizeBytes`, `sha256`, `downloadUrl`, `category`, `required`). |
| `/api/cloud/packs/:packId` | `HEAD` | Returns `Content-Length`, `Accept-Ranges: bytes`, `X-Resource-Sha256`, and `X-Resource-Version`. |
| `/api/cloud/packs/:packId` | `GET` | Streams binary `.lspak` payload and honors `Range: bytes=<start>-<end>` (`206 Partial Content`). |

## 2. CDN / Reverse Proxy Headers

Configure Nginx, Cloudflare R2, AWS CloudFront, or Firebase Storage with:

- `Accept-Ranges: bytes` enabled for resume support (`JEDA` / `LANJUTKAN`).
- `Cache-Control: no-store` on `manifest.json` so new game versions propagate immediately.
- `Cache-Control: public, max-age=31536000, immutable` on versioned `.lspak` artifacts.
- TLS 1.2+ HTTPS only (`http://` URLs are rejected by `ResourceManifest.gd` and `cloudDownloadManager.ts`).

## 3. Packaging & SHA-256 Generation

Every `.lspak` container begins with the 80-byte `LSPAK1` header (`magic`, format version, payload size, and pack identity). Never commit large `.lspak` binaries to Git — upload release packs to CDN storage and publish the updated `manifest.json` containing each pack's exact 64-character lowercase `sha256` digest.

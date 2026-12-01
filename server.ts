import express from 'express';
import { createServer as createHttpServer } from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  computeAuthoritativeMatchRewards,
  getMatchmakingQueueKey,
  getRankTierForPoints,
  getTeamSizeMaxMembers,
  normalizeGameMode,
} from './src/game/rules.ts';
import type { FlightPath, GameMode, RankTier, TeamSize } from './src/game/types.ts';
import { createCloudDownloadRouter } from './server/cloudRoutes.ts';
import { verifyFirebaseIdToken } from './server/authVerify.ts';

const FIREBASE_CONFIG_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'firebase-applet-config.json'
);
let FIREBASE_PROJECT_ID = 'gen-lang-client-0055092992';
try {
  const rawCfg = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8')) as { projectId?: string };
  if (rawCfg.projectId) {
    FIREBASE_PROJECT_ID = rawCfg.projectId;
  }
} catch {
  // use default projectId fallback
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface PlayerSession {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  rankPoints: number;
  rankTier: RankTier;
  status: 'online' | 'in_lobby' | 'in_match';
  partyId: string | null;
  matchId: string | null;
  pingMs: number;
  lastHeartbeat: number;
  ws: WebSocket;
}

interface PartyMemberData {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  ready: boolean;
  isLeader: boolean;
  voiceActive: boolean;
  pingMs: number;
}

interface PartyRoom {
  partyId: string;
  leaderUid: string;
  mode: GameMode;
  teamSize: TeamSize;
  status: 'open' | 'matchmaking' | 'in_match';
  members: Map<string, PartyMemberData>;
}

interface MatchCombatant {
  uid: string;
  nickname: string;
  characterId: string;
  teamId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  armor: number;
  stance: string;
  weaponId: string;
  scopeId?: string;
  kills: number;
  shooting: boolean;
}

interface MatchRoom {
  matchId: string;
  mode: GameMode;
  teamSize: TeamSize;
  queueKey: string;
  seed: number;
  flightPath: FlightPath;
  createdAt: number;
  startedAt: number;
  combatants: Map<string, MatchCombatant>;
  takenLootIds: Set<string>;
  validatedUids: Set<string>;
}

interface ServerLeaderboardRecord {
  uid: string;
  playerCode: string;
  nickname: string;
  level: number;
  rankTier: RankTier;
  rankPoints: number;
  totalWins: number;
  totalEliminations: number;
  characterId: string;
  seasonNumber: number;
  updatedAt: number;
}

const sessions = new Map<string, PlayerSession>();
const parties = new Map<string, PartyRoom>();
const matches = new Map<string, MatchRoom>();
const matchmakingQueues = new Map<string, { partyId: string; queuedAt: number }[]>();
const queueTimers = new Map<string, NodeJS.Timeout>();
const serverLeaderboard = new Map<string, ServerLeaderboardRecord>();

interface PendingOAuthState {
  provider: 'vk' | 'x';
  codeVerifier: string;
  redirectUri: string;
  createdAt: number;
}

interface SupportTicketRecord {
  ticketId: string;
  category: string;
  playerCode: string;
  contactEmail: string;
  subject: string;
  description: string;
  receivedAt: string;
}

const oauthPendingStates = new Map<string, PendingOAuthState>();
const supportTickets: SupportTicketRecord[] = [];
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

function cleanupExpiredOAuthStates() {
  const cutoff = Date.now() - OAUTH_STATE_TTL_MS;
  for (const [k, v] of oauthPendingStates.entries()) {
    if (v.createdAt < cutoff) {
      oauthPendingStates.delete(k);
    }
  }
}

function resolveAppBaseUrl(req: express.Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  const safeProto = protoHeader === 'https' ? 'https' : 'http';
  return `${safeProto}://${hostHeader}`;
}

function getOAuthProviderConfig(provider: 'vk' | 'x') {
  if (provider === 'vk') {
    const clientId = (process.env.VK_CLIENT_ID || '').trim();
    const clientSecret = (process.env.VK_CLIENT_SECRET || '').trim();
    return {
      configured: Boolean(clientId && clientSecret),
      clientId,
      clientSecret,
      label: 'VK',
    };
  }
  const clientId = (process.env.X_CLIENT_ID || '').trim();
  const clientSecret = (process.env.X_CLIENT_SECRET || '').trim();
  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    label: 'X',
  };
}

function renderOAuthCallbackHtml(
  messagePayload: Record<string, unknown>,
  heading: string,
  subtitle: string
): string {
  const safeJson = JSON.stringify(messagePayload).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const safeHeading = heading.replace(/[<>&"]/g, '');
  const safeSubtitle = subtitle.replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>LAST SURVIVOR — OAuth</title>
    <style>
      body { background:#050914; color:#f1f5f9; font-family:system-ui,sans-serif; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; }
      .card { background:#0d1424; border:1px solid #f59e0b; padding:24px 28px; max-width:360px; text-align:center; }
      h1 { font-size:16px; margin:0 0 8px; letter-spacing:0.06em; }
      p { font-size:13px; color:#94a3b8; margin:0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${safeHeading}</h1>
      <p>${safeSubtitle}</p>
    </div>
    <script>
      (function () {
        var data = ${safeJson};
        try {
          if (window.opener && typeof window.opener.postMessage === 'function') {
            window.opener.postMessage(data, '*');
          }
        } catch (e) {}
        setTimeout(function () { window.close(); }, 350);
      })();
    </script>
  </body>
</html>`;
}

interface WorldChatMsg {
  id: string;
  senderUid: string;
  senderNickname: string;
  rankTier: RankTier;
  text: string;
  ts: number;
}

const worldChatHistory: WorldChatMsg[] = [
  {
    id: 'w_boot_1',
    senderUid: 'system_sakura',
    senderNickname: 'Sakura HQ',
    rankTier: 'Master',
    text: 'Selamat datang di Season 1: Sakura Blossom! Ajak squad dan terjun ke Pulau Bermuda.',
    ts: Date.now() - 120000,
  },
];

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function serializeParty(party: PartyRoom) {
  return {
    partyId: party.partyId,
    leaderUid: party.leaderUid,
    mode: party.mode,
    teamSize: party.teamSize,
    status: party.status,
    members: Array.from(party.members.values()),
  };
}

function broadcastParty(party: PartyRoom) {
  const data = serializeParty(party);
  for (const member of party.members.values()) {
    const sess = sessions.get(member.uid);
    if (sess) {
      sendJson(sess.ws, 'party:state', data);
    }
  }
}

function broadcastPresence() {
  const onlineList = Array.from(sessions.values()).map((s) => ({
    uid: s.uid,
    nickname: s.nickname,
    level: s.level,
    characterId: s.characterId,
    status: s.status,
    pingMs: s.pingMs,
  }));
  for (const s of sessions.values()) {
    sendJson(s.ws, 'presence:update', onlineList);
  }
}

function generateBermudaFlightPath(seed: number): FlightPath {
  const angle = ((seed % 360) * Math.PI) / 180;
  const dist = 165;
  const startX = Math.cos(angle) * dist;
  const startZ = Math.sin(angle) * dist;
  const endX = -startX;
  const endZ = -startZ;
  return {
    startX: Number(startX.toFixed(1)),
    startZ: Number(startZ.toFixed(1)),
    endX: Number(endX.toFixed(1)),
    endZ: Number(endZ.toFixed(1)),
    altitude: 88,
    durationSec: 18,
  };
}

function removeFromQueue(partyId: string) {
  for (const [qKey, list] of matchmakingQueues.entries()) {
    const filtered = list.filter((e) => e.partyId !== partyId);
    if (filtered.length !== list.length) {
      matchmakingQueues.set(qKey, filtered);
    }
  }
  const timer = queueTimers.get(partyId);
  if (timer) {
    clearTimeout(timer);
    queueTimers.delete(partyId);
  }
}

function launchMatchFromQueue(queueKey: string) {
  const queued = matchmakingQueues.get(queueKey) || [];
  if (queued.length === 0) return;

  const activeParties: PartyRoom[] = [];
  let totalHumanCount = 0;
  while (queued.length > 0 && totalHumanCount < 16) {
    const entry = queued.shift()!;
    const t = queueTimers.get(entry.partyId);
    if (t) {
      clearTimeout(t);
      queueTimers.delete(entry.partyId);
    }
    const p = parties.get(entry.partyId);
    if (p && p.status === 'matchmaking' && p.members.size > 0) {
      activeParties.push(p);
      totalHumanCount += p.members.size;
    }
  }
  matchmakingQueues.set(queueKey, queued);

  if (activeParties.length === 0) return;

  const [rawMode, rawTeam] = queueKey.split(':');
  const mode = normalizeGameMode(rawMode);
  const teamSize: TeamSize =
    rawTeam === 'Solo' || rawTeam === 'Duo' || rawTeam === 'Squad' ? rawTeam : 'Squad';

  const matchId = `M-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const seed = Math.floor(Math.random() * 100000);
  const flightPath = generateBermudaFlightPath(seed);

  const matchRoom: MatchRoom = {
    matchId,
    mode,
    teamSize,
    queueKey,
    seed,
    flightPath,
    createdAt: Date.now(),
    startedAt: Date.now() + 1400,
    combatants: new Map(),
    takenLootIds: new Set(),
    validatedUids: new Set(),
  };

  let idx = 0;
  for (const p of activeParties) {
    for (const m of p.members.values()) {
      const angle = (idx / Math.max(1, totalHumanCount)) * Math.PI * 2;
      const spawnX = Math.cos(angle) * 24;
      const spawnZ = Math.sin(angle) * 24;
      matchRoom.combatants.set(m.uid, {
        uid: m.uid,
        nickname: m.nickname,
        characterId: m.characterId,
        teamId: p.partyId,
        x: spawnX,
        y: 0,
        z: spawnZ,
        yaw: 0,
        hp: 100,
        armor: 0,
        stance: 'stand',
        weaponId: 'p22',
        scopeId: 'none',
        kills: 0,
        shooting: false,
      });
      const ms = sessions.get(m.uid);
      if (ms) {
        ms.matchId = matchId;
        ms.status = 'in_match';
      }
      idx++;
    }
  }

  matches.set(matchId, matchRoom);
  const allCombatants = Array.from(matchRoom.combatants.values());

  for (const p of activeParties) {
    for (const m of p.members.values()) {
      const ms = sessions.get(m.uid);
      if (ms) {
        sendJson(ms.ws, 'match:assigned', {
          matchId,
          mode,
          teamSize,
          queueKey,
          seed,
          flightPath,
          partyId: p.partyId,
          combatants: allCombatants,
        });
      }
    }
    p.status = 'in_match';
    broadcastParty(p);
  }

  broadcastPresence();
}

function removeFromParty(uid: string) {
  const sess = sessions.get(uid);
  if (!sess || !sess.partyId) return;
  const party = parties.get(sess.partyId);
  sess.partyId = null;
  if (!party) return;

  party.members.delete(uid);
  if (party.members.size === 0) {
    removeFromQueue(party.partyId);
    parties.delete(party.partyId);
    return;
  }
  if (party.leaderUid === uid) {
    const nextLeader = Array.from(party.members.values())[0];
    if (nextLeader) {
      party.leaderUid = nextLeader.uid;
      nextLeader.isLeader = true;
    }
  }
  broadcastParty(party);
}

function ensurePartyForUser(sess: PlayerSession): PartyRoom {
  if (sess.partyId && parties.has(sess.partyId)) {
    return parties.get(sess.partyId)!;
  }
  const partyId = `PTY-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const party: PartyRoom = {
    partyId,
    leaderUid: sess.uid,
    mode: 'Classic',
    teamSize: 'Squad',
    status: 'open',
    members: new Map([
      [
        sess.uid,
        {
          uid: sess.uid,
          nickname: sess.nickname,
          level: sess.level,
          characterId: sess.characterId,
          ready: true,
          isLeader: true,
          voiceActive: false,
          pingMs: sess.pingMs,
        },
      ],
    ]),
  };
  parties.set(partyId, party);
  sess.partyId = partyId;
  return party;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      onlinePlayers: sessions.size,
      activeParties: parties.size,
      activeMatches: matches.size,
      queues: Object.fromEntries(
        Array.from(matchmakingQueues.entries()).map(([k, v]) => [k, v.length])
      ),
    });
  });

  app.use('/api/cloud', createCloudDownloadRouter());

  app.post('/api/auth/verify-token', async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken || idToken.length > 8192) {
      return res.status(400).json({ ok: false, error: 'Missing or invalid idToken' });
    }
    try {
      const verified = await verifyFirebaseIdToken(idToken, FIREBASE_PROJECT_ID);
      return res.json({
        ok: true,
        uid: verified.uid,
        email: verified.email,
        provider: verified.provider,
        authTime: verified.authTime,
        expiresAt: verified.expiresAt,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Token verification failed';
      const isNetworkIssue =
        msg.includes('Failed to fetch Google public keys') ||
        msg.includes('fetch failed') ||
        msg.includes('ENOTFOUND') ||
        msg.includes('EAI_AGAIN');
      return res.status(isNetworkIssue ? 503 : 401).json({
        ok: false,
        networkUnavailable: isNetworkIssue,
        error: msg,
      });
    }
  });

  app.get('/api/auth/providers', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req);
    const vk = getOAuthProviderConfig('vk');
    const x = getOAuthProviderConfig('x');
    res.json({
      ok: true,
      providers: {
        guest: { configured: true, mode: 'anonymous' },
        google: { configured: true, mode: 'firebase' },
        facebook: { configured: true, mode: 'firebase' },
        vk: {
          configured: vk.configured,
          mode: 'oauth2',
          callbackUrl: `${baseUrl}/api/auth/oauth/vk/callback`,
        },
        x: {
          configured: x.configured,
          mode: 'oauth2',
          callbackUrl: `${baseUrl}/api/auth/oauth/x/callback`,
        },
      },
    });
  });

  app.get('/api/auth/oauth/:provider/url', (req, res) => {
    const rawProvider = req.params.provider;
    if (rawProvider !== 'vk' && rawProvider !== 'x') {
      return res.status(400).json({ ok: false, error: 'Unsupported OAuth provider' });
    }
    const cfg = getOAuthProviderConfig(rawProvider);
    if (!cfg.configured) {
      return res.status(501).json({
        ok: false,
        configured: false,
        provider: rawProvider,
        error: `Integrasi OAuth ${cfg.label} belum dikonfigurasi pada server (${rawProvider.toUpperCase()}_CLIENT_ID / ${rawProvider.toUpperCase()}_CLIENT_SECRET belum diisi).`,
      });
    }

    cleanupExpiredOAuthStates();
    const state = crypto.randomBytes(24).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const redirectUri = `${resolveAppBaseUrl(req)}/api/auth/oauth/${rawProvider}/callback`;

    oauthPendingStates.set(state, {
      provider: rawProvider,
      codeVerifier,
      redirectUri,
      createdAt: Date.now(),
    });

    if (rawProvider === 'vk') {
      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        display: 'popup',
        scope: 'email',
        response_type: 'code',
        v: '5.199',
        state,
      });
      return res.json({
        ok: true,
        provider: 'vk',
        url: `https://oauth.vk.com/authorize?${params.toString()}`,
      });
    }

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      scope: 'users.read tweet.read',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return res.json({
      ok: true,
      provider: 'x',
      url: `https://twitter.com/i/oauth2/authorize?${params.toString()}`,
    });
  });

  app.get(
    ['/api/auth/oauth/:provider/callback', '/api/auth/oauth/:provider/callback/'],
    async (req, res) => {
      const rawProvider = req.params.provider;
      if (rawProvider !== 'vk' && rawProvider !== 'x') {
        return res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_ERROR', error: 'Provider OAuth tidak dikenal.' },
              'Autentikasi Gagal',
              'Provider OAuth tidak valid.'
            )
          );
      }

      const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
      const codeParam = typeof req.query.code === 'string' ? req.query.code : '';
      const stateParam = typeof req.query.state === 'string' ? req.query.state : '';

      if (errorParam) {
        return res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_ERROR', provider: rawProvider, error: errorParam },
              'Login Dibatalkan',
              'Otorisasi dibatalkan oleh pengguna atau ditolak provider.'
            )
          );
      }

      const pending = stateParam ? oauthPendingStates.get(stateParam) : undefined;
      if (stateParam) oauthPendingStates.delete(stateParam);
      if (!pending || pending.provider !== rawProvider || !codeParam) {
        return res
          .status(400)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_ERROR', provider: rawProvider, error: 'State OAuth tidak valid atau kedaluwarsa.' },
              'Sesi Kedaluwarsa',
              'State verifikasi OAuth tidak valid. Silakan ulangi login.'
            )
          );
      }

      const cfg = getOAuthProviderConfig(rawProvider);
      if (!cfg.configured) {
        return res
          .status(501)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_ERROR', provider: rawProvider, error: 'Provider belum dikonfigurasi.' },
              'Belum Dikonfigurasi',
              'Kredensial OAuth server belum tersedia.'
            )
          );
      }

      try {
        let externalUid = '';
        let nickname = '';
        let email = '';

        if (rawProvider === 'vk') {
          const tokenUrl = new URL('https://oauth.vk.com/access_token');
          tokenUrl.searchParams.set('client_id', cfg.clientId);
          tokenUrl.searchParams.set('client_secret', cfg.clientSecret);
          tokenUrl.searchParams.set('redirect_uri', pending.redirectUri);
          tokenUrl.searchParams.set('code', codeParam);
          const tokenRes = await fetch(tokenUrl.toString());
          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
            user_id?: number;
            email?: string;
            error_description?: string;
          };
          if (!tokenRes.ok || !tokenData.access_token || !tokenData.user_id) {
            throw new Error(tokenData.error_description || 'Gagal menukar kode OAuth VK.');
          }
          externalUid = `vk_${tokenData.user_id}`;
          email = typeof tokenData.email === 'string' ? tokenData.email : '';
          nickname = `VK_${String(tokenData.user_id).slice(-6)}`;
        } else {
          const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
          const tokenRes = await fetch('https://api.twitter.com/2/oauth2/token', {
            method: 'POST',
            headers: {
              Authorization: `Basic ${basic}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              code: codeParam,
              grant_type: 'authorization_code',
              client_id: cfg.clientId,
              redirect_uri: pending.redirectUri,
              code_verifier: pending.codeVerifier,
            }).toString(),
          });
          const tokenData = (await tokenRes.json()) as {
            access_token?: string;
            error_description?: string;
          };
          if (!tokenRes.ok || !tokenData.access_token) {
            throw new Error(tokenData.error_description || 'Gagal menukar kode OAuth X.');
          }
          const userRes = await fetch('https://api.twitter.com/2/users/me', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` },
          });
          const userData = (await userRes.json()) as {
            data?: { id?: string; username?: string; name?: string };
          };
          if (!userRes.ok || !userData.data?.id) {
            throw new Error('Gagal memuat profil X pengguna.');
          }
          externalUid = `x_${userData.data.id}`;
          nickname = (userData.data.username || userData.data.name || 'XSurvivor').slice(0, 18);
        }

        return res.type('html').send(
          renderOAuthCallbackHtml(
            {
              type: 'OAUTH_AUTH_SUCCESS',
              provider: rawProvider,
              profile: {
                uid: externalUid,
                nickname,
                email,
              },
            },
            'Autentikasi Berhasil',
            'Menutup jendela dan kembali ke LAST SURVIVOR...'
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Verifikasi OAuth gagal.';
        return res
          .status(502)
          .type('html')
          .send(
            renderOAuthCallbackHtml(
              { type: 'OAUTH_AUTH_ERROR', provider: rawProvider, error: msg },
              'Autentikasi Gagal',
              msg
            )
          );
      }
    }
  );

  app.post('/api/support/ticket', (req, res) => {
    const body = req.body || {};
    const allowedCategories = new Set([
      'account_help',
      'login_issue',
      'account_recovery',
      'bug_report',
      'general_support',
    ]);
    const category =
      typeof body.category === 'string' && allowedCategories.has(body.category)
        ? body.category
        : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 120) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 1500) : '';
    const playerCode =
      typeof body.playerCode === 'string' ? body.playerCode.trim().slice(0, 32) : '';
    const contactEmail =
      typeof body.contactEmail === 'string' ? body.contactEmail.trim().slice(0, 120) : '';

    if (!category || subject.length < 3 || description.length < 10) {
      return res.status(400).json({
        ok: false,
        error: 'Kategori, subjek (min 3 karakter), dan deskripsi (min 10 karakter) wajib diisi.',
      });
    }

    const ticketId = `CS-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const receivedAt = new Date().toISOString();
    supportTickets.unshift({
      ticketId,
      category,
      playerCode,
      contactEmail,
      subject,
      description,
      receivedAt,
    });
    if (supportTickets.length > 200) {
      supportTickets.pop();
    }

    return res.status(201).json({
      ok: true,
      ticketId,
      category,
      status: 'received',
      receivedAt,
    });
  });

  app.get('/api/online-players', (_req, res) => {
    res.json({
      players: Array.from(sessions.values()).map((s) => ({
        uid: s.uid,
        nickname: s.nickname,
        level: s.level,
        characterId: s.characterId,
        status: s.status,
      })),
    });
  });

  app.get('/api/leaderboard', (_req, res) => {
    const entries = Array.from(serverLeaderboard.values())
      .sort((a, b) => b.rankPoints - a.rankPoints)
      .slice(0, 30);
    res.json({ entries });
  });

  app.post('/api/match/validate', (req, res) => {
    const body = req.body || {};
    const matchId = typeof body.matchId === 'string' ? body.matchId : '';
    const uid = typeof body.uid === 'string' ? body.uid.slice(0, 128) : '';
    const nickname = typeof body.nickname === 'string' ? body.nickname.slice(0, 24) : 'Survivor';
    const playerCode = typeof body.playerCode === 'string' ? body.playerCode.slice(0, 16) : 'LS-0001';
    const characterId = typeof body.characterId === 'string' ? body.characterId.slice(0, 64) : 'char_kael';
    const mode = normalizeGameMode(typeof body.mode === 'string' ? body.mode : 'Classic');
    const teamSize: TeamSize =
      body.teamSize === 'Solo' || body.teamSize === 'Duo' || body.teamSize === 'Squad'
        ? body.teamSize
        : 'Squad';

    if (!uid) {
      return res.status(400).json({ ok: false, error: 'Missing player UID' });
    }

    const room = matchId ? matches.get(matchId) : undefined;
    if (room) {
      if (room.validatedUids.has(uid)) {
        return res.status(409).json({ ok: false, error: 'Match result already validated' });
      }
      room.validatedUids.add(uid);
    }

    const totalPlayers = Math.max(2, Math.min(30, Number(body.totalPlayers || 18)));
    const placement = Math.max(1, Math.min(totalPlayers, Number(body.placement || totalPlayers)));
    const eliminations = Math.max(0, Math.min(totalPlayers - 1, Number(body.eliminations || 0)));
    const damageDealt = Math.max(0, Math.min(8000, Number(body.damageDealt || 0)));
    const elapsedSecFromRoom = room
      ? Math.max(1, Math.round((Date.now() - room.createdAt) / 1000))
      : 1800;
    const survivalSeconds = Math.max(
      0,
      Math.min(elapsedSecFromRoom + 15, Number(body.survivalSeconds || 0))
    );

    const rewards = computeAuthoritativeMatchRewards({
      mode,
      teamSize,
      placement,
      totalPlayers,
      eliminations,
      damageDealt,
      survivalSeconds,
    });

    const currentRp = Math.max(0, Number(body.currentRankPoints || 0));
    const nextRp = Math.max(0, currentRp + rewards.rankDelta);
    const nextTier = getRankTierForPoints(nextRp);

    const prevRecord = serverLeaderboard.get(uid);
    serverLeaderboard.set(uid, {
      uid,
      playerCode,
      nickname,
      level: Math.max(1, Number(body.level || prevRecord?.level || 1)),
      rankTier: nextTier,
      rankPoints: nextRp,
      totalWins: (prevRecord?.totalWins || 0) + (placement === 1 && mode !== 'Training Ground' ? 1 : 0),
      totalEliminations: (prevRecord?.totalEliminations || 0) + eliminations,
      characterId,
      seasonNumber: Math.max(1, Number(body.seasonNumber || 1)),
      updatedAt: Date.now(),
    });

    return res.json({
      ok: true,
      validated: true,
      matchId: room?.matchId || matchId || 'offline_local',
      ...rewards,
      nextRankPoints: nextRp,
      nextRankTier: nextTier,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundUid: string | null = null;

    ws.on('message', (raw) => {
      let msg: { type?: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = msg.type;
      const payload = msg.payload || {};

      if (type === 'auth:hello') {
        const uid = String(payload.uid || `guest_${Math.random().toString(36).slice(2, 8)}`);
        const nickname = String(payload.nickname || 'Survivor').slice(0, 24);
        const level = Number(payload.level || 1);
        const characterId = String(payload.characterId || 'char_kael');
        const rankPoints = Math.max(0, Number(payload.rankPoints || 180));
        const rankTier = getRankTierForPoints(rankPoints);
        const playerCode = String(payload.playerCode || 'LS-1001').slice(0, 16);

        const existing = sessions.get(uid);
        const activeMatchId = existing?.matchId || null;
        const activePartyId = existing?.partyId || null;

        boundUid = uid;
        const session: PlayerSession = {
          uid,
          nickname,
          level,
          characterId,
          rankPoints,
          rankTier,
          status: activeMatchId ? 'in_match' : 'in_lobby',
          partyId: activePartyId,
          matchId: activeMatchId,
          pingMs: 24,
          lastHeartbeat: Date.now(),
          ws,
        };
        sessions.set(uid, session);

        serverLeaderboard.set(uid, {
          uid,
          playerCode,
          nickname,
          level,
          rankTier,
          rankPoints,
          totalWins: Number(payload.totalWins || 0),
          totalEliminations: Number(payload.totalEliminations || 0),
          characterId,
          seasonNumber: Number(payload.seasonNumber || 1),
          updatedAt: Date.now(),
        });

        const party = ensurePartyForUser(session);
        const member = party.members.get(uid);
        if (member) {
          member.nickname = nickname;
          member.level = level;
          member.characterId = characterId;
        }
        sendJson(ws, 'auth:welcome', {
          uid,
          party: serializeParty(party),
          reconnectMatchId: activeMatchId,
          worldChatHistory: worldChatHistory.slice(-25),
        });
        broadcastParty(party);
        broadcastPresence();
        return;
      }

      if (!boundUid) return;
      const sess = sessions.get(boundUid);
      if (!sess) return;

      if (type === 'ping') {
        const clientTs = Number(payload.ts || Date.now());
        const rtt = Math.max(8, Math.min(280, Number(payload.lastRtt || 24)));
        sess.pingMs = rtt;
        sess.lastHeartbeat = Date.now();
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          const m = p?.members.get(sess.uid);
          if (m) m.pingMs = rtt;
        }
        sendJson(ws, 'pong', { ts: clientTs, serverTime: Date.now() });
        return;
      }

      if (type === 'profile:sync') {
        if (typeof payload.nickname === 'string') sess.nickname = payload.nickname.slice(0, 24);
        if (typeof payload.level === 'number') sess.level = payload.level;
        if (typeof payload.characterId === 'string') sess.characterId = payload.characterId;
        if (typeof payload.rankPoints === 'number') {
          sess.rankPoints = Math.max(0, payload.rankPoints);
          sess.rankTier = getRankTierForPoints(sess.rankPoints);
        }
        const existingLb = serverLeaderboard.get(sess.uid);
        if (existingLb) {
          existingLb.nickname = sess.nickname;
          existingLb.level = sess.level;
          existingLb.characterId = sess.characterId;
          existingLb.rankPoints = sess.rankPoints;
          existingLb.rankTier = sess.rankTier;
          if (typeof payload.totalWins === 'number') existingLb.totalWins = payload.totalWins;
          if (typeof payload.totalEliminations === 'number') {
            existingLb.totalEliminations = payload.totalEliminations;
          }
          existingLb.updatedAt = Date.now();
        }
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          const m = p?.members.get(sess.uid);
          if (m) {
            m.nickname = sess.nickname;
            m.level = sess.level;
            m.characterId = sess.characterId;
            if (p) broadcastParty(p);
          }
        }
        broadcastPresence();
        return;
      }

      if (type === 'party:create') {
        removeFromParty(sess.uid);
        const p = ensurePartyForUser(sess);
        broadcastParty(p);
        return;
      }

      if (type === 'party:join') {
        const targetPartyId = String(payload.partyId || '').trim();
        const targetParty = parties.get(targetPartyId);
        if (!targetParty) {
          sendJson(ws, 'error', { message: 'Party tidak ditemukan.' });
          return;
        }
        const maxCap = getTeamSizeMaxMembers(targetParty.teamSize);
        if (targetParty.members.size >= maxCap) {
          sendJson(ws, 'error', {
            message: `Party ${targetParty.teamSize} sudah penuh (maks ${maxCap} pemain).`,
          });
          return;
        }
        removeFromParty(sess.uid);
        sess.partyId = targetParty.partyId;
        targetParty.members.set(sess.uid, {
          uid: sess.uid,
          nickname: sess.nickname,
          level: sess.level,
          characterId: sess.characterId,
          ready: false,
          isLeader: false,
          voiceActive: false,
          pingMs: sess.pingMs,
        });
        broadcastParty(targetParty);
        return;
      }

      if (type === 'party:invite') {
        const toUid = String(payload.toUid || '');
        const p = ensurePartyForUser(sess);
        const targetSess = sessions.get(toUid);
        if (targetSess) {
          sendJson(targetSess.ws, 'party:invited', {
            id: `INV-${Date.now()}`,
            partyId: p.partyId,
            fromUid: sess.uid,
            fromNickname: sess.nickname,
            toUid,
            mode: p.mode,
            teamSize: p.teamSize,
            status: 'pending',
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      if (type === 'party:ready') {
        const p = ensurePartyForUser(sess);
        const m = p.members.get(sess.uid);
        if (m) {
          m.ready = Boolean(payload.ready);
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:voice') {
        const p = ensurePartyForUser(sess);
        const m = p.members.get(sess.uid);
        if (m) {
          m.voiceActive = Boolean(payload.active);
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:mode') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid) {
          if (typeof payload.mode === 'string') {
            p.mode = normalizeGameMode(payload.mode);
          }
          if (payload.teamSize === 'Solo' || payload.teamSize === 'Duo' || payload.teamSize === 'Squad') {
            p.teamSize = payload.teamSize;
          }
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:kick') {
        const targetUid = String(payload.targetUid || '');
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid && targetUid && targetUid !== sess.uid && p.members.has(targetUid)) {
          removeFromParty(targetUid);
          const kickedSess = sessions.get(targetUid);
          if (kickedSess) {
            const soloParty = ensurePartyForUser(kickedSess);
            sendJson(kickedSess.ws, 'party:kicked', { reason: 'Dikeluarkan oleh pemimpin party.' });
            broadcastParty(soloParty);
          }
        }
        return;
      }

      if (type === 'party:chat') {
        const text = String(payload.text || '').trim().slice(0, 140);
        if (!text) return;
        const p = ensurePartyForUser(sess);
        for (const m of p.members.values()) {
          const ms = sessions.get(m.uid);
          if (ms) {
            sendJson(ms.ws, 'party:chat_msg', {
              id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              senderUid: sess.uid,
              senderNickname: sess.nickname,
              text,
              ts: Date.now(),
            });
          }
        }
        return;
      }

      if (type === 'world:chat') {
        const text = String(payload.text || '').trim().slice(0, 160);
        if (!text) return;
        const entry: WorldChatMsg = {
          id: `WMSG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          senderUid: sess.uid,
          senderNickname: sess.nickname,
          rankTier: sess.rankTier,
          text,
          ts: Date.now(),
        };
        worldChatHistory.push(entry);
        if (worldChatHistory.length > 40) {
          worldChatHistory.shift();
        }
        for (const s of sessions.values()) {
          sendJson(s.ws, 'world:chat_msg', entry);
        }
        return;
      }

      if (type === 'match:find') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid !== sess.uid) {
          sendJson(ws, 'error', { message: 'Hanya pemimpin party yang bisa memulai matchmaking.' });
          return;
        }
        const mode = normalizeGameMode(typeof payload.mode === 'string' ? payload.mode : p.mode);
        const teamSize: TeamSize =
          payload.teamSize === 'Solo' || payload.teamSize === 'Duo' || payload.teamSize === 'Squad'
            ? payload.teamSize
            : p.teamSize;

        const maxMembers = mode === 'Training Ground' ? 4 : getTeamSizeMaxMembers(teamSize);
        if (p.members.size > maxMembers) {
          sendJson(ws, 'error', {
            message: `Mode ${mode} (${teamSize}) maksimal ${maxMembers} pemain per party.`,
          });
          return;
        }

        p.mode = mode;
        p.teamSize = teamSize;
        p.status = 'matchmaking';
        broadcastParty(p);

        const queueKey = getMatchmakingQueueKey(mode, teamSize);
        removeFromQueue(p.partyId);
        const qList = matchmakingQueues.get(queueKey) || [];
        qList.push({ partyId: p.partyId, queuedAt: Date.now() });
        matchmakingQueues.set(queueKey, qList);

        if (qList.length >= 2) {
          launchMatchFromQueue(queueKey);
        } else {
          const timer = setTimeout(() => {
            launchMatchFromQueue(queueKey);
          }, 450);
          queueTimers.set(p.partyId, timer);
        }
        return;
      }

      if (type === 'match:cancel') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid && p.status === 'matchmaking') {
          removeFromQueue(p.partyId);
          p.status = 'open';
          broadcastParty(p);
        }
        return;
      }

      if (type === 'match:state') {
        if (!sess.matchId) return;
        const match = matches.get(sess.matchId);
        if (!match) return;
        const c = match.combatants.get(sess.uid);
        if (!c) return;
        c.x = Number(payload.x ?? c.x);
        c.y = Number(payload.y ?? c.y);
        c.z = Number(payload.z ?? c.z);
        c.yaw = Number(payload.yaw ?? c.yaw);
        c.hp = Number(payload.hp ?? c.hp);
        c.armor = Number(payload.armor ?? c.armor);
        c.stance = String(payload.stance ?? c.stance);
        c.weaponId = String(payload.weaponId ?? c.weaponId);
        if (typeof payload.scopeId === 'string') c.scopeId = payload.scopeId;
        c.kills = Number(payload.kills ?? c.kills);
        c.shooting = Boolean(payload.shooting);

        for (const other of match.combatants.values()) {
          if (other.uid !== sess.uid) {
            const os = sessions.get(other.uid);
            if (os) {
              sendJson(os.ws, 'match:remote_state', c);
            }
          }
        }
        return;
      }

      if (type === 'match:loot_pickup') {
        if (!sess.matchId) return;
        const match = matches.get(sess.matchId);
        const lootId = String(payload.lootId || '');
        if (!match || !lootId || match.takenLootIds.has(lootId)) return;
        match.takenLootIds.add(lootId);
        for (const other of match.combatants.values()) {
          const os = sessions.get(other.uid);
          if (os) {
            sendJson(os.ws, 'match:loot_taken', { lootId, byUid: sess.uid });
          }
        }
        return;
      }

      if (type === 'match:leave') {
        if (sess.matchId) {
          const match = matches.get(sess.matchId);
          if (match) {
            match.combatants.delete(sess.uid);
            if (match.combatants.size === 0) {
              matches.delete(sess.matchId);
            }
          }
          sess.matchId = null;
        }
        sess.status = 'in_lobby';
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          if (p) {
            p.status = 'open';
            broadcastParty(p);
          }
        }
        broadcastPresence();
        return;
      }
    });

    ws.on('close', () => {
      if (!boundUid) return;
      const sess = sessions.get(boundUid);
      if (sess && sess.ws === ws) {
        removeFromParty(boundUid);
        sessions.delete(boundUid);
        broadcastPresence();
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Last Survivor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Last Survivor server:', err);
  process.exit(1);
});

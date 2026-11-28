import express from 'express';
import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { io as createIoClient } from 'socket.io-client';
import { IMPORTED_WORLD } from './src/data/importedWorld.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AvatarAppearance {
  hairStyle: string;
  hairColor: string;
  skinColor: string;
  faceStyle: string;
  eyeColor?: string;
  mouthStyle?: string;
  blush?: boolean;
  blushColor?: string;
  hatAccessory?: string;
  hatColor?: string;
  hatAccentColor?: string;
  shirtColor: string;
  pantsColor: string;
  dressStyle?: string;
  backAccessory?: string;
  shoeColor?: string;
  outfitId?: string;
}

export type PlayerPose = 'stand' | 'sit' | 'sleep' | 'bath' | 'toilet';

interface PlayerState {
  id: string;
  name: string;
  color: string;
  appearance?: AvatarAppearance;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  isMoving: boolean;
  pose?: PlayerPose;
  heldItemId?: number;
  droneActive?: boolean;
  droneX?: number;
  droneY?: number;
  droneZ?: number;
  droneYaw?: number;
  isMermaidTransformed?: boolean;
  astronautHelmetOn?: boolean;
  mermaidCrownOn?: boolean;
  parachuteActive?: boolean;
  ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
  budgie?: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    s: number;
    p?: number;
  };
}

interface PlacedVehicleData {
  id: string;
  type: 'car' | 'hoverboard' | 'rocket';
  x: number;
  y: number;
  z: number;
  yaw: number;
  color?: string;
}

interface BlockMutation {
  x: number;
  y: number;
  z: number;
  blockId: number;
}

interface ContainerItem {
  name: string;
  color: string;
  itemId?: number;
}

interface RoomState {
  players: Map<string, PlayerState>;
  blockChanges: Map<string, BlockMutation>;
  containers: Map<string, ContainerItem[]>;
  signs: Map<string, string>;
  frames: Map<string, string>;
  easels: Map<string, string>;
  vehicles: Map<string, PlacedVehicleData>;
  worldSeed: number;
  activeMods: Record<string, boolean>;
  hostId: string | null;
  worldTime: number;
  dayNightAuto: boolean;
}

const PORT = Number(process.env.PORT) || 3000;
const CHUNK_HEIGHT = 64;
const DEFAULT_ROOM = 'ana-dunya';

const DATA_DIR = path.resolve(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch {
    // ignore
  }
}

const rooms = new Map<string, RoomState>();

function getRoomSavePath(roomId: string): string {
  const safeId = roomId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(DATA_DIR, `room_${safeId}.json`);
}

function saveRoomToDisk(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  try {
    const containersObj: Record<string, ContainerItem[]> = {};
    for (const [k, items] of room.containers.entries()) {
      containersObj[k] = items;
    }
    const signsObj: Record<string, string> = {};
    for (const [k, text] of room.signs.entries()) {
      signsObj[k] = text;
    }
    const framesObj: Record<string, string> = {};
    for (const [k, dataUrl] of room.frames.entries()) {
      framesObj[k] = dataUrl;
    }
    const easelsObj: Record<string, string> = {};
    for (const [k, dataUrl] of room.easels.entries()) {
      easelsObj[k] = dataUrl;
    }

    const payload = {
      worldSeed: room.worldSeed,
      worldTime: room.worldTime,
      dayNightAuto: room.dayNightAuto,
      activeMods: room.activeMods,
      blocks: Array.from(room.blockChanges.values()),
      containers: containersObj,
      signs: signsObj,
      frames: framesObj,
      easels: easelsObj,
      vehicles: Array.from(room.vehicles.values()),
      updatedAt: Date.now(),
    };
    fs.writeFileSync(getRoomSavePath(roomId), JSON.stringify(payload, null, 2), 'utf-8');
  } catch (err) {
    console.error(`Failed to save room ${roomId} to disk:`, err);
  }
}

const saveTimers = new Map<string, NodeJS.Timeout>();
function scheduleSaveRoom(roomId: string, delayMs = 1500): void {
  const existing = saveTimers.get(roomId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    saveTimers.delete(roomId);
    saveRoomToDisk(roomId);
  }, delayMs);
  saveTimers.set(roomId, timer);
}

function getOrCreateRoom(roomId: string): RoomState {
  const cleanId = (roomId || DEFAULT_ROOM).trim().slice(0, 32) || DEFAULT_ROOM;
  let room = rooms.get(cleanId);
  if (room) return room;

  const savePath = getRoomSavePath(cleanId);
  room = {
    players: new Map(),
    blockChanges: new Map(),
    containers: new Map(),
    signs: new Map(),
    frames: new Map(),
    easels: new Map(),
    vehicles: new Map(),
    worldSeed: 182689,
    activeMods: { ...IMPORTED_WORLD.activeMods },
    hostId: null,
    worldTime: 0.76,
    dayNightAuto: true,
  };

  if (fs.existsSync(savePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(savePath, 'utf-8'));
      if (typeof raw.worldSeed === 'number') room.worldSeed = raw.worldSeed;
      if (typeof raw.worldTime === 'number') room.worldTime = raw.worldTime;
      if (typeof raw.dayNightAuto === 'boolean') room.dayNightAuto = raw.dayNightAuto;
      if (raw.activeMods && typeof raw.activeMods === 'object') room.activeMods = { ...raw.activeMods };
      if (Array.isArray(raw.blocks)) {
        for (const b of raw.blocks) {
          if (typeof b?.x === 'number' && typeof b?.y === 'number' && typeof b?.z === 'number' && typeof b?.blockId === 'number') {
            room.blockChanges.set(`${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`, {
              x: Math.floor(b.x),
              y: Math.floor(b.y),
              z: Math.floor(b.z),
              blockId: b.blockId,
            });
          }
        }
      }
      if (raw.containers && typeof raw.containers === 'object') {
        for (const [k, v] of Object.entries(raw.containers)) {
          if (Array.isArray(v)) room.containers.set(k, v);
        }
      }
      if (raw.signs && typeof raw.signs === 'object') {
        for (const [k, v] of Object.entries(raw.signs)) {
          if (typeof v === 'string') room.signs.set(k, v);
        }
      }
      if (raw.frames && typeof raw.frames === 'object') {
        for (const [k, v] of Object.entries(raw.frames)) {
          if (typeof v === 'string') room.frames.set(k, v);
        }
      }
      if (raw.easels && typeof raw.easels === 'object') {
        for (const [k, v] of Object.entries(raw.easels)) {
          if (typeof v === 'string') room.easels.set(k, v);
        }
      }
      if (Array.isArray(raw.vehicles)) {
        for (const v of raw.vehicles) {
          if (v && typeof v.id === 'string') room.vehicles.set(v.id, v);
        }
      }
      rooms.set(cleanId, room);
      return room;
    } catch (e) {
      console.error(`Error loading saved room ${cleanId}:`, e);
    }
  }

  // Populate from IMPORTED_WORLD if ana-dunya
  if (cleanId === DEFAULT_ROOM && IMPORTED_WORLD) {
    room.worldSeed = IMPORTED_WORLD.worldSeed;
    room.worldTime = IMPORTED_WORLD.worldTime;
    room.activeMods = { ...IMPORTED_WORLD.activeMods };
    for (const b of IMPORTED_WORLD.blocks) {
      room.blockChanges.set(`${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`, {
        x: Math.floor(b.x),
        y: Math.floor(b.y),
        z: Math.floor(b.z),
        blockId: b.blockId,
      });
    }
    for (const [k, v] of Object.entries(IMPORTED_WORLD.signs || {})) {
      if (typeof v === 'string') room.signs.set(k, v);
    }
    for (const [k, v] of Object.entries(IMPORTED_WORLD.easels || {})) {
      if (typeof v === 'string') room.easels.set(k, v);
    }
    for (const [k, v] of Object.entries(IMPORTED_WORLD.frames || {})) {
      if (typeof v === 'string') room.frames.set(k, v);
    }
    saveRoomToDisk(cleanId);
  }

  rooms.set(cleanId, room);
  return room;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) {
      totalPlayers += r.players.size;
    }
    res.json({ ok: true, rooms: rooms.size, players: totalPlayers });
  });

  app.get('/api/world/status', (req, res) => {
    const roomId = typeof req.query.room === 'string' && req.query.room.trim()
      ? req.query.room.trim().slice(0, 32)
      : DEFAULT_ROOM;
    const room = getOrCreateRoom(roomId);
    res.json({
      ok: true,
      room: roomId,
      worldSeed: room.worldSeed,
      blocksCount: room.blockChanges.size,
      signsCount: room.signs.size,
      easelsCount: room.easels.size,
      framesCount: room.frames.size,
      vehiclesCount: room.vehicles.size,
      activeMods: room.activeMods,
      worldTime: room.worldTime,
      connectedPlayers: room.players.size,
      sourceUrl: 'https://remix-voxel-eduengine-2-1-4716.ai.studio/',
    });
  });

  app.get('/api/world/export', (req, res) => {
    const roomId = typeof req.query.room === 'string' && req.query.room.trim()
      ? req.query.room.trim().slice(0, 32)
      : DEFAULT_ROOM;
    const room = getOrCreateRoom(roomId);

    const containersObj: Record<string, ContainerItem[]> = {};
    for (const [k, items] of room.containers.entries()) {
      containersObj[k] = items;
    }
    const signsObj: Record<string, string> = {};
    for (const [k, text] of room.signs.entries()) {
      signsObj[k] = text;
    }
    const framesObj: Record<string, string> = {};
    for (const [k, dataUrl] of room.frames.entries()) {
      framesObj[k] = dataUrl;
    }
    const easelsObj: Record<string, string> = {};
    for (const [k, dataUrl] of room.easels.entries()) {
      easelsObj[k] = dataUrl;
    }

    const exportData = {
      version: 'voxel-world-v2',
      room: roomId,
      worldSeed: room.worldSeed,
      worldTime: room.worldTime,
      dayNightAuto: room.dayNightAuto,
      activeMods: room.activeMods,
      blocks: Array.from(room.blockChanges.values()),
      containers: containersObj,
      signs: signsObj,
      frames: framesObj,
      easels: easelsObj,
      vehicles: Array.from(room.vehicles.values()),
      exportedAt: new Date().toISOString(),
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="voxel_world_${roomId}_backup.json"`);
    res.send(JSON.stringify(exportData, null, 2));
  });

  app.post('/api/world/import', (req, res) => {
    try {
      const data = req.body;
      const roomId = typeof data?.room === 'string' && data.room.trim()
        ? data.room.trim().slice(0, 32)
        : DEFAULT_ROOM;
      const room = getOrCreateRoom(roomId);

      if (Array.isArray(data.blocks)) {
        room.blockChanges.clear();
        for (const b of data.blocks) {
          if (
            typeof b?.x === 'number' &&
            typeof b?.y === 'number' &&
            typeof b?.z === 'number' &&
            typeof b?.blockId === 'number'
          ) {
            room.blockChanges.set(`${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`, {
              x: Math.floor(b.x),
              y: Math.floor(b.y),
              z: Math.floor(b.z),
              blockId: b.blockId,
            });
          }
        }
      }
      if (data.signs && typeof data.signs === 'object') {
        room.signs.clear();
        for (const [k, v] of Object.entries(data.signs)) {
          if (typeof v === 'string') room.signs.set(k, v);
        }
      }
      if (data.easels && typeof data.easels === 'object') {
        room.easels.clear();
        for (const [k, v] of Object.entries(data.easels)) {
          if (typeof v === 'string') room.easels.set(k, v);
        }
      }
      if (data.frames && typeof data.frames === 'object') {
        room.frames.clear();
        for (const [k, v] of Object.entries(data.frames)) {
          if (typeof v === 'string') room.frames.set(k, v);
        }
      }
      if (typeof data.worldSeed === 'number') {
        room.worldSeed = data.worldSeed;
      }
      if (data.activeMods && typeof data.activeMods === 'object') {
        room.activeMods = { ...data.activeMods };
      }

      saveRoomToDisk(roomId);

      io.to(roomId).emit('world:init', {
        selfId: 'server-import',
        room: roomId,
        players: Array.from(room.players.values()),
        blocks: Array.from(room.blockChanges.values()),
        containers: Object.fromEntries(room.containers),
        signs: Object.fromEntries(room.signs),
        frames: Object.fromEntries(room.frames),
        easels: Object.fromEntries(room.easels),
        vehicles: Array.from(room.vehicles.values()),
        worldSeed: room.worldSeed,
        activeMods: room.activeMods,
        hostId: room.hostId,
        worldTime: room.worldTime,
      });

      res.json({
        ok: true,
        message: 'Dünya başarıyla içe aktarıldı!',
        blocksCount: room.blockChanges.size,
        signsCount: room.signs.size,
        easelsCount: room.easels.size,
      });
    } catch (err: any) {
      res.status(400).json({ ok: false, error: err?.message || 'Geçersiz veri' });
    }
  });

  app.post('/api/world/sync-remote', async (req, res) => {
    const targetUrl = typeof req.body?.url === 'string' && req.body.url.trim()
      ? req.body.url.trim()
      : 'https://remix-voxel-eduengine-2-1-4716.ai.studio';
    const roomId = typeof req.body?.room === 'string' && req.body.room.trim()
      ? req.body.room.trim().slice(0, 32)
      : DEFAULT_ROOM;
    const room = getOrCreateRoom(roomId);

    try {
      const client = createIoClient(targetUrl, {
        transports: ['websocket', 'polling'],
        timeout: 9000,
      });

      const syncResult = await new Promise<{
        success: boolean;
        addedBlocks: number;
        totalBlocks: number;
        signsCount: number;
        easelsCount: number;
        error?: string;
      }>((resolve) => {
        const timeout = setTimeout(() => {
          client.disconnect();
          resolve({
            success: false,
            addedBlocks: 0,
            totalBlocks: room.blockChanges.size,
            signsCount: room.signs.size,
            easelsCount: room.easels.size,
            error: 'Bağlantı zaman aşımına uğradı',
          });
        }, 9500);

        client.on('connect', () => {
          client.emit('player:join', { room: roomId, name: 'SyncBridge' });
        });

        client.on('world:init', (data: any) => {
          clearTimeout(timeout);
          let addedBlocks = 0;
          if (Array.isArray(data.blocks)) {
            for (const b of data.blocks) {
              if (
                typeof b?.x === 'number' &&
                typeof b?.y === 'number' &&
                typeof b?.z === 'number' &&
                typeof b?.blockId === 'number'
              ) {
                const k = `${Math.floor(b.x)},${Math.floor(b.y)},${Math.floor(b.z)}`;
                if (!room.blockChanges.has(k) || room.blockChanges.get(k)!.blockId !== b.blockId) {
                  addedBlocks++;
                }
                room.blockChanges.set(k, {
                  x: Math.floor(b.x),
                  y: Math.floor(b.y),
                  z: Math.floor(b.z),
                  blockId: b.blockId,
                });
              }
            }
          }
          if (data.signs && typeof data.signs === 'object') {
            for (const [k, v] of Object.entries(data.signs)) {
              if (typeof v === 'string') room.signs.set(k, v);
            }
          }
          if (data.easels && typeof data.easels === 'object') {
            for (const [k, v] of Object.entries(data.easels)) {
              if (typeof v === 'string') room.easels.set(k, v);
            }
          }
          if (data.activeMods && typeof data.activeMods === 'object') {
            room.activeMods = { ...room.activeMods, ...data.activeMods };
          }
          if (typeof data.worldSeed === 'number') {
            room.worldSeed = data.worldSeed;
          }
          if (typeof data.worldTime === 'number') {
            room.worldTime = data.worldTime;
          }

          saveRoomToDisk(roomId);

          io.to(roomId).emit('world:init', {
            selfId: 'server-sync',
            room: roomId,
            players: Array.from(room.players.values()),
            blocks: Array.from(room.blockChanges.values()),
            containers: Object.fromEntries(room.containers),
            signs: Object.fromEntries(room.signs),
            frames: Object.fromEntries(room.frames),
            easels: Object.fromEntries(room.easels),
            vehicles: Array.from(room.vehicles.values()),
            worldSeed: room.worldSeed,
            activeMods: room.activeMods,
            hostId: room.hostId,
            worldTime: room.worldTime,
          });

          client.disconnect();
          resolve({
            success: true,
            addedBlocks,
            totalBlocks: room.blockChanges.size,
            signsCount: room.signs.size,
            easelsCount: room.easels.size,
          });
        });

        client.on('connect_error', (err) => {
          clearTimeout(timeout);
          client.disconnect();
          resolve({
            success: false,
            addedBlocks: 0,
            totalBlocks: room.blockChanges.size,
            signsCount: room.signs.size,
            easelsCount: room.easels.size,
            error: err.message,
          });
        });
      });

      res.json({ ok: syncResult.success, ...syncResult });
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || 'Bilinmeyen hata' });
    }
  });

  app.get('/api/youtube/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const q = rawQ.slice(0, 120) || 'Manifest klip';
    const fallbackResults = [
      { videoId: 'jfKfPfyJRdk', title: 'Lofi Hip Hop Radio · Canlı Rahatlatıcı Müzik', channel: 'Lofi Girl' },
      { videoId: '5qap5aO4i9A', title: 'Chillhop Beats & Oyun Müziği', channel: 'Chillhop Music' },
      { videoId: 'dQw4w9WgXcQ', title: 'Klasik Pop Müzik Klip', channel: 'Official Music' },
    ];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      const ytRes = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=tr`,
        {
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
          },
        }
      );
      clearTimeout(timer);
      if (!ytRes.ok) {
        res.json({ ok: true, query: q, results: fallbackResults });
        return;
      }
      const html = await ytRes.text();
      const results: Array<{ videoId: string; title: string; channel: string }> = [];
      const seenIds = new Set<string>();

      const marker = 'var ytInitialData = ';
      const idx = html.indexOf(marker);
      if (idx !== -1) {
        const rest = html.slice(idx + marker.length);
        const endIdx = rest.indexOf(';</script>');
        if (endIdx !== -1) {
          try {
            const data = JSON.parse(rest.slice(0, endIdx));
            const stack: unknown[] = [data];
            while (stack.length > 0 && results.length < 8) {
              const cur = stack.pop();
              if (!cur || typeof cur !== 'object') continue;
              if (Array.isArray(cur)) {
                for (let i = cur.length - 1; i >= 0; i--) stack.push(cur[i]);
                continue;
              }
              const obj = cur as Record<string, any>;
              if (obj.videoRenderer && typeof obj.videoRenderer.videoId === 'string') {
                const vr = obj.videoRenderer;
                const vid = vr.videoId;
                if (!seenIds.has(vid)) {
                  seenIds.add(vid);
                  const title =
                    vr.title?.runs?.map((r: any) => r.text).join('') ||
                    vr.title?.simpleText ||
                    'YouTube Video';
                  const channel =
                    vr.ownerText?.runs?.[0]?.text ||
                    vr.longBylineText?.runs?.[0]?.text ||
                    'YouTube';
                  results.push({ videoId: vid, title, channel });
                }
              } else {
                for (const val of Object.values(obj)) {
                  if (val && typeof val === 'object') stack.push(val);
                }
              }
            }
          } catch {
            // fallback to regex below
          }
        }
      }

      if (results.length === 0) {
        const rx = /"videoId":"([a-zA-Z0-9_-]{11})".{0,320}?"title":\{"runs":\[\{"text":"([^"]+)"/g;
        let match: RegExpExecArray | null;
        while ((match = rx.exec(html)) !== null && results.length < 8) {
          if (!seenIds.has(match[1])) {
            seenIds.add(match[1]);
            results.push({
              videoId: match[1],
              title: match[2].replace(/\\u0026/g, '&'),
              channel: 'YouTube',
            });
          }
        }
      }

      res.json({ ok: true, query: q, results: results.length > 0 ? results : fallbackResults });
    } catch {
      res.json({ ok: true, query: q, results: fallbackResults });
    }
  });

  io.on('connection', (socket) => {
    let currentRoomId = DEFAULT_ROOM;

    socket.on(
      'player:join',
      (payload: {
        room?: string;
        name?: string;
        color?: string;
        appearance?: AvatarAppearance;
        x?: number;
        y?: number;
        z?: number;
        heldItemId?: number;
      }) => {
        const nextRoomId = (payload?.room || DEFAULT_ROOM).trim().slice(0, 32) || DEFAULT_ROOM;

        if (socket.rooms.has(currentRoomId) && currentRoomId !== nextRoomId) {
          const prevRoom = rooms.get(currentRoomId);
          if (prevRoom) {
            prevRoom.players.delete(socket.id);
            if (prevRoom.hostId === socket.id) {
              const nextFirst = Array.from(prevRoom.players.keys())[0] || null;
              prevRoom.hostId = nextFirst;
              io.to(currentRoomId).emit('room:host', { hostId: nextFirst });
            }
            socket.to(currentRoomId).emit('player:left', { id: socket.id });
          }
          socket.leave(currentRoomId);
        }

        currentRoomId = nextRoomId;
        socket.join(currentRoomId);
        const room = getOrCreateRoom(currentRoomId);

        if (!room.hostId || !room.players.has(room.hostId)) {
          room.hostId = socket.id;
        }

        const player: PlayerState = {
          id: socket.id,
          name: (payload?.name || `Oyuncu ${socket.id.slice(0, 4)}`).trim().slice(0, 20),
          color: payload?.color || payload?.appearance?.shirtColor || '#38bdf8',
          appearance: payload?.appearance,
          x: typeof payload?.x === 'number' ? payload.x : 2.5,
          y: typeof payload?.y === 'number' ? payload.y : 20,
          z: typeof payload?.z === 'number' ? payload.z : 2.5,
          yaw: 0,
          pitch: 0,
          isMoving: false,
          pose: 'stand',
          heldItemId: typeof payload?.heldItemId === 'number' ? payload.heldItemId : 26,
          droneActive: false,
          droneX: typeof payload?.x === 'number' ? payload.x : 2.5,
          droneY: typeof payload?.y === 'number' ? payload.y : 20,
          droneZ: typeof payload?.z === 'number' ? payload.z : 2.5,
          droneYaw: 0,
          isMermaidTransformed: false,
          astronautHelmetOn: false,
          mermaidCrownOn: false,
          parachuteActive: false,
          ridingVehicleType: 'none',
        };

        room.players.set(socket.id, player);

        const containersObj: Record<string, ContainerItem[]> = {};
        for (const [k, items] of room.containers.entries()) {
          containersObj[k] = items;
        }

        const signsObj: Record<string, string> = {};
        for (const [k, text] of room.signs.entries()) {
          signsObj[k] = text;
        }

        const framesObj: Record<string, string> = {};
        for (const [k, dataUrl] of room.frames.entries()) {
          framesObj[k] = dataUrl;
        }

        const easelsObj: Record<string, string> = {};
        for (const [k, dataUrl] of room.easels.entries()) {
          easelsObj[k] = dataUrl;
        }

        socket.emit('world:init', {
          selfId: socket.id,
          room: currentRoomId,
          players: Array.from(room.players.values()),
          blocks: Array.from(room.blockChanges.values()),
          containers: containersObj,
          signs: signsObj,
          frames: framesObj,
          easels: easelsObj,
          vehicles: Array.from(room.vehicles.values()),
          worldSeed: room.worldSeed,
          activeMods: room.activeMods,
          hostId: room.hostId,
          worldTime: room.worldTime,
        });

        socket.to(currentRoomId).emit('player:joined', player);
        io.to(currentRoomId).emit('room:host', { hostId: room.hostId });
      }
    );

    socket.on(
      'player:updateProfile',
      (payload: { name?: string; color?: string; appearance?: AvatarAppearance }) => {
        const room = rooms.get(currentRoomId);
        const player = room?.players.get(socket.id);
        if (!player) return;
        if (typeof payload?.name === 'string' && payload.name.trim()) {
          player.name = payload.name.trim().slice(0, 20);
        }
        if (typeof payload?.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(payload.color)) {
          player.color = payload.color;
        }
        if (payload?.appearance) {
          player.appearance = payload.appearance;
          if (payload.appearance.shirtColor) {
            player.color = payload.appearance.shirtColor;
          }
        }
        io.to(currentRoomId).emit('player:profile', {
          id: player.id,
          name: player.name,
          color: player.color,
          appearance: player.appearance,
        });
      }
    );

    socket.on(
      'player:move',
      (payload: {
        x: number;
        y: number;
        z: number;
        yaw: number;
        pitch: number;
        isMoving?: boolean;
        pose?: PlayerPose;
        heldItemId?: number;
        isMermaidTransformed?: boolean;
        astronautHelmetOn?: boolean;
        mermaidCrownOn?: boolean;
        parachuteActive?: boolean;
        ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
      }) => {
        const room = rooms.get(currentRoomId);
        const player = room?.players.get(socket.id);
        if (!player) return;
        if (
          typeof payload?.x !== 'number' ||
          typeof payload?.y !== 'number' ||
          typeof payload?.z !== 'number'
        ) {
          return;
        }
        player.x = payload.x;
        player.y = payload.y;
        player.z = payload.z;
        player.yaw = typeof payload.yaw === 'number' ? payload.yaw : 0;
        player.pitch = typeof payload.pitch === 'number' ? payload.pitch : 0;
        player.isMoving = Boolean(payload.isMoving);
        if (payload.pose) {
          player.pose = payload.pose;
        }
        if (typeof payload.heldItemId === 'number') {
          player.heldItemId = payload.heldItemId;
        }
        if (typeof payload.isMermaidTransformed === 'boolean') {
          player.isMermaidTransformed = payload.isMermaidTransformed;
        }
        if (typeof payload.astronautHelmetOn === 'boolean') {
          player.astronautHelmetOn = payload.astronautHelmetOn;
        }
        if (typeof payload.mermaidCrownOn === 'boolean') {
          player.mermaidCrownOn = payload.mermaidCrownOn;
        }
        if (typeof payload.parachuteActive === 'boolean') {
          player.parachuteActive = payload.parachuteActive;
        }
        if (payload.ridingVehicleType) {
          player.ridingVehicleType = payload.ridingVehicleType;
        }

        socket.to(currentRoomId).emit('player:moved', {
          id: socket.id,
          x: player.x,
          y: player.y,
          z: player.z,
          yaw: player.yaw,
          pitch: player.pitch,
          isMoving: player.isMoving,
          pose: player.pose,
          heldItemId: player.heldItemId,
          isMermaidTransformed: player.isMermaidTransformed,
          astronautHelmetOn: player.astronautHelmetOn,
          mermaidCrownOn: player.mermaidCrownOn,
          parachuteActive: player.parachuteActive,
          ridingVehicleType: player.ridingVehicleType,
        });
      }
    );

    socket.on('player:heldItem', (payload: { heldItemId?: number }) => {
      const room = rooms.get(currentRoomId);
      const player = room?.players.get(socket.id);
      if (!player || typeof payload?.heldItemId !== 'number') return;
      player.heldItemId = payload.heldItemId;
      socket.to(currentRoomId).emit('player:heldItem', {
        id: socket.id,
        heldItemId: player.heldItemId,
      });
    });

    socket.on(
      'player:drone',
      (payload: { active?: boolean; x?: number; y?: number; z?: number; yaw?: number }) => {
        const room = rooms.get(currentRoomId);
        const player = room?.players.get(socket.id);
        if (!player) return;
        player.droneActive = Boolean(payload?.active);
        if (typeof payload?.x === 'number') player.droneX = payload.x;
        if (typeof payload?.y === 'number') player.droneY = payload.y;
        if (typeof payload?.z === 'number') player.droneZ = payload.z;
        if (typeof payload?.yaw === 'number') player.droneYaw = payload.yaw;

        socket.to(currentRoomId).emit('player:drone', {
          id: socket.id,
          active: player.droneActive,
          x: player.droneX,
          y: player.droneY,
          z: player.droneZ,
          yaw: player.droneYaw,
        });
      }
    );

    socket.on(
      'player:budgie',
      (payload: { x?: number; y?: number; z?: number; yaw?: number; s?: number; p?: number }) => {
        const room = rooms.get(currentRoomId);
        const player = room?.players.get(socket.id);
        if (
          !player ||
          typeof payload?.x !== 'number' ||
          typeof payload?.y !== 'number' ||
          typeof payload?.z !== 'number'
        ) {
          return;
        }
        player.budgie = {
          x: payload.x,
          y: payload.y,
          z: payload.z,
          yaw: typeof payload.yaw === 'number' ? payload.yaw : 0,
          s: typeof payload.s === 'number' ? payload.s : 0,
          ...(typeof payload.p === 'number' ? { p: payload.p } : {}),
        };
        socket.to(currentRoomId).emit('player:budgie', {
          id: socket.id,
          ...player.budgie,
        });
      }
    );

    socket.on('player:action', (payload: { type: 'place' | 'break' }) => {
      socket.to(currentRoomId).emit('player:action', {
        id: socket.id,
        type: payload?.type === 'break' ? 'break' : 'place',
      });
    });

    socket.on('world:hydrateBlocks', (blocks: BlockMutation[]) => {
      if (!Array.isArray(blocks) || blocks.length === 0) return;
      const room = getOrCreateRoom(currentRoomId);
      if (room.blockChanges.size > 0) return;
      for (const b of blocks.slice(0, 25000)) {
        if (
          typeof b?.x === 'number' &&
          typeof b?.y === 'number' &&
          typeof b?.z === 'number' &&
          typeof b?.blockId === 'number'
        ) {
          const ix = Math.floor(b.x);
          const iy = Math.floor(b.y);
          const iz = Math.floor(b.z);
          if (iy >= 1 && iy < CHUNK_HEIGHT) {
            const mutation = { x: ix, y: iy, z: iz, blockId: b.blockId };
            room.blockChanges.set(`${ix},${iy},${iz}`, mutation);
          }
        }
      }
      if (room.blockChanges.size > 0) {
        scheduleSaveRoom(currentRoomId);
        const list = Array.from(room.blockChanges.values());
        for (const m of list) {
          socket.to(currentRoomId).emit('block:updated', m);
        }
      }
    });

    socket.on('block:change', (payload: BlockMutation) => {
      if (
        typeof payload?.x !== 'number' ||
        typeof payload?.y !== 'number' ||
        typeof payload?.z !== 'number' ||
        typeof payload?.blockId !== 'number'
      ) {
        return;
      }

      const ix = Math.floor(payload.x);
      const iy = Math.floor(payload.y);
      const iz = Math.floor(payload.z);
      if (iy < 1 || iy >= CHUNK_HEIGHT) return;

      const room = getOrCreateRoom(currentRoomId);
      const key = `${ix},${iy},${iz}`;
      const mutation: BlockMutation = { x: ix, y: iy, z: iz, blockId: payload.blockId };
      room.blockChanges.set(key, mutation);
      scheduleSaveRoom(currentRoomId);

      socket.to(currentRoomId).emit('block:updated', mutation);
    });

    socket.on('container:update', (payload: { key?: string; items?: ContainerItem[] }) => {
      if (typeof payload?.key !== 'string' || !Array.isArray(payload.items)) return;
      const room = getOrCreateRoom(currentRoomId);
      const cleanItems = payload.items.slice(0, 18).map((item) => ({
        name: String(item?.name || 'Eşya').slice(0, 24),
        color: String(item?.color || '#38bdf8').slice(0, 16),
        ...(typeof item?.itemId === 'number' ? { itemId: item.itemId } : {}),
      }));
      room.containers.set(payload.key, cleanItems);
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('container:updated', {
        key: payload.key,
        items: cleanItems,
      });
    });

    socket.on('sign:update', (payload: { x?: number; y?: number; z?: number; text?: string }) => {
      if (
        typeof payload?.x !== 'number' ||
        typeof payload?.y !== 'number' ||
        typeof payload?.z !== 'number'
      ) {
        return;
      }
      const ix = Math.floor(payload.x);
      const iy = Math.floor(payload.y);
      const iz = Math.floor(payload.z);
      const cleanText = String(payload.text ?? '').slice(0, 120);
      const room = getOrCreateRoom(currentRoomId);
      const key = `${ix},${iy},${iz}`;
      if (cleanText.trim().length === 0) {
        room.signs.delete(key);
      } else {
        room.signs.set(key, cleanText);
      }
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('sign:updated', { x: ix, y: iy, z: iz, text: cleanText });
    });

    socket.on('frame:update', (payload: { x?: number; y?: number; z?: number; dataUrl?: string }) => {
      if (
        typeof payload?.x !== 'number' ||
        typeof payload?.y !== 'number' ||
        typeof payload?.z !== 'number'
      ) {
        return;
      }
      const ix = Math.floor(payload.x);
      const iy = Math.floor(payload.y);
      const iz = Math.floor(payload.z);
      const rawUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl : '';
      const validUrl =
        rawUrl.startsWith('data:image/') && rawUrl.length <= 95000 ? rawUrl : '';
      const room = getOrCreateRoom(currentRoomId);
      const key = `${ix},${iy},${iz}`;
      if (!validUrl) {
        room.frames.delete(key);
      } else {
        if (room.frames.size >= 48 && !room.frames.has(key)) {
          const oldest = room.frames.keys().next().value;
          if (oldest) room.frames.delete(oldest);
        }
        room.frames.set(key, validUrl);
      }
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('frame:updated', { x: ix, y: iy, z: iz, dataUrl: validUrl });
    });

    socket.on('easel:update', (payload: { x?: number; y?: number; z?: number; dataUrl?: string }) => {
      if (
        typeof payload?.x !== 'number' ||
        typeof payload?.y !== 'number' ||
        typeof payload?.z !== 'number'
      ) {
        return;
      }
      const ix = Math.floor(payload.x);
      const iy = Math.floor(payload.y);
      const iz = Math.floor(payload.z);
      const rawUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl : '';
      const validUrl =
        rawUrl.startsWith('data:image/') && rawUrl.length <= 95000 ? rawUrl : '';
      const room = getOrCreateRoom(currentRoomId);
      const key = `${ix},${iy},${iz}`;
      if (!validUrl) {
        room.easels.delete(key);
      } else {
        if (room.easels.size >= 48 && !room.easels.has(key)) {
          const oldest = room.easels.keys().next().value;
          if (oldest) room.easels.delete(oldest);
        }
        room.easels.set(key, validUrl);
      }
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('easel:updated', { x: ix, y: iy, z: iz, dataUrl: validUrl });
    });

    socket.on('mods:sync', (payload: { activeMods?: Record<string, boolean> }) => {
      const room = rooms.get(currentRoomId);
      if (!room || !payload?.activeMods) return;
      room.activeMods = { ...payload.activeMods };
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('mods:sync', { activeMods: room.activeMods });
    });

    socket.on('time:sync', (payload: { worldTime?: number; dayNightAuto?: boolean }) => {
      const room = rooms.get(currentRoomId);
      if (!room) return;
      if (typeof payload?.worldTime === 'number') {
        room.worldTime = payload.worldTime;
      }
      if (typeof payload?.dayNightAuto === 'boolean') {
        room.dayNightAuto = payload.dayNightAuto;
      }
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('time:sync', {
        worldTime: room.worldTime,
        dayNightAuto: room.dayNightAuto,
      });
    });

    socket.on('sleep:request', () => {
      const room = rooms.get(currentRoomId);
      if (!room) return;
      room.worldTime = 0.28;
      scheduleSaveRoom(currentRoomId);
      io.to(currentRoomId).emit('sleep:wake', { worldTime: 0.28 });
    });

    socket.on('vehicle:place', (payload: PlacedVehicleData) => {
      if (
        !payload ||
        typeof payload.id !== 'string' ||
        typeof payload.x !== 'number' ||
        typeof payload.y !== 'number' ||
        typeof payload.z !== 'number'
      ) {
        return;
      }
      const room = getOrCreateRoom(currentRoomId);
      if (room.vehicles.size >= 64 && !room.vehicles.has(payload.id)) return;
      const v: PlacedVehicleData = {
        id: payload.id.slice(0, 64),
        type: payload.type === 'rocket' || payload.type === 'hoverboard' ? payload.type : 'car',
        x: payload.x,
        y: payload.y,
        z: payload.z,
        yaw: typeof payload.yaw === 'number' ? payload.yaw : 0,
        color: typeof payload.color === 'string' ? payload.color.slice(0, 20) : undefined,
      };
      room.vehicles.set(v.id, v);
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('vehicle:placed', v);
    });

    socket.on('vehicle:update', (payload: PlacedVehicleData) => {
      if (
        !payload ||
        typeof payload.id !== 'string' ||
        typeof payload.x !== 'number' ||
        typeof payload.y !== 'number' ||
        typeof payload.z !== 'number'
      ) {
        return;
      }
      const room = rooms.get(currentRoomId);
      if (!room) return;
      const v: PlacedVehicleData = {
        id: payload.id.slice(0, 64),
        type: payload.type === 'rocket' || payload.type === 'hoverboard' ? payload.type : 'car',
        x: payload.x,
        y: payload.y,
        z: payload.z,
        yaw: typeof payload.yaw === 'number' ? payload.yaw : 0,
        color: typeof payload.color === 'string' ? payload.color.slice(0, 20) : undefined,
      };
      room.vehicles.set(v.id, v);
      scheduleSaveRoom(currentRoomId);
      socket.to(currentRoomId).emit('vehicle:updated', v);
    });

    socket.on('vehicle:remove', (payload: { id?: string }) => {
      if (!payload || typeof payload.id !== 'string') return;
      const room = rooms.get(currentRoomId);
      if (!room) return;
      if (room.vehicles.delete(payload.id)) {
        scheduleSaveRoom(currentRoomId);
        socket.to(currentRoomId).emit('vehicle:removed', { id: payload.id });
      }
    });

    socket.on('disconnect', () => {
      const room = rooms.get(currentRoomId);
      if (!room) return;
      if (room.players.delete(socket.id)) {
        if (room.hostId === socket.id) {
          const nextFirst = Array.from(room.players.keys())[0] || null;
          room.hostId = nextFirst;
          io.to(currentRoomId).emit('room:host', { hostId: nextFirst });
        }
        socket.to(currentRoomId).emit('player:left', { id: socket.id });
      }
      if (room.players.size === 0 && room.blockChanges.size === 0 && room.containers.size === 0) {
        rooms.delete(currentRoomId);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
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
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Voxel EduEngine multiplayer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

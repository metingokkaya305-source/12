import * as THREE from 'three';
import { PlayerPose } from './constants';
import { EventBus } from './EventBus';
import { AvatarAppearance, RemotePlayerAvatar, RemotePlayerData } from './RemotePlayer';
import { RivalChatMessage } from './RivalBots';
import { TextureAtlas } from './TextureAtlas';
import { World } from './World';
import { VoxelWorldSnapshot } from './WorldSnapshot';

export type PeerLiveConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';
export type PeerLiveRole = 'none' | 'host' | 'guest';

export interface PeerLivePeerInfo {
  id: string;
  name: string;
  color: string;
  appearance?: AvatarAppearance;
  socketId?: string | null;
}

export interface PeerLiveStatusPayload {
  status: PeerLiveConnectionStatus;
  role: PeerLiveRole;
  roomCode: string;
  selfPeerId: string | null;
  peers: PeerLivePeerInfo[];
  error: string | null;
}

export interface LocalPlayerSnapshotProvider {
  getLocalPlayerData: () => RemotePlayerData & { socketId?: string | null };
  hasSocketRemotePlayer: (socketId?: string | null) => boolean;
}

type PeerJsDataConnection = {
  peer: string;
  open: boolean;
  send: (data: unknown) => void;
  close: () => void;
  on: (event: string, cb: (...args: any[]) => void) => void;
};

type PeerJsInstance = {
  id: string;
  destroyed: boolean;
  disconnected: boolean;
  connect: (id: string, opts?: Record<string, unknown>) => PeerJsDataConnection;
  destroy: () => void;
  on: (event: string, cb: (...args: any[]) => void) => void;
};

const PEER_PREFIX = 'voxel-edu-live-v1-';
const PEERJS_CDN_URLS = [
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
];

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

export function generateFourDigitRoomCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

let peerLoadPromise: Promise<any> | null = null;

function ensurePeerJsLoaded(): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Tarayıcı ortamı gerekli'));
  }
  const existing = (window as any).Peer;
  if (typeof existing === 'function') {
    return Promise.resolve(existing);
  }
  if (peerLoadPromise) return peerLoadPromise;

  peerLoadPromise = new Promise((resolve, reject) => {
    const loadFromUrl = (idx: number) => {
      if ((window as any).Peer) {
        resolve((window as any).Peer);
        return;
      }
      if (idx >= PEERJS_CDN_URLS.length) {
        peerLoadPromise = null;
        reject(new Error('PeerJS CDN yüklenemedi. İnternet bağlantını kontrol et.'));
        return;
      }
      const script = document.createElement('script');
      script.src = PEERJS_CDN_URLS[idx];
      script.async = true;
      script.onload = () => {
        if (typeof (window as any).Peer === 'function') {
          resolve((window as any).Peer);
        } else {
          loadFromUrl(idx + 1);
        }
      };
      script.onerror = () => {
        script.remove();
        loadFromUrl(idx + 1);
      };
      document.head.appendChild(script);
    };

    // Wait briefly in case deferred script in index.html is still finishing
    window.setTimeout(() => {
      if (typeof (window as any).Peer === 'function') {
        resolve((window as any).Peer);
      } else {
        loadFromUrl(0);
      }
    }, 150);
  });

  return peerLoadPromise;
}

interface RemoteLiveRecord {
  data: RemotePlayerData;
  socketId?: string | null;
  avatar?: RemotePlayerAvatar;
}

export class PeerLiveManager {
  private eventBus: EventBus;
  private world: World;
  private scene: THREE.Scene;
  private atlas?: TextureAtlas;
  private localProvider: LocalPlayerSnapshotProvider;

  private peer: PeerJsInstance | null = null;
  private connections = new Map<string, PeerJsDataConnection>();
  private remotePeers = new Map<string, RemoteLiveRecord>();
  private seenChatIds = new Set<string>();
  private seenWorldSyncIds = new Set<string>();
  private incomingWorldSyncs = new Map<
    string,
    { totalChunks: number; senderName: string; chunks: string[]; received: number }
  >();

  public status: PeerLiveConnectionStatus = 'idle';
  public role: PeerLiveRole = 'none';
  public roomCode = '';
  public selfPeerId: string | null = null;
  public error: string | null = null;

  private connectTimer: number | null = null;
  private lastMoveSentAt = 0;
  private lastMovingState = false;
  private lastPoseState: PlayerPose = 'stand';
  private disposed = false;

  constructor(
    eventBus: EventBus,
    world: World,
    scene: THREE.Scene,
    atlas: TextureAtlas | undefined,
    localProvider: LocalPlayerSnapshotProvider
  ) {
    this.eventBus = eventBus;
    this.world = world;
    this.scene = scene;
    this.atlas = atlas;
    this.localProvider = localProvider;
  }

  public getStatusPayload(): PeerLiveStatusPayload {
    const peers: PeerLivePeerInfo[] = [];
    for (const [id, rec] of this.remotePeers.entries()) {
      peers.push({
        id,
        name: rec.data.name,
        color: rec.data.color,
        appearance: rec.data.appearance,
        socketId: rec.socketId,
      });
    }
    return {
      status: this.status,
      role: this.role,
      roomCode: this.roomCode,
      selfPeerId: this.selfPeerId,
      peers,
      error: this.error,
    };
  }

  private _emitStatus(): void {
    this.eventBus.emit<PeerLiveStatusPayload>('p2p:status', this.getStatusPayload());
  }

  private _emitSystemNotice(text: string): void {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const id = `p2p-sys-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    this.seenChatIds.add(id);
    this.eventBus.emit<RivalChatMessage>('rivalChat:message', {
      id,
      sender: 'Canlı Oda',
      color: '#34d399',
      text,
      isPlayer: false,
      timeStr,
      kind: 'system',
    });
  }

  public async createRoom(preferredCode?: string): Promise<void> {
    if (this.disposed) return;
    this.leaveRoom(false);

    const cleanPreferred = (preferredCode || '').replace(/\D/g, '').slice(0, 4);
    let activeCode = cleanPreferred.length === 4 ? cleanPreferred : generateFourDigitRoomCode();

    this.status = 'connecting';
    this.role = 'host';
    this.roomCode = activeCode;
    this.error = null;
    this._emitStatus();

    let PeerCtor: any;
    try {
      PeerCtor = await ensurePeerJsLoaded();
    } catch (err: any) {
      this.status = 'error';
      this.role = 'none';
      this.error = err?.message || 'PeerJS yüklenemedi.';
      this._emitStatus();
      return;
    }

    if (this.disposed) return;

    const tryHostWithCode = (code: string, attempt: number) => {
      if (this.disposed || this.role !== 'host') return;
      this.roomCode = code;
      this._emitStatus();

      const peerId = `${PEER_PREFIX}${code}`;
      const peer: PeerJsInstance = new PeerCtor(peerId, {
        debug: 0,
        config: { iceServers: ICE_SERVERS },
      });
      this.peer = peer;

      peer.on('open', (id: string) => {
        if (this.peer !== peer) return;
        this.selfPeerId = id;
        this.status = 'connected';
        this.error = null;
        this._emitStatus();
        this.eventBus.emit('ui:toast', `Canlı Oda kuruldu! Oda Kodu: ${code}`);
        this._emitSystemNotice(`Canlı Oda kuruldu! Oda Kodu: ${code}. Arkadaşın bu kodu girerek katılabilir.`);
      });

      peer.on('connection', (conn: PeerJsDataConnection) => {
        if (this.peer !== peer) return;
        this._setupConnection(conn, true);
      });

      peer.on('error', (err: any) => {
        if (this.peer !== peer) return;
        const errType = err?.type || '';
        if (errType === 'unavailable-id' && attempt < 4) {
          try {
            peer.destroy();
          } catch {
            // ignore
          }
          const nextCode = generateFourDigitRoomCode();
          tryHostWithCode(nextCode, attempt + 1);
          return;
        }
        this.status = 'error';
        this.error =
          errType === 'unavailable-id'
            ? 'Bu oda kodu şu an kullanımda. Yeni kod ile tekrar dene.'
            : err?.message || 'Canlı Oda bağlantısı kurulamadı.';
        this._emitStatus();
      });

      peer.on('disconnected', () => {
        if (this.peer !== peer || this.disposed) return;
        // PeerJS signaling disconnected; active WebRTC DataChannels keep working
      });
    };

    tryHostWithCode(activeCode, 0);
  }

  public async joinRoom(rawCode: string): Promise<void> {
    if (this.disposed) return;
    const cleanCode = rawCode.replace(/\D/g, '').slice(0, 4);
    if (cleanCode.length !== 4) {
      this.status = 'error';
      this.error = 'Lütfen 4 haneli geçerli bir oda kodu gir.';
      this._emitStatus();
      return;
    }

    this.leaveRoom(false);
    this.status = 'connecting';
    this.role = 'guest';
    this.roomCode = cleanCode;
    this.error = null;
    this._emitStatus();

    let PeerCtor: any;
    try {
      PeerCtor = await ensurePeerJsLoaded();
    } catch (err: any) {
      this.status = 'error';
      this.role = 'none';
      this.error = err?.message || 'PeerJS yüklenemedi.';
      this._emitStatus();
      return;
    }

    if (this.disposed) return;

    const guestId = `voxel-edu-g-${cleanCode}-${Math.random().toString(36).slice(2, 7)}`;
    const peer: PeerJsInstance = new PeerCtor(guestId, {
      debug: 0,
      config: { iceServers: ICE_SERVERS },
    });
    this.peer = peer;

    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
    }
    this.connectTimer = window.setTimeout(() => {
      if (this.peer === peer && this.status === 'connecting') {
        this.leaveRoom(false);
        this.status = 'error';
        this.error = `${cleanCode} kodlu odaya ulaşılamadı. Kodun doğru ve odanın açık olduğundan emin ol.`;
        this._emitStatus();
      }
    }, 12000);

    peer.on('open', (id: string) => {
      if (this.peer !== peer) return;
      this.selfPeerId = id;
      const targetHostId = `${PEER_PREFIX}${cleanCode}`;
      const conn = peer.connect(targetHostId, { reliable: true });
      this._setupConnection(conn, false);
    });

    peer.on('error', (err: any) => {
      if (this.peer !== peer) return;
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      const errType = err?.type || '';
      this.status = 'error';
      this.error =
        errType === 'peer-unavailable'
          ? `${cleanCode} kodlu aktif bir oda bulunamadı.`
          : err?.message || 'Odaya bağlanırken bir hata oluştu.';
      this._emitStatus();
    });
  }

  private _setupConnection(conn: PeerJsDataConnection, asHost: boolean): void {
    const remotePeerId = conn.peer;

    conn.on('open', () => {
      this.connections.set(remotePeerId, conn);
      if (!asHost) {
        if (this.connectTimer !== null) {
          window.clearTimeout(this.connectTimer);
          this.connectTimer = null;
        }
        this.status = 'connected';
        this.error = null;
        this._emitStatus();
        const local = this.localProvider.getLocalPlayerData();
        conn.send({
          t: 'hello',
          player: { ...local, id: this.selfPeerId || remotePeerId },
          socketId: local.socketId || null,
        });
        this.eventBus.emit('ui:toast', `${this.roomCode} kodlu Canlı Odaya bağlanıldı!`);
        this._emitSystemNotice(`${this.roomCode} kodlu Canlı Odaya bağlanıldı!`);
      }
    });

    conn.on('data', (raw: any) => {
      if (!raw || typeof raw !== 'object') return;
      this._handleIncomingPacket(conn, raw, asHost);
    });

    const handleClose = () => {
      if (this.connections.get(remotePeerId) !== conn) return;
      this.connections.delete(remotePeerId);
      const removed = this.remotePeers.get(remotePeerId);
      if (removed) {
        if (removed.avatar) {
          removed.avatar.dispose(this.scene);
        }
        this.remotePeers.delete(remotePeerId);
        this._emitSystemNotice(`${removed.data.name} Canlı Odadan ayrıldı.`);
        this.eventBus.emit('ui:toast', `${removed.data.name} Canlı Odadan ayrıldı`);
      }

      if (asHost) {
        this._broadcastExcept(remotePeerId, { t: 'peer:leave', id: remotePeerId });
      } else if (this.status === 'connected') {
        // Host disconnected
        this._clearRemoteAvatars();
        this.status = 'error';
        this.role = 'none';
        this.error = 'Oda kurucusu bağlantıyı sonlandırdı.';
        this.eventBus.emit('ui:toast', 'Canlı Oda bağlantısı kapandı');
      }
      this._emitStatus();
    };

    conn.on('close', handleClose);
    conn.on('error', handleClose);
  }

  private _handleIncomingPacket(conn: PeerJsDataConnection, msg: any, asHost: boolean): void {
    const senderConnId = conn.peer;

    switch (msg.t) {
      case 'hello': {
        if (!asHost || !msg.player) return;
        const playerData: RemotePlayerData = {
          ...msg.player,
          id: senderConnId,
        };
        this._upsertRemotePeer(senderConnId, playerData, msg.socketId ?? null);

        // Send welcome back to the joining guest with host + all existing guests
        const local = this.localProvider.getLocalPlayerData();
        const peersList: Array<{ player: RemotePlayerData; socketId?: string | null }> = [
          {
            player: { ...local, id: this.selfPeerId || 'host' },
            socketId: local.socketId ?? null,
          },
        ];
        for (const [id, rec] of this.remotePeers.entries()) {
          if (id === senderConnId) continue;
          peersList.push({
            player: { ...rec.data, id },
            socketId: rec.socketId ?? null,
          });
        }
        try {
          conn.send({
            t: 'welcome',
            peers: peersList,
          });
        } catch {
          // ignore
        }

        // Notify other guests
        this._broadcastExcept(senderConnId, {
          t: 'peer:join',
          player: playerData,
          socketId: msg.socketId ?? null,
        });

        this.eventBus.emit('ui:toast', `${playerData.name} Canlı Odaya katıldı!`);
        this._emitSystemNotice(`${playerData.name} Canlı Odaya katıldı!`);
        this._emitStatus();
        break;
      }

      case 'welcome': {
        if (asHost || !Array.isArray(msg.peers)) return;
        for (const entry of msg.peers) {
          if (!entry?.player?.id || entry.player.id === this.selfPeerId) continue;
          this._upsertRemotePeer(entry.player.id, entry.player, entry.socketId ?? null);
        }
        this._emitStatus();
        break;
      }

      case 'peer:join': {
        if (asHost || !msg.player?.id || msg.player.id === this.selfPeerId) return;
        this._upsertRemotePeer(msg.player.id, msg.player, msg.socketId ?? null);
        this.eventBus.emit('ui:toast', `${msg.player.name} Canlı Odaya katıldı!`);
        this._emitSystemNotice(`${msg.player.name} Canlı Odaya katıldı!`);
        this._emitStatus();
        break;
      }

      case 'peer:leave': {
        if (asHost || typeof msg.id !== 'string') return;
        const rec = this.remotePeers.get(msg.id);
        if (rec) {
          if (rec.avatar) rec.avatar.dispose(this.scene);
          this.remotePeers.delete(msg.id);
          this._emitSystemNotice(`${rec.data.name} Canlı Odadan ayrıldı.`);
          this._emitStatus();
        }
        break;
      }

      case 'move': {
        const targetId = asHost ? senderConnId : msg.from || senderConnId;
        if (!targetId || targetId === this.selfPeerId) return;
        const rec = this.remotePeers.get(targetId);
        if (rec) {
          Object.assign(rec.data, {
            x: msg.x,
            y: msg.y,
            z: msg.z,
            yaw: msg.yaw,
            pitch: msg.pitch,
            isMoving: Boolean(msg.isMoving),
            pose: msg.pose,
            heldItemId: msg.heldItemId,
            isMermaidTransformed: msg.isMermaidTransformed,
            astronautHelmetOn: msg.astronautHelmetOn,
            mermaidCrownOn: msg.mermaidCrownOn,
            parachuteActive: msg.parachuteActive,
            ridingVehicleType: msg.ridingVehicleType,
          });
          this._ensureAvatarState(targetId, rec);
          rec.avatar?.setTarget(rec.data);
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, { ...msg, from: senderConnId });
        }
        break;
      }

      case 'profile': {
        const targetId = asHost ? senderConnId : msg.from || senderConnId;
        if (!targetId || targetId === this.selfPeerId) return;
        const rec = this.remotePeers.get(targetId);
        if (rec) {
          rec.data.name = msg.name || rec.data.name;
          rec.data.color = msg.color || rec.data.color;
          if (msg.appearance) rec.data.appearance = msg.appearance;
          rec.avatar?.updateProfile(rec.data.name, rec.data.color, rec.data.appearance);
          this._emitStatus();
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, { ...msg, from: senderConnId });
        }
        break;
      }

      case 'action': {
        const targetId = asHost ? senderConnId : msg.from || senderConnId;
        if (!targetId || targetId === this.selfPeerId) return;
        const rec = this.remotePeers.get(targetId);
        rec?.avatar?.triggerSwing();
        if (asHost) {
          this._broadcastExcept(senderConnId, { ...msg, from: senderConnId });
        }
        break;
      }

      case 'heldItem': {
        const targetId = asHost ? senderConnId : msg.from || senderConnId;
        if (!targetId || targetId === this.selfPeerId) return;
        const rec = this.remotePeers.get(targetId);
        if (rec && typeof msg.heldItemId === 'number') {
          rec.data.heldItemId = msg.heldItemId;
          rec.avatar?.updateHeldItem(msg.heldItemId);
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, { ...msg, from: senderConnId });
        }
        break;
      }

      case 'block': {
        if (
          typeof msg.x === 'number' &&
          typeof msg.y === 'number' &&
          typeof msg.z === 'number' &&
          typeof msg.blockId === 'number'
        ) {
          // Apply block change cleanly without touching existing world saves or triggering re-emit
          this.world.setBlock(msg.x, msg.y, msg.z, msg.blockId, true, true);
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        break;
      }

      case 'sign': {
        if (
          typeof msg.x === 'number' &&
          typeof msg.y === 'number' &&
          typeof msg.z === 'number' &&
          typeof msg.text === 'string'
        ) {
          this.world.setSignText(msg.x, msg.y, msg.z, msg.text, true);
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        break;
      }

      case 'chat': {
        if (typeof msg.id === 'string' && !this.seenChatIds.has(msg.id)) {
          this.seenChatIds.add(msg.id);
          if (this.seenChatIds.size > 300) {
            const first = this.seenChatIds.values().next().value;
            if (first) this.seenChatIds.delete(first);
          }
          const chatMsg: RivalChatMessage = {
            id: msg.id,
            sender: String(msg.sender || 'Arkadaş').slice(0, 24),
            color: String(msg.color || '#38bdf8'),
            text: String(msg.text || '').slice(0, 120),
            tagTarget: typeof msg.tagTarget === 'string' ? msg.tagTarget : undefined,
            isPlayer: false,
            timeStr: String(msg.timeStr || ''),
            kind: 'chat',
          };
          this.eventBus.emit<RivalChatMessage>('rivalChat:message', chatMsg);
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        break;
      }

      case 'world:sync:start': {
        if (
          typeof msg.syncId !== 'string' ||
          typeof msg.totalChunks !== 'number' ||
          msg.totalChunks < 1 ||
          msg.totalChunks > 2000 ||
          this.seenWorldSyncIds.has(msg.syncId)
        ) {
          return;
        }
        this.incomingWorldSyncs.set(msg.syncId, {
          totalChunks: msg.totalChunks,
          senderName: String(msg.senderName || 'Arkadaş'),
          chunks: new Array<string>(msg.totalChunks),
          received: 0,
        });
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        break;
      }

      case 'world:sync:chunk': {
        if (
          typeof msg.syncId !== 'string' ||
          typeof msg.idx !== 'number' ||
          typeof msg.data !== 'string'
        ) {
          return;
        }
        const buf = this.incomingWorldSyncs.get(msg.syncId);
        if (buf && msg.idx >= 0 && msg.idx < buf.totalChunks) {
          if (buf.chunks[msg.idx] === undefined) {
            buf.received += 1;
          }
          buf.chunks[msg.idx] = msg.data;
        }
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        break;
      }

      case 'world:sync:end': {
        if (typeof msg.syncId !== 'string') return;
        const buf = this.incomingWorldSyncs.get(msg.syncId);
        if (asHost) {
          this._broadcastExcept(senderConnId, msg);
        }
        if (!buf) return;
        this.incomingWorldSyncs.delete(msg.syncId);
        if (this.seenWorldSyncIds.has(msg.syncId)) return;
        this.seenWorldSyncIds.add(msg.syncId);
        if (buf.received === buf.totalChunks) {
          try {
            const parsed = JSON.parse(buf.chunks.join('')) as VoxelWorldSnapshot;
            this.eventBus.emit('world:snapshot:received', {
              snapshot: parsed,
              senderName: buf.senderName,
            });
            this._emitSystemNotice(`${buf.senderName} yeni dünya verisini Canlı Odaya yükledi!`);
          } catch {
            this.eventBus.emit('ui:toast', 'Alınan dünya paketi çözümlenemedi.');
          }
        }
        break;
      }
    }
  }

  private _upsertRemotePeer(peerId: string, playerData: RemotePlayerData, socketId: string | null): void {
    const existing = this.remotePeers.get(peerId);
    if (existing) {
      existing.data = { ...existing.data, ...playerData, id: peerId };
      existing.socketId = socketId ?? existing.socketId;
      this._ensureAvatarState(peerId, existing);
      existing.avatar?.setTarget(existing.data);
      existing.avatar?.updateProfile(existing.data.name, existing.data.color, existing.data.appearance);
      return;
    }

    const rec: RemoteLiveRecord = {
      data: { ...playerData, id: peerId },
      socketId,
    };
    this.remotePeers.set(peerId, rec);
    this._ensureAvatarState(peerId, rec);
  }

  private _ensureAvatarState(_peerId: string, rec: RemoteLiveRecord): void {
    const alreadyRenderedBySocket = this.localProvider.hasSocketRemotePlayer(rec.socketId);
    if (alreadyRenderedBySocket) {
      if (rec.avatar) {
        rec.avatar.dispose(this.scene);
        rec.avatar = undefined;
      }
      return;
    }

    if (!rec.avatar) {
      const avatar = new RemotePlayerAvatar(rec.data, this.atlas);
      this.scene.add(avatar.root);
      this.scene.add(avatar.droneRoot);
      this.scene.add(avatar.budgieRoot);
      rec.avatar = avatar;
    }
  }

  private _broadcast(packet: Record<string, unknown>): void {
    if (this.connections.size === 0) return;
    for (const conn of this.connections.values()) {
      if (conn.open) {
        try {
          conn.send(packet);
        } catch {
          // ignore transient send errors
        }
      }
    }
  }

  private _broadcastExcept(excludePeerId: string, packet: Record<string, unknown>): void {
    for (const [id, conn] of this.connections.entries()) {
      if (id === excludePeerId || !conn.open) continue;
      try {
        conn.send(packet);
      } catch {
        // ignore transient send errors
      }
    }
  }

  public broadcastMove(transform: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    isMoving: boolean;
    pose?: PlayerPose;
    heldItemId?: number;
    isMermaidTransformed?: boolean;
    astronautHelmetOn?: boolean;
    mermaidCrownOn?: boolean;
    parachuteActive?: boolean;
    ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
  }): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    const now = performance.now();
    const pose = transform.pose || 'stand';
    const stateChanged =
      transform.isMoving !== this.lastMovingState || pose !== this.lastPoseState;
    if (!stateChanged && now - this.lastMoveSentAt < 45) return;

    this.lastMoveSentAt = now;
    this.lastMovingState = transform.isMoving;
    this.lastPoseState = pose;

    this._broadcast({
      t: 'move',
      from: this.selfPeerId,
      ...transform,
    });
  }

  public broadcastBlockChange(x: number, y: number, z: number, blockId: number): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this._broadcast({ t: 'block', x, y, z, blockId });
  }

  public broadcastSignChange(x: number, y: number, z: number, text: string): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this._broadcast({ t: 'sign', x, y, z, text });
  }

  public broadcastAction(type: 'place' | 'break'): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this._broadcast({ t: 'action', from: this.selfPeerId, type });
  }

  public broadcastHeldItem(heldItemId: number): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this._broadcast({ t: 'heldItem', from: this.selfPeerId, heldItemId });
  }

  public broadcastProfile(name: string, color: string, appearance: AvatarAppearance): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this._broadcast({ t: 'profile', from: this.selfPeerId, name, color, appearance });
  }

  public broadcastChat(msg: RivalChatMessage): void {
    if (this.status !== 'connected' || this.connections.size === 0) return;
    this.seenChatIds.add(msg.id);
    this._broadcast({
      t: 'chat',
      id: msg.id,
      sender: msg.sender,
      color: msg.color,
      text: msg.text,
      tagTarget: msg.tagTarget,
      timeStr: msg.timeStr,
    });
  }

  public broadcastWorldSnapshot(snapshot: VoxelWorldSnapshot, senderName: string): number {
    if (this.status !== 'connected' || this.connections.size === 0) return 0;
    const json = JSON.stringify(snapshot);
    const CHUNK_LEN = 24000;
    const totalChunks = Math.max(1, Math.ceil(json.length / CHUNK_LEN));
    const syncId = `wsync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.seenWorldSyncIds.add(syncId);

    this._broadcast({
      t: 'world:sync:start',
      syncId,
      totalChunks,
      senderName,
    });
    for (let i = 0; i < totalChunks; i++) {
      this._broadcast({
        t: 'world:sync:chunk',
        syncId,
        idx: i,
        data: json.slice(i * CHUNK_LEN, (i + 1) * CHUNK_LEN),
      });
    }
    this._broadcast({
      t: 'world:sync:end',
      syncId,
    });

    let openCount = 0;
    for (const conn of this.connections.values()) {
      if (conn.open) openCount++;
    }
    return openCount;
  }

  public getExtraRemotePlayerCount(): number {
    let count = 0;
    for (const rec of this.remotePeers.values()) {
      if (!this.localProvider.hasSocketRemotePlayer(rec.socketId)) {
        count++;
      }
    }
    return count;
  }

  public getExtraRemotePlayerPositions(): Array<{
    id: string;
    name: string;
    color: string;
    x: number;
    z: number;
  }> {
    const res: Array<{ id: string; name: string; color: string; x: number; z: number }> = [];
    for (const [id, rec] of this.remotePeers.entries()) {
      if (this.localProvider.hasSocketRemotePlayer(rec.socketId)) continue;
      res.push({
        id: `p2p:${id}`,
        name: rec.data.name,
        color: rec.data.appearance?.shirtColor || rec.data.color || '#34d399',
        x: rec.avatar ? rec.avatar.currentPos.x : rec.data.x,
        z: rec.avatar ? rec.avatar.currentPos.z : rec.data.z,
      });
    }
    return res;
  }

  public update(dt: number): void {
    for (const [id, rec] of this.remotePeers.entries()) {
      this._ensureAvatarState(id, rec);
      rec.avatar?.update(dt);
    }
  }

  private _clearRemoteAvatars(): void {
    for (const rec of this.remotePeers.values()) {
      if (rec.avatar) {
        rec.avatar.dispose(this.scene);
      }
    }
    this.remotePeers.clear();
  }

  public leaveRoom(emitUpdate = true): void {
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    for (const conn of this.connections.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    this._clearRemoteAvatars();

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }

    const wasActive = this.status === 'connected' || this.status === 'connecting';
    this.status = 'idle';
    this.role = 'none';
    this.roomCode = '';
    this.selfPeerId = null;
    this.error = null;

    if (emitUpdate) {
      if (wasActive) {
        this.eventBus.emit('ui:toast', 'Canlı Odadan ayrıldın.');
      }
      this._emitStatus();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.leaveRoom(false);
  }
}

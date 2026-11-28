import { io, Socket } from 'socket.io-client';
import * as THREE from 'three';
import { BLOCKS, FRIDGE_FOOD_PRESETS, MermaidNecklaceColor, PlayerPose, STORAGE_ITEM_PRESETS } from './constants';
import { EventBus } from './EventBus';
import {
  AvatarAppearance,
  DEFAULT_APPEARANCE,
  RemotePlayerAvatar,
  RemotePlayerData,
} from './RemotePlayer';
import { TextureAtlas } from './TextureAtlas';
import { PlacedVehicleData } from './VehicleSystem';
import { BudgieState, decodeBudgieState, encodeBudgieState } from './VoxelBudgie';
import { World } from './World';

import { loadPlayerProfile, savePlayerProfile } from './StorageManager';

export type EducationTriggerType = 'ore' | 'ore_bonus' | 'trade' | 'harvest' | 'cook' | 'drone' | 'gate' | 'bonus';

export interface EducationGatePayload {
  subject: 'MATH' | 'ENGLISH';
  triggerType: EducationTriggerType;
  title: string;
  subtitle: string;
  coords: { x: number; y: number; z: number } | null;
}

export interface ContainerItem {
  name: string;
  color: string;
  itemId?: number;
}

export interface ContainerModalPayload {
  key: string;
  blockId: number;
  title: string;
  x: number;
  y: number;
  z: number;
  items: ContainerItem[];
}

export interface PcModalPayload {
  x: number;
  y: number;
  z: number;
}

export interface NetworkStatusPayload {
  connected: boolean;
  room: string;
  selfId: string | null;
  playerCount: number;
  peers: Array<{ id: string; name: string; color: string; appearance?: AvatarAppearance }>;
  micEnabled?: boolean;
  isSpeaking?: boolean;
}

export class NetworkManager {
  private eventBus: EventBus;
  private world: World;
  private scene: THREE.Scene;
  private atlas?: TextureAtlas;
  private socket: Socket | null = null;
  private remotePlayers = new Map<string, RemotePlayerAvatar>();
  private peerMeta = new Map<string, { id: string; name: string; color: string; appearance?: AvatarAppearance }>();
  private containers = new Map<string, ContainerItem[]>();
  private cleanups: Array<() => void> = [];

  public roomId = 'ana-dunya';
  public playerName = 'Oyuncu';
  public playerColor = '#38bdf8';
  public appearance: AvatarAppearance = { ...DEFAULT_APPEARANCE };
  public isOwner = false;
  public selfId: string | null = null;
  public connected = false;
  public currentHeldItemId: number = BLOCKS.SWORD_DIAMOND;

  private lastPlayerPos = { x: 2.5, y: 20, z: 2.5 };

  public micEnabled = false;
  public isSpeaking = false;
  private localStream: MediaStream | null = null;
  private peerConnections = new Map<string, RTCPeerConnection>();
  private droneChannels = new Map<string, RTCDataChannel>();
  private remoteAudioElements = new Map<string, HTMLAudioElement>();
  private remoteAnalysers = new Map<string, AnalyserNode>();
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micCheckTimer = 0;
  private lastSocketDroneSentAt = 0;
  private lastDroneBroadcastActive = false;
  private lastSocketBudgieSentAt = 0;
  private lastBudgieBroadcastState: BudgieState | null = null;
  private lastBudgieBroadcastPhrase = -1;

  constructor(eventBus: EventBus, world: World, scene: THREE.Scene, atlas?: TextureAtlas, initialHeldItemId?: number) {
    this.eventBus = eventBus;
    this.world = world;
    this.scene = scene;
    this.atlas = atlas;
    if (typeof initialHeldItemId === 'number') {
      this.currentHeldItemId = initialHeldItemId;
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = params.get('room');
      if (urlRoom) this.roomId = urlRoom.trim().slice(0, 32) || 'ana-dunya';

      const profile = loadPlayerProfile();
      this.playerName = profile.playerName;
      this.isOwner = profile.isOwner;
      this.appearance = profile.appearance;
      this.playerColor = profile.appearance.shirtColor;
    }

    this._loadLocalContainers();
    this._bindLocalEvents();
    this.connect();
  }

  private _containersStorageKey(): string {
    return `voxel_world_containers_${this.roomId || 'ana-dunya'}`;
  }

  private _loadLocalContainers(): void {
    this.containers.clear();
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(this._containersStorageKey());
      if (!raw) return;
      const obj = JSON.parse(raw) as Record<string, ContainerItem[]>;
      if (obj && typeof obj === 'object') {
        for (const [k, items] of Object.entries(obj)) {
          if (Array.isArray(items)) {
            this.containers.set(k, items);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  private _saveLocalContainers(): void {
    if (typeof window === 'undefined') return;
    try {
      const obj: Record<string, ContainerItem[]> = {};
      for (const [k, items] of this.containers.entries()) {
        obj[k] = items;
      }
      localStorage.setItem(this._containersStorageKey(), JSON.stringify(obj));
    } catch {
      // ignore
    }
  }

  connect(): void {
    if (this.socket) return;

    this.socket = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      this.connected = true;
      this.selfId = this.socket?.id ?? null;
      this.socket?.emit('player:join', {
        room: this.roomId,
        name: this.playerName,
        color: this.playerColor,
        appearance: this.appearance,
        x: this.lastPlayerPos.x,
        y: this.lastPlayerPos.y,
        z: this.lastPlayerPos.z,
        heldItemId: this.currentHeldItemId,
      });
      this._emitStatus();
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      this._clearRemoteAvatars();
      this._cleanupVoice();
      this.micEnabled = false;
      this.isSpeaking = false;
      this._emitStatus();
    });

    this.socket.on('voice:signal', async (data: { from: string; signal: any }) => {
      if (!data?.from || this._isSelf(data.from)) return;
      await this._handleVoiceSignal(data.from, data.signal);
    });

    this.socket.on(
      'world:init',
      (payload: {
        selfId: string;
        room: string;
        players: RemotePlayerData[];
        blocks: Array<{ x: number; y: number; z: number; blockId: number }>;
        containers?: Record<string, ContainerItem[]>;
        signs?: Record<string, string>;
        frames?: Record<string, string>;
        easels?: Record<string, string>;
        vehicles?: PlacedVehicleData[];
        worldSeed?: number;
        activeMods?: Record<string, boolean>;
        hostId?: string;
        worldTime?: number;
      }) => {
        this.selfId = payload.selfId;
        this.roomId = payload.room;
        if (typeof payload.worldSeed === 'number') {
          this.world.setWorldSeed(payload.worldSeed);
          if (this.world.chunks.size === 0) {
            this.world.updateChunksAround(this.lastPlayerPos.x, this.lastPlayerPos.z, 'core');
          }
        }
        if (payload.hostId) {
          this.eventBus.emit('room:host', { hostId: payload.hostId });
        }
        const serverHasMods = Boolean(payload.activeMods && Object.keys(payload.activeMods).length > 0);
        if (payload.hostId && payload.hostId === this.selfId && !serverHasMods) {
          this.eventBus.emit('mods:pushToServer');
        } else if (payload.activeMods) {
          this.eventBus.emit('mods:sync', payload.activeMods);
        }
        if (typeof payload.worldTime === 'number') {
          this.eventBus.emit('time:sync', { worldTime: payload.worldTime });
        }
        this._clearRemoteAvatars();

        for (const p of payload.players) {
          this.peerMeta.set(p.id, {
            id: p.id,
            name: p.name,
            color: p.color,
            appearance: p.appearance,
          });
          if (!this._isSelf(p.id)) {
            this._spawnOrUpdateRemotePlayer(p);
            if ((this.selfId || '') < p.id || this.micEnabled) {
              this._setupPeerConnection(p.id, true);
            }
          }
        }

        if (Array.isArray(payload.blocks) && payload.blocks.length > 0) {
          this.world.applyNetworkWorldBlocks(payload.blocks);
        } else if (this.world.getOverrideCount() > 0) {
          this.socket?.emit('world:hydrateBlocks', this.world.getSavedBlocksList());
        }

        if (payload.containers && Object.keys(payload.containers).length > 0) {
          for (const [k, items] of Object.entries(payload.containers)) {
            this.containers.set(k, items);
          }
          this._saveLocalContainers();
        }

        if (payload.signs && Object.keys(payload.signs).length > 0) {
          this.world.applyNetworkSigns(payload.signs);
        } else {
          const localSigns = this.world.getAllSigns();
          for (const [k, text] of Object.entries(localSigns)) {
            const parts = k.split(',');
            if (parts.length === 3) {
              this.socket?.emit('sign:update', {
                x: Number(parts[0]),
                y: Number(parts[1]),
                z: Number(parts[2]),
                text,
              });
            }
          }
        }

        if (payload.frames && Object.keys(payload.frames).length > 0) {
          this.world.applyNetworkFrames(payload.frames);
        } else {
          const localFrames = this.world.getAllFrames();
          for (const [k, dataUrl] of Object.entries(localFrames)) {
            const parts = k.split(',');
            if (parts.length === 3) {
              this.socket?.emit('frame:update', {
                x: Number(parts[0]),
                y: Number(parts[1]),
                z: Number(parts[2]),
                dataUrl,
              });
            }
          }
        }

        if (payload.easels && Object.keys(payload.easels).length > 0) {
          this.world.applyNetworkEasels(payload.easels);
        } else {
          const localEasels = this.world.getAllEasels();
          for (const [k, dataUrl] of Object.entries(localEasels)) {
            const parts = k.split(',');
            if (parts.length === 3) {
              this.socket?.emit('easel:update', {
                x: Number(parts[0]),
                y: Number(parts[1]),
                z: Number(parts[2]),
                dataUrl,
              });
            }
          }
        }

        if (Array.isArray(payload.vehicles) && payload.vehicles.length > 0) {
          this.eventBus.emit('vehicles:init', payload.vehicles);
        }

        this._emitStatus();
      }
    );

    this.socket.on('player:joined', (player: RemotePlayerData) => {
      this.peerMeta.set(player.id, {
        id: player.id,
        name: player.name,
        color: player.color,
        appearance: player.appearance,
      });
      if (!this._isSelf(player.id)) {
        this._spawnOrUpdateRemotePlayer(player);
        if ((this.selfId || '') < player.id || this.micEnabled) {
          this._setupPeerConnection(player.id, true);
        }
      }
      this._emitStatus();
    });

    this.socket.on('player:moved', (data: RemotePlayerData) => {
      if (data.id === this.selfId) return;
      const avatar = this.remotePlayers.get(data.id);
      if (avatar) {
        avatar.setTarget(data);
      } else {
        this._spawnOrUpdateRemotePlayer(data);
      }
    });

    this.socket.on(
      'player:profile',
      (data: { id: string; name: string; color: string; appearance?: AvatarAppearance }) => {
        this.peerMeta.set(data.id, data);
        if (data.id !== this.selfId) {
          this.remotePlayers.get(data.id)?.updateProfile(data.name, data.color, data.appearance);
        }
        this._emitStatus();
      }
    );

    this.socket.on('player:action', (data: { id: string; type: 'place' | 'break' }) => {
      if (data.id === this.selfId) return;
      this.remotePlayers.get(data.id)?.triggerSwing();
    });

    this.socket.on('player:heldItem', (data: { id: string; heldItemId: number }) => {
      if (data.id === this.selfId) return;
      this.remotePlayers.get(data.id)?.updateHeldItem(data.heldItemId);
    });

    this.socket.on(
      'player:drone',
      (data: { id: string; active: boolean; x?: number; y?: number; z?: number; yaw?: number }) => {
        if (data.id === this.selfId) return;
        this.remotePlayers
          .get(data.id)
          ?.setDroneState(Boolean(data.active), data.x, data.y, data.z, data.yaw);
      }
    );

    this.socket.on(
      'player:budgie',
      (data: { id: string; x: number; y: number; z: number; yaw: number; s: number; p?: number }) => {
        if (data.id === this.selfId) return;
        if (!this._canShowRemoteBudgieFor(data.id)) return;
        this.remotePlayers
          .get(data.id)
          ?.setBudgieState(decodeBudgieState(data.s), data.x, data.y, data.z, data.yaw, data.p);
      }
    );

    this.socket.on('player:left', (data: { id: string }) => {
      this.peerMeta.delete(data.id);
      const ch = this.droneChannels.get(data.id);
      if (ch) {
        try {
          ch.close();
        } catch {
          // ignore
        }
        this.droneChannels.delete(data.id);
      }
      const pc = this.peerConnections.get(data.id);
      if (pc) {
        pc.close();
        this.peerConnections.delete(data.id);
      }
      this.remoteAnalysers.delete(data.id);
      const audio = this.remoteAudioElements.get(data.id);
      if (audio) {
        audio.pause();
        audio.srcObject = null;
        audio.remove();
        this.remoteAudioElements.delete(data.id);
      }
      const avatar = this.remotePlayers.get(data.id);
      if (avatar) {
        avatar.dispose(this.scene);
        this.remotePlayers.delete(data.id);
      }
      this._emitStatus();
    });

    this.socket.on('block:updated', (data: { x: number; y: number; z: number; blockId: number }) => {
      this.world.setBlock(data.x, data.y, data.z, data.blockId, true, true);
    });

    this.socket.on('container:updated', (data: { key: string; items: ContainerItem[] }) => {
      this.containers.set(data.key, data.items);
      this._saveLocalContainers();
      this.eventBus.emit('container:sync', data);
    });

    this.socket.on('sign:updated', (data: { x: number; y: number; z: number; text: string }) => {
      this.world.setSignText(data.x, data.y, data.z, data.text, true);
    });

    this.socket.on('frame:updated', (data: { x: number; y: number; z: number; dataUrl: string }) => {
      this.world.setFramePhoto(data.x, data.y, data.z, data.dataUrl, true);
    });

    this.socket.on('easel:updated', (data: { x: number; y: number; z: number; dataUrl: string }) => {
      this.world.setEaselDrawing(data.x, data.y, data.z, data.dataUrl, true);
    });

    this.socket.on('mods:sync', (data: { activeMods: Record<string, boolean> }) => {
      this.eventBus.emit('mods:sync', data.activeMods);
    });

    this.socket.on('time:sync', (data: { worldTime: number; dayNightAuto?: boolean }) => {
      this.eventBus.emit('time:sync', data);
    });

    this.socket.on('sleep:wake', (data: { worldTime: number }) => {
      this.eventBus.emit('sleep:wake', data);
    });

    this.socket.on('room:host', (data: { hostId: string | null }) => {
      this.eventBus.emit('room:host', data);
    });

    this.socket.on('vehicle:placed', (v: PlacedVehicleData) => {
      this.eventBus.emit('vehicles:sync', v);
    });

    this.socket.on('vehicle:updated', (v: PlacedVehicleData) => {
      this.eventBus.emit('vehicles:sync', v);
    });

    this.socket.on('vehicle:removed', (data: { id: string }) => {
      if (data?.id) {
        this.eventBus.emit('vehicles:remove', data.id);
      }
    });
  }

  emitVehiclePlace(vehicle: PlacedVehicleData): void {
    if (this.socket?.connected) {
      this.socket.emit('vehicle:place', vehicle);
    }
  }

  emitVehicleUpdate(vehicle: PlacedVehicleData): void {
    if (this.socket?.connected) {
      this.socket.emit('vehicle:update', vehicle);
    }
  }

  emitVehicleRemove(id: string): void {
    if (this.socket?.connected) {
      this.socket.emit('vehicle:remove', { id });
    }
  }

  syncMods(activeMods: Record<string, boolean>): void {
    if (this.socket?.connected) {
      this.socket.emit('mods:sync', { activeMods });
    }
  }

  syncTime(worldTime: number, dayNightAuto: boolean): void {
    if (this.socket?.connected) {
      this.socket.emit('time:sync', { worldTime, dayNightAuto });
    }
  }

  requestSleep(): void {
    if (this.socket?.connected) {
      this.socket.emit('sleep:request');
    }
  }

  getContainerItems(key: string, blockId: number): ContainerItem[] {
    const existing = this.containers.get(key);
    if (existing) return existing;

    const isFridge = blockId === BLOCKS.FRIDGE || blockId === BLOCKS.FRIDGE_OPEN;
    const isChest = blockId === BLOCKS.CHEST;
    const defaults = isFridge
      ? FRIDGE_FOOD_PRESETS.slice(0, 6).map((f) => ({ ...f }))
      : isChest
      ? []
      : STORAGE_ITEM_PRESETS.slice(0, 3).map((s) => ({ ...s }));
    this.containers.set(key, defaults);
    this._saveLocalContainers();
    return this.containers.get(key)!;
  }

  updateContainerItems(key: string, items: ContainerItem[]): void {
    this.containers.set(key, items);
    this._saveLocalContainers();
    if (this.socket?.connected) {
      this.socket.emit('container:update', { key, items });
    }
  }

  getRemotePlayerCount(): number {
    return this.remotePlayers.size;
  }

  getRemotePlayerPositions(): Array<{ id: string; name: string; color: string; x: number; z: number }> {
    const res: Array<{ id: string; name: string; color: string; x: number; z: number }> = [];
    for (const [id, avatar] of this.remotePlayers.entries()) {
      const meta = this.peerMeta.get(id);
      res.push({
        id,
        name: meta?.name ?? 'Oyuncu',
        color: meta?.appearance?.shirtColor || meta?.color || '#f472b6',
        x: avatar.currentPos.x,
        z: avatar.currentPos.z,
      });
    }
    return res;
  }

  private _canShowRemoteBudgieFor(peerId: string, explicitName?: string): boolean {
    // Only 1 Cici Kuş in the entire game, belonging exclusively to Ezgi Ada
    if (this.playerName.toLowerCase().includes('ezgi')) return false;
    const peerName = (explicitName ?? this.peerMeta.get(peerId)?.name ?? '').toLowerCase();
    return peerName.includes('ezgi');
  }

  private _spawnOrUpdateRemotePlayer(data: RemotePlayerData): void {
    const safeData = this._canShowRemoteBudgieFor(data.id, data.name)
      ? data
      : { ...data, budgie: undefined };
    const existing = this.remotePlayers.get(safeData.id);
    if (existing) {
      existing.setTarget(safeData);
      existing.updateProfile(safeData.name, safeData.color, safeData.appearance);
      return;
    }
    const avatar = new RemotePlayerAvatar(safeData, this.atlas);
    this.scene.add(avatar.root);
    this.scene.add(avatar.droneRoot);
    this.scene.add(avatar.budgieRoot);
    this.remotePlayers.set(safeData.id, avatar);
  }

  private _clearRemoteAvatars(): void {
    for (const avatar of this.remotePlayers.values()) {
      avatar.dispose(this.scene);
    }
    this.remotePlayers.clear();
    this.peerMeta.clear();
  }

  private _emitStatus(): void {
    this.eventBus.emit<NetworkStatusPayload>('network:status', {
      connected: this.connected,
      room: this.roomId,
      selfId: this.selfId,
      playerCount: Math.max(1, this.peerMeta.size),
      peers: Array.from(this.peerMeta.values()),
      micEnabled: this.micEnabled,
      isSpeaking: this.isSpeaking,
    });
  }

  private _bindLocalEvents(): void {
    this.cleanups.push(
      this.eventBus.on<{
        x: number;
        y: number;
        z: number;
        yaw: number;
        pitch: number;
        isMoving: boolean;
        swimSpeed?: number;
        pose?: PlayerPose;
        isMermaidTransformed?: boolean;
        astronautHelmetOn?: boolean;
        mermaidNecklaceOn?: boolean;
        mermaidNecklaceColor?: MermaidNecklaceColor;
        parachuteActive?: boolean;
        ridingVehicleType?: 'none' | 'car' | 'hoverboard' | 'rocket';
      }>('player:move', (transform) => {
        this.lastPlayerPos.x = transform.x;
        this.lastPlayerPos.y = transform.y;
        this.lastPlayerPos.z = transform.z;
        if (this.socket?.connected) {
          this.socket.emit('player:move', transform);
        }
      }),
      this.eventBus.on<{ x: number; y: number; z: number; blockId: number }>('block:change', (change) => {
        if (this.socket?.connected) {
          this.socket.emit('block:change', change);
        }
      }),
      this.eventBus.on<{ x: number; y: number; z: number; text: string }>('sign:change', (data) => {
        if (this.socket?.connected) {
          this.socket.emit('sign:update', data);
        }
      }),
      this.eventBus.on<{ x: number; y: number; z: number; dataUrl: string }>('frame:change', (data) => {
        if (this.socket?.connected) {
          this.socket.emit('frame:update', data);
        }
      }),
      this.eventBus.on<{ x: number; y: number; z: number; dataUrl: string }>('easel:change', (data) => {
        if (this.socket?.connected) {
          this.socket.emit('easel:update', data);
        }
      })
    );
  }

  emitAction(type: 'place' | 'break'): void {
    if (this.socket?.connected) {
      this.socket.emit('player:action', { type });
    }
  }

  updateHeldItem(blockId: number): void {
    this.currentHeldItemId = blockId;
    if (this.socket?.connected) {
      this.socket.emit('player:heldItem', { heldItemId: blockId });
    }
  }

  emitDroneState(active: boolean, x: number, y: number, z: number, yaw: number): void {
    const payload = JSON.stringify({ t: 'drone', active, x, y, z, yaw });
    for (const ch of this.droneChannels.values()) {
      if (ch.readyState === 'open') {
        try {
          ch.send(payload);
        } catch {
          // ignore transient datachannel errors
        }
      }
    }

    const now = performance.now();
    const stateChanged = active !== this.lastDroneBroadcastActive;
    if (this.socket?.connected && (stateChanged || !active || now - this.lastSocketDroneSentAt >= 90)) {
      this.lastSocketDroneSentAt = now;
      this.lastDroneBroadcastActive = active;
      this.socket.emit('player:drone', { active, x, y, z, yaw });
    }
  }

  emitBudgieState(
    state: BudgieState,
    x: number,
    y: number,
    z: number,
    yaw: number,
    phraseIdx = -1
  ): void {
    const s = encodeBudgieState(state);
    const rx = Math.round(x * 100) / 100;
    const ry = Math.round(y * 100) / 100;
    const rz = Math.round(z * 100) / 100;
    const ryaw = Math.round(yaw * 100) / 100;

    // Lightweight WebRTC DataChannel packet
    const packetObj: { t: 'b'; x: number; y: number; z: number; yw: number; s: number; p?: number } = {
      t: 'b',
      x: rx,
      y: ry,
      z: rz,
      yw: ryaw,
      s,
    };
    if (phraseIdx >= 0) {
      packetObj.p = phraseIdx;
    }
    const payload = JSON.stringify(packetObj);

    let openWebRtcCount = 0;
    for (const ch of this.droneChannels.values()) {
      if (ch.readyState === 'open') {
        openWebRtcCount++;
        try {
          ch.send(payload);
        } catch {
          // ignore transient datachannel errors
        }
      }
    }

    const now = performance.now();
    const stateChanged = state !== this.lastBudgieBroadcastState;
    const phraseChanged = phraseIdx >= 0 && phraseIdx !== this.lastBudgieBroadcastPhrase;
    const peerCount = Math.max(0, this.remotePlayers.size);
    const missingWebRtc = peerCount > 0 && openWebRtcCount < peerCount;

    // Socket fallback for initial sync / peers without open WebRTC DataChannel yet
    if (
      this.socket?.connected &&
      (stateChanged || phraseChanged || (missingWebRtc && now - this.lastSocketBudgieSentAt >= 110) || now - this.lastSocketBudgieSentAt >= 800)
    ) {
      this.lastSocketBudgieSentAt = now;
      this.lastBudgieBroadcastState = state;
      if (phraseIdx >= 0) this.lastBudgieBroadcastPhrase = phraseIdx;
      this.socket.emit('player:budgie', {
        x: rx,
        y: ry,
        z: rz,
        yaw: ryaw,
        s,
        ...(phraseIdx >= 0 ? { p: phraseIdx } : {}),
      });
    }
  }

  updateProfile(name: string, appearance: AvatarAppearance): void {
    const cleanName = name.trim().slice(0, 20) || this.playerName;
    this.playerName = cleanName;
    this.appearance = { ...appearance };
    this.playerColor = appearance.shirtColor;

    const existing = loadPlayerProfile();
    savePlayerProfile({
      playerId: existing.playerId,
      playerName: cleanName,
      isOwner: this.isOwner || existing.isOwner,
      appearance: this.appearance,
    });
    if (this.socket?.connected) {
      this.socket.emit('player:updateProfile', {
        name: cleanName,
        color: this.playerColor,
        appearance: this.appearance,
      });
    }
  }

  joinRoom(roomId: string): void {
    const cleanRoom = roomId.trim().slice(0, 32) || 'ana-dunya';
    if (cleanRoom === this.roomId && this.connected) return;
    this.roomId = cleanRoom;
    this.world.loadSavedOverrides(this.roomId);
    this.world.clearAllChunks();
    this.world.updateChunksAround(this.lastPlayerPos.x, this.lastPlayerPos.z, 'core');
    this._loadLocalContainers();
    if (this.socket?.connected) {
      this.socket.emit('player:join', {
        room: this.roomId,
        name: this.playerName,
        color: this.playerColor,
        appearance: this.appearance,
        x: this.lastPlayerPos.x,
        y: this.lastPlayerPos.y,
        z: this.lastPlayerPos.z,
        heldItemId: this.currentHeldItemId,
      });
    }
  }

  async toggleMicrophone(): Promise<boolean> {
    if (this.micEnabled) {
      this._cleanupVoice(false);
      this.micEnabled = false;
      this.isSpeaking = false;
      this.eventBus.emit('ui:toast', 'Mikrofon kapatıldı');
      this._emitStatus();
      return false;
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        this.eventBus.emit('ui:toast', 'Tarayıcınız mikrofonu desteklemiyor');
        return false;
      }
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        this.audioContext = new AudioCtx();
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume().catch(() => {});
        }
        const source = this.audioContext.createMediaStreamSource(this.localStream);
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        // Microphone source connects ONLY to AnalyserNode for volume detection.
        // Strictly NEVER connected to audioContext.destination so user never hears local echo.
        source.connect(this.analyser);
      } catch {
        // optional analyser
      }

      this.micEnabled = true;
      this.eventBus.emit('ui:toast', 'Mikrofon açıldı · Sesli Bağlantı aktif');
      this._emitStatus();

      for (const [peerId, pc] of this.peerConnections.entries()) {
        if (this._isSelf(peerId)) continue;
        if (this.localStream) {
          const existingTrackIds = new Set(pc.getSenders().map((s) => s.track?.id).filter(Boolean));
          for (const track of this.localStream.getTracks()) {
            if (!existingTrackIds.has(track.id)) {
              pc.addTrack(track, this.localStream);
            }
          }
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              if (this.socket?.connected && pc.localDescription) {
                this.socket.emit('voice:signal', {
                  to: peerId,
                  signal: pc.localDescription,
                });
              }
            })
            .catch(() => {});
        }
      }

      for (const peerId of this.peerMeta.keys()) {
        if (!this._isSelf(peerId) && !this.peerConnections.has(peerId)) {
          this._setupPeerConnection(peerId, true);
        }
      }
      return true;
    } catch {
      this.micEnabled = false;
      this.isSpeaking = false;
      this.eventBus.emit('ui:toast', 'Mikrofon izni reddedildi veya cihaz bulunamadı');
      this._emitStatus();
      return false;
    }
  }

  private _cleanupVoice(closePeers = true): void {
    if (this.localStream) {
      const localTrackIds = new Set(this.localStream.getTracks().map((t) => t.id));
      for (const pc of this.peerConnections.values()) {
        for (const sender of pc.getSenders()) {
          if (sender.track && localTrackIds.has(sender.track.id)) {
            try {
              pc.removeTrack(sender);
            } catch {
              // ignore
            }
          }
        }
      }
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
    if (closePeers) {
      for (const ch of this.droneChannels.values()) {
        try {
          ch.close();
        } catch {
          // ignore
        }
      }
      this.droneChannels.clear();
      for (const pc of this.peerConnections.values()) {
        pc.close();
      }
      this.peerConnections.clear();

      for (const audio of this.remoteAudioElements.values()) {
        audio.pause();
        audio.srcObject = null;
        audio.remove();
      }
      this.remoteAudioElements.clear();
      this.remoteAnalysers.clear();
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    this.analyser = null;
  }

  private _isSelf(peerId: string | null | undefined): boolean {
    if (!peerId) return true;
    if (this.selfId && peerId === this.selfId) return true;
    if (this.socket?.id && peerId === this.socket.id) return true;
    return false;
  }

  private _attachDroneChannel(peerId: string, channel: RTCDataChannel): void {
    this.droneChannels.set(peerId, channel);
    channel.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          t?: string;
          active?: boolean;
          x?: number;
          y?: number;
          z?: number;
          yaw?: number;
          yw?: number;
          s?: number;
          p?: number;
        };
        if (msg?.t === 'drone') {
          this.remotePlayers
            .get(peerId)
            ?.setDroneState(Boolean(msg.active), msg.x, msg.y, msg.z, msg.yaw);
        } else if (
          msg?.t === 'b' &&
          typeof msg.x === 'number' &&
          typeof msg.y === 'number' &&
          typeof msg.z === 'number'
        ) {
          if (!this._canShowRemoteBudgieFor(peerId)) return;
          this.remotePlayers
            .get(peerId)
            ?.setBudgieState(
              decodeBudgieState(msg.s),
              msg.x,
              msg.y,
              msg.z,
              typeof msg.yw === 'number' ? msg.yw : 0,
              msg.p
            );
        }
      } catch {
        // ignore malformed datachannel packets
      }
    };
    channel.onclose = () => {
      if (this.droneChannels.get(peerId) === channel) {
        this.droneChannels.delete(peerId);
      }
    };
  }

  private _setupPeerConnection(peerId: string, initiator: boolean): RTCPeerConnection | null {
    // REQUIREMENT 3: Never establish peer connection to self
    if (this._isSelf(peerId)) return null;

    let pc = this.peerConnections.get(peerId);
    if (pc) return pc;

    pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    this.peerConnections.set(peerId, pc);

    if (initiator) {
      const dc = pc.createDataChannel('drone', { ordered: false, maxRetransmits: 0 });
      this._attachDroneChannel(peerId, dc);
    } else {
      pc.ondatachannel = (ev) => {
        if (ev.channel.label === 'drone') {
          this._attachDroneChannel(peerId, ev.channel);
        }
      };
    }

    // Send our local microphone stream tracks to the remote peer
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && this.socket?.connected) {
        this.socket.emit('voice:signal', {
          to: peerId,
          signal: { type: 'ice-candidate', candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      // REQUIREMENT 3: Ignore if incoming track is from self
      if (this._isSelf(peerId)) return;

      const stream = event.streams[0];
      if (!stream) return;

      // REQUIREMENT 1: Ensure incoming stream is NOT our own local microphone stream
      if (this.localStream) {
        if (stream.id === this.localStream.id) return;
        const localTrackIds = new Set(this.localStream.getTracks().map((t) => t.id));
        if (stream.getTracks().some((t) => localTrackIds.has(t.id))) return;
      }

      // REQUIREMENT 1 & 3: Only create <audio> elements for REMOTE players
      let audio = this.remoteAudioElements.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        (audio as any).playsInline = true;
        audio.muted = false; // ensure remote audio can be heard
        document.body.appendChild(audio);
        this.remoteAudioElements.set(peerId, audio);
      }
      if (audio.srcObject !== stream) {
        audio.srcObject = stream;
      }

      // REQUIREMENT 2: Remote stream is connected ONLY to remote analyser for avatar talking indicators.
      // NEVER connect remoteSource or remoteAnalyser to audioContext.destination!
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!this.audioContext && AudioCtx) {
          this.audioContext = new AudioCtx();
        }
        if (this.audioContext) {
          const remoteSource = this.audioContext.createMediaStreamSource(stream);
          const remoteAnalyser = this.audioContext.createAnalyser();
          remoteAnalyser.fftSize = 128;
          remoteSource.connect(remoteAnalyser);
          this.remoteAnalysers.set(peerId, remoteAnalyser);
        }
      } catch {
        // ignore
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc?.connectionState === 'disconnected' || pc?.connectionState === 'failed' || pc?.connectionState === 'closed') {
        pc.close();
        this.peerConnections.delete(peerId);
        this.droneChannels.delete(peerId);
        this.remoteAnalysers.delete(peerId);
        const audio = this.remoteAudioElements.get(peerId);
        if (audio) {
          audio.pause();
          audio.srcObject = null;
          audio.remove();
          this.remoteAudioElements.delete(peerId);
        }
      }
    };

    if (initiator) {
      pc.createOffer()
        .then((offer) => pc!.setLocalDescription(offer))
        .then(() => {
          if (this.socket?.connected && pc!.localDescription) {
            this.socket.emit('voice:signal', {
              to: peerId,
              signal: pc!.localDescription,
            });
          }
        })
        .catch(() => {});
    }

    return pc;
  }

  private async _handleVoiceSignal(from: string, signal: any): Promise<void> {
    // REQUIREMENT 3: Ignore voice signals from self
    if (this._isSelf(from)) return;

    let pc = this.peerConnections.get(from);
    if (!pc) {
      const created = this._setupPeerConnection(from, false);
      if (!created) return;
      pc = created;
    }

    try {
      if (signal.type === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (this.socket?.connected && pc.localDescription) {
          this.socket.emit('voice:signal', {
            to: from,
            signal: pc.localDescription,
          });
        }
      } else if (signal.type === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(signal));
      } else if (signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    } catch {
      // ignore
    }
  }

  private _updateAudioAttenuation(): void {
    if (this.analyser && this.micEnabled) {
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        sum += data[i];
      }
      const avg = sum / data.length;
      const nextSpeaking = avg > 12;
      if (nextSpeaking !== this.isSpeaking) {
        this.isSpeaking = nextSpeaking;
        this._emitStatus();
      }
    }

    // Check remote speaking levels for sound waves
    for (const [peerId, analyser] of this.remoteAnalysers.entries()) {
      if (this._isSelf(peerId)) continue;
      const avatar = this.remotePlayers.get(peerId);
      if (avatar) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
        }
        const avg = sum / data.length;
        avatar.setSpeaking(avg > 12);
      }
    }

    for (const [peerId, audio] of this.remoteAudioElements.entries()) {
      if (this._isSelf(peerId)) {
        audio.pause();
        audio.srcObject = null;
        audio.remove();
        this.remoteAudioElements.delete(peerId);
        continue;
      }
      const avatar = this.remotePlayers.get(peerId);
      if (avatar) {
        const dx = avatar.currentPos.x - this.lastPlayerPos.x;
        const dy = avatar.currentPos.y - this.lastPlayerPos.y;
        const dz = avatar.currentPos.z - this.lastPlayerPos.z;
        const dist = Math.hypot(dx, dy, dz);
        const vol = Math.max(0.18, Math.min(1.0, 1.8 / (1 + dist * 0.08)));
        audio.volume = vol;
      }
    }
  }


  update(dt: number): void {
    for (const avatar of this.remotePlayers.values()) {
      avatar.update(dt);
    }
    this.micCheckTimer += dt;
    if (this.micCheckTimer >= 0.15) {
      this.micCheckTimer = 0;
      this._updateAudioAttenuation();
    }
  }

  dispose(): void {
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
    this._clearRemoteAvatars();
    this._cleanupVoice();
    this.socket?.disconnect();
    this.socket = null;
  }
}

export class EducationManager {
  private eventBus: EventBus;
  private world: World;
  private pendingUnlock: (() => void) | null = null;

  constructor(eventBus: EventBus, world: World) {
    this.eventBus = eventBus;
    this.world = world;
  }

  triggerGate(
    subject: 'MATH' | 'ENGLISH' = 'MATH',
    coords: { x: number; y: number; z: number } | null = null,
    options?: {
      triggerType?: EducationTriggerType;
      title?: string;
      subtitle?: string;
      onUnlock?: () => void;
    }
  ): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.pendingUnlock = options?.onUnlock ?? null;
    this.eventBus.emit<EducationGatePayload>('education:open', {
      subject,
      triggerType: options?.triggerType ?? 'gate',
      title: options?.title ?? (subject === 'ENGLISH' ? 'İngilizce Sihirli Anahtar' : 'Matematik Sihirli Anahtarı'),
      subtitle: options?.subtitle ?? 'Doğru cevap kilidi açar!',
      coords,
    });
  }

  onAnswerSuccess(coords: { x: number; y: number; z: number } | null): void {
    const unlockFn = this.pendingUnlock;
    this.pendingUnlock = null;
    if (unlockFn) {
      unlockFn();
    } else if (coords) {
      this.world.setBlock(coords.x, coords.y, coords.z, BLOCKS.AIR);
    }
    this.eventBus.emit('education:close');
  }

  cancelGate(): void {
    this.pendingUnlock = null;
    this.eventBus.emit('education:close');
  }
}

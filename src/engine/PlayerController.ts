import * as THREE from 'three';
import { BLOCKS, BLOCK_META, MermaidNecklaceColor, PlayerPose } from './constants';
import { EventBus } from './EventBus';
import { InputManager } from './InputManager';
import { World } from './World';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _wishDir = new THREE.Vector3();
const _nextPos = new THREE.Vector3();

export class PlayerController {
  private world: World;
  private input: InputManager;
  private camera: THREE.PerspectiveCamera;
  private eventBus: EventBus;

  public position = new THREE.Vector3(2.5, 20, 2.5);
  public spawnPoint = new THREE.Vector3(2.5, 20, 2.5);
  public velocity = new THREE.Vector3(0, 0, 0);
  public readonly radius = 0.3;
  public readonly height = 1.75;
  public readonly eyeOffset = 1.55;
  public onGround = false;
  public pose: PlayerPose = 'stand';

  private _syncTimer = 0;
  private _exitPos = new THREE.Vector3();
  private _slipVelX = 0;
  private _slipVelZ = 0;
  public heldItemId = BLOCKS.SWORD_DIAMOND;
  public freezeMovement = false;
  public externalCameraControl = false;
  public speedMultiplier = 1;
  public jumpMultiplier = 1;
  public mountOffsetY = 0;
  public inWater = false;
  public rocketFlightMode = false;
  public hoverWater = false;
  public isCarDriving = false;
  public isMermaidMode = false;
  public parachuteActive = false;
  public getExternalFloorY?: (x: number, y: number, z: number) => number | null;
  public avatarModState: {
    isMermaidTransformed: boolean;
    astronautHelmetOn: boolean;
    mermaidNecklaceOn: boolean;
    mermaidNecklaceColor: MermaidNecklaceColor;
    parachuteActive: boolean;
    ridingVehicleType: 'none' | 'car' | 'hoverboard' | 'rocket';
  } = {
    isMermaidTransformed: false,
    astronautHelmetOn: false,
    mermaidNecklaceOn: false,
    mermaidNecklaceColor: 'cyan',
    parachuteActive: false,
    ridingVehicleType: 'none',
  };

  constructor(world: World, input: InputManager, camera: THREE.PerspectiveCamera, eventBus: EventBus) {
    this.world = world;
    this.input = input;
    this.camera = camera;
    this.eventBus = eventBus;
  }

  setPose(pose: PlayerPose, x: number, y: number, z: number, yawOverride?: number): void {
    if (this.pose === 'stand') {
      this._exitPos.copy(this.position);
    }
    this.pose = pose;
    this.velocity.set(0, 0, 0);
    this.position.set(x, y, z);
    this.onGround = true;
    if (typeof yawOverride === 'number') {
      this.input.yaw = yawOverride;
    }
    this._emitTransform(false);
  }

  sitAt(x: number, y: number, z: number): void {
    this.setPose('sit', x, y, z);
  }

  private _emitTransform(isMoving: boolean): void {
    const swimSpeed = Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z);
    this.eventBus.emit('player:move', {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.input.yaw,
      pitch: this.input.pitch,
      isMoving,
      swimSpeed,
      pose: this.pose,
      heldItemId: this.heldItemId,
      ...this.avatarModState,
    });
  }

  private _isBlockedAt(x: number, y: number, z: number): boolean {
    const b = this.world.getBlock(x, y, z);
    if (b !== BLOCKS.AIR && BLOCK_META[b]?.solid) {
      return true;
    }
    if (b === BLOCKS.AIR && y > 1) {
      const below = this.world.getBlock(x, y - 1, z);
      if (
        below === BLOCKS.DOOR_CLOSED ||
        below === BLOCKS.FENCE ||
        below === BLOCKS.FRIDGE ||
        below === BLOCKS.FRIDGE_OPEN ||
        below === BLOCKS.WARDROBE ||
        below === BLOCKS.WARDROBE_OPEN
      ) {
        return true;
      }
    }
    return false;
  }

  private _collides(pos: THREE.Vector3): boolean {
    const minX = Math.floor(pos.x - this.radius);
    const maxX = Math.floor(pos.x + this.radius);
    const minY = Math.floor(pos.y);
    const maxY = Math.floor(pos.y + this.height);
    const minZ = Math.floor(pos.z - this.radius);
    const maxZ = Math.floor(pos.z + this.radius);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this._isBlockedAt(x, y, z)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  isInsideAABB(bx: number, by: number, bz: number): boolean {
    return (
      bx + 1 > this.position.x - this.radius &&
      bx < this.position.x + this.radius &&
      by + 1 > this.position.y &&
      by < this.position.y + this.height &&
      bz + 1 > this.position.z - this.radius &&
      bz < this.position.z + this.radius
    );
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.freezeMovement) {
      this.velocity.set(0, 0, 0);
      this.input.jumpRequested = false;
      this._syncTimer += clampedDt;
      if (this._syncTimer >= 0.15) {
        this._syncTimer = 0;
        this._emitTransform(false);
      }
      return;
    }

    const move = this.input.getMovementVector();

    if (this.pose !== 'stand') {
      if (Math.hypot(move.x, move.y) > 0.15 || this.input.jumpRequested || this.input.jumpButtonHeld) {
        this.pose = 'stand';
        if (!this._collides(this._exitPos)) {
          this.position.copy(this._exitPos);
        } else {
          this.position.y = Math.floor(this.position.y) + 1.05;
        }
        this.input.jumpRequested = false;
        this._emitTransform(false);
      } else {
        let eyeY = this.position.y + 1.18;
        if (this.pose === 'sleep') eyeY = this.position.y + 0.92;
        else if (this.pose === 'bath') eyeY = this.position.y + 0.95;
        else if (this.pose === 'toilet') eyeY = this.position.y + 1.14;

        if (!this.externalCameraControl) {
          this.camera.position.set(this.position.x, eyeY, this.position.z);
          this.camera.rotation.order = 'YXZ';
          this.camera.rotation.y = this.input.yaw;
          this.camera.rotation.x = this.input.pitch;
        }
        this.input.jumpRequested = false;

        this._syncTimer += clampedDt;
        if (this._syncTimer >= 0.12) {
          this._syncTimer = 0;
          this._emitTransform(false);
        }
        return;
      }
    }

    _forward.set(-Math.sin(this.input.yaw), 0, -Math.cos(this.input.yaw));
    _right.set(Math.cos(this.input.yaw), 0, -Math.sin(this.input.yaw));

    const feetX = Math.floor(this.position.x);
    const feetZ = Math.floor(this.position.z);
    const feetBlock = this.world.getBlock(feetX, Math.floor(this.position.y + 0.15), feetZ);
    const bodyBlock = this.world.getBlock(feetX, Math.floor(this.position.y + 0.85), feetZ);
    const floorBlock = this.world.getBlock(feetX, Math.floor(this.position.y - 0.12), feetZ);

    const inWater = feetBlock === BLOCKS.WATER || bodyBlock === BLOCKS.WATER;
    this.inWater = inWater;
    const onLadder = feetBlock === BLOCKS.LADDER || bodyBlock === BLOCKS.LADDER;
    const onSlippery = this.onGround && floorBlock === BLOCKS.SLIPPERY_STONE;

    const isSprinting = this.input.isSprintActive() && !this.rocketFlightMode && !onLadder;
    const sprintMult = isSprinting ? (inWater && !this.hoverWater ? 1.35 : 1.75) : 1;
    const speed =
      (inWater && !this.hoverWater
        ? this.isMermaidMode
          ? 4.8
          : 3.6
        : onLadder
          ? 3.2
          : this.rocketFlightMode
            ? 7.6
            : 3.1) *
      sprintMult *
      this.speedMultiplier;
    _wishDir.set(0, 0, 0).addScaledVector(_forward, move.y).addScaledVector(_right, move.x);

    if (onSlippery) {
      const targetVx = _wishDir.x * speed * 1.18;
      const targetVz = _wishDir.z * speed * 1.18;
      const slipLerp = Math.min(1, clampedDt * 2.1);
      this._slipVelX += (targetVx - this._slipVelX) * slipLerp;
      this._slipVelZ += (targetVz - this._slipVelZ) * slipLerp;
      this.velocity.x = this._slipVelX;
      this.velocity.z = this._slipVelZ;
    } else {
      this._slipVelX = _wishDir.x * speed * 0.45;
      this._slipVelZ = _wishDir.z * speed * 0.45;
      this.velocity.x = _wishDir.x * speed;
      this.velocity.z = _wishDir.z * speed;
    }

    const jumpHeld = this.input.isJumpHeld();

    if (onLadder) {
      // Safe climbing up or slow controlled descent on ladders (never builds lethal fall speed)
      if (jumpHeld || (move.y > 0.25 && this.input.pitch > 0.1)) {
        this.velocity.y = 4.8;
      } else if (move.y < -0.25 || (move.y > 0.25 && this.input.pitch < -0.35)) {
        this.velocity.y = -3.4;
      } else {
        this.velocity.y = Math.max(-1.2, Math.min(0, this.velocity.y * 0.4));
      }
      this.onGround = true;
    } else if (this.rocketFlightMode) {
      // Smooth space rocket flight & gentle hover glide
      if (jumpHeld) {
        this.velocity.y = 9.5;
        this.onGround = false;
      } else if (this.input.isDescendHeld()) {
        this.velocity.y = -6.0;
      } else {
        this.velocity.y = this.velocity.y * 0.85 - 1.2 * clampedDt;
      }
    } else if (this.hoverWater && inWater) {
      // Hoverboard glides cleanly over water surface without sinking
      if (bodyBlock === BLOCKS.WATER) {
        this.velocity.y = 5.4;
      } else if (jumpHeld) {
        this.velocity.y = 7.4;
      } else {
        this.velocity.y = Math.max(0.35, this.velocity.y * 0.4);
      }
      this.onGround = true;
    } else if (inWater) {
      if (this.isMermaidMode) {
        // Fast 3D Mermaid swimming: directional diving along camera pitch + jump/descend
        if (jumpHeld) {
          this.velocity.y = bodyBlock === BLOCKS.WATER ? 6.8 : 7.4;
        } else if (this.input.isDescendHeld()) {
          this.velocity.y = -6.2;
        } else if (Math.hypot(move.x, move.y) > 0.12 && Math.abs(this.input.pitch) > 0.12) {
          this.velocity.y = Math.sin(this.input.pitch) * 6.4 * (move.y >= 0 ? 1 : -0.6);
        } else {
          this.velocity.y *= Math.max(0, 1 - 4.0 * clampedDt);
        }
      } else {
        // Standard human swimming: gentle buoyancy, water drag, and finite diving
        if (jumpHeld) {
          this.velocity.y = bodyBlock === BLOCKS.WATER ? 5.8 : 6.8;
        } else if (this.input.isDescendHeld()) {
          this.velocity.y = -3.8;
        } else {
          this.velocity.y -= 7.2 * clampedDt;
          this.velocity.y *= Math.max(0, 1 - 2.6 * clampedDt);
          if (this.onGround) {
            this.velocity.y = Math.max(0, this.velocity.y);
          }
          this.velocity.y = Math.max(this.velocity.y, -2.4);
        }
      }
    } else if (this.parachuteActive && !inWater) {
      // Safe canopy parachute descent with gentle horizontal glide
      this.velocity.y -= 5.2 * clampedDt;
      if (this.velocity.y < -3.1) this.velocity.y = -3.1;
      if (jumpHeld) {
        this.velocity.y = Math.max(this.velocity.y, -1.6);
      }
    } else {
      this.velocity.y -= 24.0 * clampedDt;
      if (this.input.jumpRequested && this.onGround) {
        this.velocity.y = 8.6 * this.jumpMultiplier;
        this.onGround = false;
      }
    }
    this.input.jumpRequested = false;

    // Horizontal movement with smooth step-up for cars/shoreline swimming
    let blockedHoriz = false;
    _nextPos.copy(this.position);
    _nextPos.x += this.velocity.x * clampedDt;
    if (!this._collides(_nextPos)) {
      this.position.x = _nextPos.x;
    } else {
      blockedHoriz = true;
    }

    _nextPos.copy(this.position);
    _nextPos.z += this.velocity.z * clampedDt;
    if (!this._collides(_nextPos)) {
      this.position.z = _nextPos.z;
    } else {
      blockedHoriz = true;
    }

    if (blockedHoriz && this.onGround && Math.hypot(_wishDir.x, _wishDir.z) > 0.1) {
      _nextPos.set(
        this.position.x + this.velocity.x * clampedDt,
        this.position.y + 1.05,
        this.position.z + this.velocity.z * clampedDt
      );
      if (!this._collides(_nextPos)) {
        this.position.y = Math.floor(this.position.y) + 1.02;
        this.position.x = _nextPos.x;
        this.position.z = _nextPos.z;
        blockedHoriz = false;
      }
    }

    // Smooth step-up onto external Three.js floors & spiral staircase treads
    const extFloorHoriz = this.getExternalFloorY?.(this.position.x, this.position.y, this.position.z) ?? null;
    if (extFloorHoriz !== null && extFloorHoriz > this.position.y && extFloorHoriz <= this.position.y + 0.72 && this.velocity.y <= 0.5) {
      this.position.y = extFloorHoriz;
      this.velocity.y = 0;
      this.onGround = true;
    }

    if (inWater && blockedHoriz && jumpHeld) {
      // Assist stepping up onto a 1-block shoreline ledge while jumping in water
      _nextPos.set(
        this.position.x + this.velocity.x * clampedDt,
        this.position.y + 0.65,
        this.position.z + this.velocity.z * clampedDt
      );
      if (!this._collides(_nextPos)) {
        this.position.y = Math.max(this.position.y, Math.floor(this.position.y) + 1.02);
        this.position.x = _nextPos.x;
        this.position.z = _nextPos.z;
        this.velocity.y = Math.max(this.velocity.y, 2.5);
      }
    }

    _nextPos.copy(this.position);
    _nextPos.y += this.velocity.y * clampedDt;
    const extFloorVert = this.getExternalFloorY?.(this.position.x, this.position.y, this.position.z) ?? null;
    if (extFloorVert !== null && this.velocity.y <= 0 && _nextPos.y <= extFloorVert && this.position.y >= extFloorVert - 0.72) {
      this.position.y = extFloorVert;
      this.velocity.y = 0;
      this.onGround = true;
    } else if (!this._collides(_nextPos)) {
      this.position.y = _nextPos.y;
      this.onGround = false;
    } else {
      if (this.velocity.y < 0) this.onGround = true;
      this.velocity.y = 0;
    }

    if (this.position.y < -8) {
      this.position.copy(this.spawnPoint);
      this.velocity.set(0, 0, 0);
    }

    if (!this.externalCameraControl) {
      this.camera.position.set(
        this.position.x,
        this.position.y + this.eyeOffset + this.mountOffsetY,
        this.position.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.input.yaw;
      this.camera.rotation.x = this.input.pitch;
    }

    const isMoving = Math.hypot(this.velocity.x, this.velocity.z) > 0.25;

    this._syncTimer += clampedDt;
    if (this._syncTimer >= 0.05) {
      this._syncTimer = 0;
      this._emitTransform(isMoving);
    }
  }
}

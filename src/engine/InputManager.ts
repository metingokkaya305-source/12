import { DRAG_THRESHOLD_PX, HOTBAR_SIZE, PLACE_DEBOUNCE_MS, TAP_MAX_DURATION } from './constants';
import { EventBus } from './EventBus';

export class InputManager {
  private canvas: HTMLCanvasElement;
  private eventBus: EventBus;

  public keys = new Set<string>();
  public moveInput = { x: 0, y: 0 };
  public jumpRequested = false;
  public jumpButtonHeld = false;
  public sprintButtonHeld = false;
  public sprintToggled = false;
  public yaw = -1.18;
  public pitch = -0.06;
  public isPointerLocked = false;
  public isTouchDevice: boolean;
  public touchHudEnabled: boolean;
  public modalOpen = false;

  // Unified press state for 0.6s hold-to-break & short-tap-to-place
  public isHoldingAction = false;
  public holdElapsed = 0;
  public brokeDuringCurrentHold = false;

  private isPlaying = false;
  private pointerLockFailed = false;

  private gestureActive = false;
  private gestureStartX = 0;
  private gestureStartY = 0;
  private gestureLastX = 0;
  private gestureLastY = 0;
  private gestureHasDragged = false;
  private gestureTouchId: number | null = null;
  private lastTouchTimestamp = 0;
  private lastPlaceEmitTimestamp = 0;

  private cleanups: Array<() => void> = [];

  constructor(canvas: HTMLCanvasElement, eventBus: EventBus) {
    this.canvas = canvas;
    this.eventBus = eventBus;
    this.isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    this.touchHudEnabled = this.isTouchDevice;
    if (this.isTouchDevice) {
      this.isPlaying = true;
    }

    this._setupDesktop();
  }

  private _emitSinglePlace(clientX?: number, clientY?: number): void {
    const now = performance.now();
    if (now - this.lastPlaceEmitTimestamp < PLACE_DEBOUNCE_MS) {
      return;
    }
    this.lastPlaceEmitTimestamp = now;
    if (typeof clientX === 'number' && typeof clientY === 'number') {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
        this.eventBus.emit('action:place', { ndcX, ndcY });
        return;
      }
    }
    this.eventBus.emit('action:place');
  }

  triggerPlaceAction(): void {
    if (this.modalOpen) return;
    this._emitSinglePlace();
  }

  setBreakButtonHeld(held: boolean): void {
    if (this.modalOpen && held) return;
    if (held) {
      this.isHoldingAction = true;
      // Start immediately past grace time when pressing dedicated Break button
      this.holdElapsed = 0.15;
      this.brokeDuringCurrentHold = false;
    } else {
      this.isHoldingAction = false;
      this.holdElapsed = 0;
      this.brokeDuringCurrentHold = false;
    }
  }

  enterPlayMode(): void {
    if (this.modalOpen) return;
    this.isPlaying = true;
    try {
      const promise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          this.pointerLockFailed = true;
        });
      }
    } catch {
      this.pointerLockFailed = true;
    }
  }

  setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this._resetAllInputs();
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
  }

  setTouchHudEnabled(enabled: boolean): void {
    this.touchHudEnabled = enabled;
    if (enabled) {
      this.isPlaying = true;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    }
    this.eventBus.emit('ui:touchhud', enabled);
  }

  setJoystickVector(x: number, y: number): void {
    this.moveInput.x = x;
    this.moveInput.y = y;
  }

  applyLookDelta(dyaw: number, dpitch: number): void {
    this.yaw -= dyaw;
    this.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, this.pitch - dpitch));
  }

  triggerJump(): void {
    this.jumpRequested = true;
  }

  setJumpButtonHeld(held: boolean): void {
    this.jumpButtonHeld = held;
    if (held) {
      this.jumpRequested = true;
    }
  }

  isJumpHeld(): boolean {
    return this.keys.has('Space') || this.jumpButtonHeld || this.jumpRequested;
  }

  setSprintButtonHeld(held: boolean): void {
    this.sprintButtonHeld = held;
  }

  setSprintToggled(toggled: boolean): void {
    this.sprintToggled = toggled;
  }

  isSprintActive(): boolean {
    return (
      this.sprintButtonHeld ||
      this.sprintToggled ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight')
    );
  }

  isDescendHeld(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('ControlLeft') || this.keys.has('KeyC');
  }

  handleScreenTouchStart(touchId: number, clientX: number, clientY: number): void {
    if (this.modalOpen || this.gestureTouchId !== null) return;
    if (touchId >= 0) {
      this.lastTouchTimestamp = performance.now();
    } else if (performance.now() - this.lastTouchTimestamp < 750) {
      // Ignore synthetic mouse events generated by mobile browsers after touch
      return;
    }
    this.gestureTouchId = touchId;
    this._beginGesture(clientX, clientY);
  }

  handleScreenTouchMove(touchId: number, clientX: number, clientY: number): void {
    if (this.modalOpen || this.gestureTouchId !== touchId) return;
    if (touchId < 0 && performance.now() - this.lastTouchTimestamp < 750) return;
    this._moveGesture(clientX, clientY, 0.005);
  }

  handleScreenTouchEnd(touchId: number): void {
    if (touchId >= 0) {
      this.lastTouchTimestamp = performance.now();
    }
    if (this.gestureTouchId !== touchId) return;
    this.gestureTouchId = null;
    this._endGesture();
  }

  private _beginGesture(x: number, y: number): void {
    this.gestureActive = true;
    this.gestureStartX = x;
    this.gestureStartY = y;
    this.gestureLastX = x;
    this.gestureLastY = y;
    this.gestureHasDragged = false;
    this.isHoldingAction = true;
    this.holdElapsed = 0;
    this.brokeDuringCurrentHold = false;
  }

  private _moveGesture(x: number, y: number, sensitivity: number): void {
    if (!this.gestureActive) return;
    const totalMove = Math.hypot(x - this.gestureStartX, y - this.gestureStartY);
    if (totalMove >= DRAG_THRESHOLD_PX) {
      this.gestureHasDragged = true;
      this.isHoldingAction = false;
      this.holdElapsed = 0;
    }
    const dx = x - this.gestureLastX;
    const dy = y - this.gestureLastY;
    this.gestureLastX = x;
    this.gestureLastY = y;
    if (this.gestureHasDragged) {
      this.applyLookDelta(dx * sensitivity, dy * sensitivity);
    }
  }

  private _endGesture(): void {
    if (!this.gestureActive) return;
    const wasTap = !this.gestureHasDragged && !this.brokeDuringCurrentHold && this.holdElapsed <= TAP_MAX_DURATION;
    const tapX = this.gestureLastX;
    const tapY = this.gestureLastY;
    this.gestureActive = false;
    this.isHoldingAction = false;
    this.holdElapsed = 0;
    this.brokeDuringCurrentHold = false;

    if (wasTap) {
      this._emitSinglePlace(tapX, tapY);
    }
  }

  private _resetAllInputs(): void {
    this.keys.clear();
    this.jumpButtonHeld = false;
    this.sprintButtonHeld = false;
    this.jumpRequested = false;
    this.isHoldingAction = false;
    this.holdElapsed = 0;
    this.brokeDuringCurrentHold = false;
    this.gestureActive = false;
    this.gestureTouchId = null;
  }

  private _on(
    target: EventTarget,
    type: string,
    handler: (e: any) => void,
    options?: AddEventListenerOptions | boolean
  ): void {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  private _setupDesktop(): void {
    this._on(document, 'pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
      if (this.isPointerLocked) {
        this.eventBus.emit('ui:overlay', false);
      } else {
        this._resetAllInputs();
        if (!this.isTouchDevice && !this.touchHudEnabled && !this.pointerLockFailed && !this.modalOpen) {
          this.isPlaying = false;
          this.eventBus.emit('ui:overlay', true);
        }
      }
    });

    this._on(document, 'pointerlockerror', () => {
      this.pointerLockFailed = true;
    });

    this._on(window, 'keydown', (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyE') {
        e.preventDefault();
        this.eventBus.emit('ui:toggleInventory');
        return;
      }

      if (this.modalOpen) {
        if (e.code === 'Escape') {
          this.eventBus.emit('ui:closeModals');
        }
        return;
      }

      if (e.code === 'KeyF') {
        e.preventDefault();
        this.eventBus.emit('action:interactVillager');
        return;
      }

      if (e.code === 'KeyV') {
        e.preventDefault();
        this.eventBus.emit('action:toggleCamera');
        return;
      }

      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpRequested = true;

      if (e.code.startsWith('Digit')) {
        const num = Number(e.code.replace('Digit', ''));
        if (num >= 1 && num <= HOTBAR_SIZE) {
          this.eventBus.emit('hotbar:select', num - 1);
        }
      }
    });

    this._on(window, 'keyup', (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    });

    this._on(window, 'blur', () => {
      this._resetAllInputs();
    });

    this._on(window, 'mousemove', (e: MouseEvent) => {
      if (this.modalOpen) return;
      if (this.isPointerLocked) {
        this.applyLookDelta(e.movementX * 0.0022, e.movementY * 0.0022);
      } else if (this.gestureActive && this.gestureTouchId === null) {
        this._moveGesture(e.clientX, e.clientY, 0.0045);
      }
    });

    this._on(this.canvas, 'mousedown', (e: MouseEvent) => {
      if (!this.isPlaying || this.modalOpen || this.touchHudEnabled) return;
      if (performance.now() - this.lastTouchTimestamp < 750) return;

      if (this.isPointerLocked) {
        if (e.button === 0) {
          this.isHoldingAction = true;
          this.holdElapsed = 0;
          this.brokeDuringCurrentHold = false;
        } else if (e.button === 2) {
          this._emitSinglePlace();
        }
        return;
      }

      if (e.button === 2) {
        this._emitSinglePlace(e.clientX, e.clientY);
        return;
      }

      if (!this.pointerLockFailed) {
        this.enterPlayMode();
        return;
      }

      if (e.button === 0) {
        this._beginGesture(e.clientX, e.clientY);
      }
    });

    this._on(window, 'mouseup', (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (this.touchHudEnabled) return;
      if (performance.now() - this.lastTouchTimestamp < 750) return;

      if (this.isPointerLocked) {
        const wasQuickClick =
          this.isHoldingAction && !this.brokeDuringCurrentHold && this.holdElapsed <= TAP_MAX_DURATION;
        this.isHoldingAction = false;
        this.holdElapsed = 0;
        this.brokeDuringCurrentHold = false;
        if (wasQuickClick) {
          this._emitSinglePlace();
        }
      } else if (this.gestureActive && this.gestureTouchId === null) {
        this._endGesture();
      }
    });

    this._on(
      this.canvas,
      'wheel',
      (e: WheelEvent) => {
        if (!this.isPlaying || this.modalOpen) return;
        const delta = Math.sign(e.deltaY);
        if (delta !== 0) {
          this.eventBus.emit('hotbar:cycle', delta);
        }
      },
      { passive: true }
    );

    this._on(this.canvas, 'contextmenu', (e: MouseEvent) => {
      e.preventDefault();
    });
  }

  getMovementVector(): { x: number; y: number } {
    if (this.modalOpen) return { x: 0, y: 0 };

    let x = this.moveInput.x;
    let y = this.moveInput.y;

    if (this.keys.has('KeyD')) x += 1;
    if (this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('KeyW')) y += 1;
    if (this.keys.has('KeyS')) y -= 1;

    if (this.keys.has('ArrowLeft')) this.applyLookDelta(-0.035, 0);
    if (this.keys.has('ArrowRight')) this.applyLookDelta(0.035, 0);
    if (this.keys.has('ArrowUp')) this.applyLookDelta(0, -0.028);
    if (this.keys.has('ArrowDown')) this.applyLookDelta(0, 0.028);

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  dispose(): void {
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
  }
}

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { AvatarAppearance, RemotePlayerAvatar } from '../engine/RemotePlayer';

interface PixelAvatarCanvasProps {
  appearance: AvatarAppearance;
  playerName: string;
  yaw?: number;
  onYawChange?: (yaw: number) => void;
  className?: string;
  interactive?: boolean;
}

export const PixelAvatarCanvas: React.FC<PixelAvatarCanvasProps> = ({
  appearance,
  playerName,
  yaw = 0,
  onYawChange,
  className = 'w-full h-full',
  interactive = true,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const yawRef = useRef<number>(yaw);
  const targetYawRef = useRef<number>(yaw);
  const isDraggingRef = useRef<boolean>(false);
  const startPointerXRef = useRef<number>(0);
  const startYawRef = useRef<number>(yaw);

  useEffect(() => {
    targetYawRef.current = yaw;
  }, [yaw]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animId = 0;
    const width = container.clientWidth || 300;
    const height = container.clientHeight || 400;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / (height || 1), 0.1, 50);
    camera.position.set(0, 1.15, 3.4);
    camera.lookAt(0, 1.05, 0);

    const ambLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    keyLight.position.set(2.5, 4, 3);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.7);
    fillLight.position.set(-2.5, 2.5, -2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfde047, 0.35);
    rimLight.position.set(0, -1, 2);
    scene.add(rimLight);

    // Ground contact shadow circle
    const shadowGeo = new THREE.CircleGeometry(0.48, 24);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.02;
    scene.add(shadowMesh);

    // Avatar
    const avatar = new RemotePlayerAvatar({
      id: 'preview-avatar',
      name: playerName,
      color: appearance.shirtColor,
      appearance,
      x: 0,
      y: 0,
      z: 0,
      yaw: yawRef.current,
      pitch: 0,
    });
    scene.add(avatar.root);

    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);

      // Smooth rotate towards targetYaw
      const current = yawRef.current;
      const target = targetYawRef.current;
      const diff = target - current;
      if (Math.abs(diff) > 0.001) {
        yawRef.current += diff * Math.min(delta * 14, 1);
      } else {
        yawRef.current = target;
      }

      avatar.setTarget({ yaw: yawRef.current });
      avatar.update(delta);

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 400;
      camera.aspect = w / (h || 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
      avatar.dispose(scene);
      shadowGeo.dispose();
      shadowMat.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [appearance, playerName]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    isDraggingRef.current = true;
    startPointerXRef.current = e.clientX;
    startYawRef.current = targetYawRef.current;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - startPointerXRef.current;
    const newYaw = startYawRef.current + deltaX * 0.015;
    targetYawRef.current = newYaw;
    onYawChange?.(newYaw);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  return (
    <div
      ref={mountRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative overflow-hidden cursor-grab active:cursor-grabbing select-none ${className}`}
      title={interactive ? 'Döndürmek için sürükle' : undefined}
    />
  );
};

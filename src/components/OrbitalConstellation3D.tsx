import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export function OrbitalConstellation3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const scene = new THREE.Scene();
      const width = container.clientWidth || 560;
      const height = container.clientHeight || 560;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 0.25, 7.2);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const group = new THREE.Group();
      scene.add(group);

      // Delicate 3D glowing gold, burnt-orange, and deep navy orbital rings
      const goldRingGeo = new THREE.TorusGeometry(2.65, 0.018, 16, 140);
      const goldRingMat = new THREE.MeshBasicMaterial({
        color: 0xf5b318,
        transparent: true,
        opacity: 0.72,
      });
      const goldRing = new THREE.Mesh(goldRingGeo, goldRingMat);
      goldRing.rotation.set(Math.PI * 0.36, -Math.PI * 0.16, 0.12);
      group.add(goldRing);

      const navyRingGeo = new THREE.TorusGeometry(3.18, 0.022, 16, 160);
      const navyRingMat = new THREE.MeshBasicMaterial({
        color: 0x0b1f3a,
        transparent: true,
        opacity: 0.42,
      });
      const navyRing = new THREE.Mesh(navyRingGeo, navyRingMat);
      navyRing.rotation.set(-Math.PI * 0.28, Math.PI * 0.22, -0.25);
      group.add(navyRing);

      const orangeRingGeo = new THREE.TorusGeometry(2.12, 0.012, 12, 120);
      const orangeRingMat = new THREE.MeshBasicMaterial({
        color: 0xc85a0b,
        transparent: true,
        opacity: 0.5,
      });
      const orangeRing = new THREE.Mesh(orangeRingGeo, orangeRingMat);
      orangeRing.rotation.set(Math.PI * 0.14, Math.PI * 0.42, 0.4);
      group.add(orangeRing);

      // Glowing constellation nodes & thin filament lines
      const nodePositions: THREE.Vector3[] = [];
      const nodeCount = 26;
      const sphereGeo = new THREE.SphereGeometry(0.055, 14, 14);
      const goldNodeMat = new THREE.MeshBasicMaterial({ color: 0xf5b318 });
      const navyNodeMat = new THREE.MeshBasicMaterial({
        color: 0x0b1f3a,
        transparent: true,
        opacity: 0.78,
      });

      const nodeMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < nodeCount; i++) {
        const theta = (i / nodeCount) * Math.PI * 2;
        const phi = ((i * 1.618) % 1) * Math.PI - Math.PI / 2;
        const radius = 2.35 + (i % 3) * 0.46;
        const pos = new THREE.Vector3(
          radius * Math.cos(phi) * Math.cos(theta),
          radius * Math.sin(phi) * 0.85,
          radius * Math.cos(phi) * Math.sin(theta) * 0.72
        );
        nodePositions.push(pos);

        const mesh = new THREE.Mesh(sphereGeo, i % 2 === 0 ? goldNodeMat : navyNodeMat);
        mesh.position.copy(pos);
        const scale = i % 3 === 0 ? 1.25 : 0.85;
        mesh.scale.setScalar(scale);
        group.add(mesh);
        nodeMeshes.push(mesh);
      }

      const linePoints: THREE.Vector3[] = [];
      for (let i = 0; i < nodePositions.length; i++) {
        const a = nodePositions[i];
        const b = nodePositions[(i + 1) % nodePositions.length];
        const c = nodePositions[(i + 5) % nodePositions.length];
        linePoints.push(a, b, a, c);
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x0b1f3a,
        transparent: true,
        opacity: 0.16,
      });
      const constellationLines = new THREE.LineSegments(lineGeo, lineMat);
      group.add(constellationLines);

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 560;
        const h = container.clientHeight || 560;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      const clock = new THREE.Clock();
      const renderFrame = () => {
        const t = clock.getElapsedTime();
        if (!prefersReducedMotion) {
          group.rotation.y = t * 0.14;
          group.rotation.x = Math.sin(t * 0.25) * 0.08;
          goldRing.rotation.z = 0.12 + t * 0.18;
          navyRing.rotation.z = -0.25 - t * 0.12;
          orangeRing.rotation.x = Math.PI * 0.14 + Math.sin(t * 0.35) * 0.12;
        }
        renderer?.render(scene, camera);
        if (!prefersReducedMotion) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };
      renderFrame();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        goldRingGeo.dispose();
        goldRingMat.dispose();
        navyRingGeo.dispose();
        navyRingMat.dispose();
        orangeRingGeo.dispose();
        orangeRingMat.dispose();
        sphereGeo.dispose();
        goldNodeMat.dispose();
        navyNodeMat.dispose();
        lineGeo.dispose();
        lineMat.dispose();
        renderer?.dispose();
        if (renderer?.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch {
      setWebglFallback(true);
    }
  }, []);

  if (webglFallback) {
    return (
      <svg
        viewBox="0 0 520 520"
        className="w-full h-full pointer-events-none opacity-85"
        aria-hidden="true"
      >
        <ellipse
          cx="260"
          cy="260"
          rx="220"
          ry="82"
          transform="rotate(-22 260 260)"
          fill="none"
          stroke="#F5B318"
          strokeWidth="1.8"
          strokeOpacity="0.68"
        />
        <ellipse
          cx="260"
          cy="260"
          rx="238"
          ry="92"
          transform="rotate(26 260 260)"
          fill="none"
          stroke="#0B1F3A"
          strokeWidth="1.5"
          strokeOpacity="0.32"
        />
        <circle cx="90" cy="180" r="4" fill="#F5B318" />
        <circle cx="430" cy="340" r="4" fill="#C85A0B" />
        <circle cx="400" cy="145" r="3.5" fill="#0B1F3A" />
      </svg>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full h-full pointer-events-none"
      aria-hidden="true"
    />
  );
}

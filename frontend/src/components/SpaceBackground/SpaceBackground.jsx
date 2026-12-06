import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const createSoftStarTexture = () => {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.35, "rgba(255, 255, 255, 0.75)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
};

const SpaceBackground = () => {
  const containerRef = useRef(null);
  const [hyperdrive, setHyperdrive] = useState(false);
  const [autoDrift, setAutoDrift] = useState(true);
  const [salvoCount, setSalvoCount] = useState(0);

  const stateRef = useRef({
    hyperdrive: false,
    hyperIntensity: 0,
    autoDrift: true,
    salvoTrigger: 0,
    pointerX: 0,
    pointerY: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    scrollY: 0,
  });

  useEffect(() => {
    stateRef.current.hyperdrive = hyperdrive;
  }, [hyperdrive]);

  useEffect(() => {
    stateRef.current.autoDrift = autoDrift;
  }, [autoDrift]);

  useEffect(() => {
    if (salvoCount > 0) {
      stateRef.current.salvoTrigger = 1;
    }
  }, [salvoCount]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width < 768;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x040509, 0.0028);

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 800);
    camera.position.set(0, 6, 48);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x040509, 1);
    container.appendChild(renderer.domElement);

    const starTexture = createSoftStarTexture();

    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.55);
    scene.add(ambientLight);

    const sunLight = new THREE.PointLight(0xf5c84c, 3.2, 160);
    sunLight.position.set(32, 18, -25);
    scene.add(sunLight);

    const crimsonLight = new THREE.PointLight(0xef4444, 2.4, 140);
    crimsonLight.position.set(-28, -10, -15);
    scene.add(crimsonLight);

    const starWarsGroup = new THREE.Group();
    scene.add(starWarsGroup);

    // 1. Distant Battle Station / Ringed Gas Giant in 3D space
    const stationGroup = new THREE.Group();
    stationGroup.position.set(22, 9, -46);
    starWarsGroup.add(stationGroup);

    const stationGeo = new THREE.SphereGeometry(7.5, 40, 40);
    const stationMat = new THREE.MeshStandardMaterial({
      color: 0x1e222d,
      roughness: 0.72,
      metalness: 0.45,
    });
    const stationMesh = new THREE.Mesh(stationGeo, stationMat);
    stationGroup.add(stationMesh);

    // Equatorial trench / gold armor band
    const trenchGeo = new THREE.TorusGeometry(7.55, 0.14, 16, 72);
    const trenchMat = new THREE.MeshBasicMaterial({
      color: 0xf5c84c,
      transparent: true,
      opacity: 0.85,
    });
    const trenchRing = new THREE.Mesh(trenchGeo, trenchMat);
    trenchRing.rotation.x = Math.PI * 0.5;
    stationGroup.add(trenchRing);

    // Superlaser focusing dish / glowing core indent
    const dishGeo = new THREE.SphereGeometry(2.1, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.45);
    const dishMat = new THREE.MeshStandardMaterial({
      color: 0x11141c,
      roughness: 0.5,
      metalness: 0.6,
      side: THREE.DoubleSide,
    });
    const dishMesh = new THREE.Mesh(dishGeo, dishMat);
    dishMesh.position.set(-4.2, 3.6, 5.1);
    dishMesh.lookAt(stationGroup.position.clone().multiplyScalar(2));
    stationGroup.add(dishMesh);

    const dishCoreGeo = new THREE.RingGeometry(0.2, 0.55, 24);
    const dishCoreMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const dishCore = new THREE.Mesh(dishCoreGeo, dishCoreMat);
    dishCore.position.copy(dishMesh.position).add(new THREE.Vector3(-0.35, 0.3, 0.45));
    dishCore.lookAt(camera.position);
    stationGroup.add(dishCore);

    // Outer orbital ring around station
    const orbitalRingGeo = new THREE.TorusGeometry(12.2, 0.08, 12, 96);
    const orbitalRingMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.35,
    });
    const orbitalRing = new THREE.Mesh(orbitalRingGeo, orbitalRingMat);
    orbitalRing.rotation.x = Math.PI * 0.36;
    orbitalRing.rotation.y = 0.25;
    stationGroup.add(orbitalRing);

    // 2. Patrolling 3D Starfighter Silhouettes (TIE & X-wing inspired geometry)
    const fighters = [];
    const fighterCount = isMobile ? 4 : 7;

    const buildTieCraft = (accentHex) => {
      const craft = new THREE.Group();
      const hullGeo = new THREE.SphereGeometry(0.45, 16, 16);
      const hullMat = new THREE.MeshStandardMaterial({
        color: 0x272b36,
        metalness: 0.7,
        roughness: 0.3,
      });
      craft.add(new THREE.Mesh(hullGeo, hullMat));

      const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), glowMat);
      canopy.position.z = 0.36;
      craft.add(canopy);

      const wingGeo = new THREE.BoxGeometry(0.08, 1.9, 1.45);
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0x111318,
        metalness: 0.6,
        roughness: 0.4,
      });
      const borderGeo = new THREE.EdgesGeometry(wingGeo);
      const borderMat = new THREE.LineBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.75,
      });

      [-0.85, 0.85].forEach((wx) => {
        const wing = new THREE.Mesh(wingGeo, wingMat);
        wing.position.x = wx;
        wing.add(new THREE.LineSegments(borderGeo, borderMat));
        craft.add(wing);
      });

      return craft;
    };

    for (let i = 0; i < fighterCount; i++) {
      const isImperial = i % 2 === 0;
      const accentHex = isImperial ? 0xef4444 : 0x38bdf8;
      const craft = buildTieCraft(accentHex);

      const radius = 14 + (i % 4) * 6.5;
      const angle = (i / fighterCount) * Math.PI * 2;
      const yBase = (i - 3) * 2.8;
      const speed = (0.0045 + (i % 3) * 0.0018) * (isImperial ? 1 : -1);

      craft.scale.setScalar(isMobile ? 0.75 : 0.95);
      starWarsGroup.add(craft);

      fighters.push({
        craft,
        radius,
        angle,
        yBase,
        speed,
        zDepth: -6 - (i % 3) * 9,
      });
    }

    // 3. Laser Bolts (Imperial Crimson & Republic Cyan/Gold streaks)
    const boltCount = isMobile ? 14 : 24;
    const bolts = Array.from({ length: boltCount }, (_, i) => {
      const isRed = i % 2 === 0;
      const colorHex = isRed ? 0xef4444 : 0x38bdf8;
      const geo = new THREE.CylinderGeometry(0.045, 0.045, 2.8, 6);
      geo.rotateX(Math.PI * 0.5);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(geo, mat);

      const resetBolt = (m) => {
        m.position.set(
          (Math.random() - 0.5) * 62,
          (Math.random() - 0.5) * 36,
          -65 + Math.random() * 55
        );
      };
      resetBolt(mesh);
      starWarsGroup.add(mesh);

      return {
        mesh,
        geo,
        mat,
        vz: 1.4 + Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.2,
        resetBolt,
      };
    });

    // 4. 3D Starfield + Hyperdrive Star Streaks
    const starCount = isMobile ? 950 : 1900;
    const starGeo = new THREE.BufferGeometry();
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starPalette = [0xf8fafc, 0xbae6fd, 0xfde68a, 0xfca5a5];
    const tempCol = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 220;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 150;
      starPositions[i * 3 + 2] = -140 + Math.random() * 180;

      tempCol.setHex(starPalette[i % starPalette.length]);
      starColors[i * 3] = tempCol.r;
      starColors[i * 3 + 1] = tempCol.g;
      starColors[i * 3 + 2] = tempCol.b;
    }

    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: isMobile ? 0.55 : 0.45,
      map: starTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    // Hyperdrive elongated streak lines
    const streakCount = isMobile ? 140 : 280;
    const streakPositions = new Float32Array(streakCount * 2 * 3);
    const streakSeeds = Array.from({ length: streakCount }, () => ({
      x: (Math.random() - 0.5) * 140,
      y: (Math.random() - 0.5) * 90,
      z: -150 + Math.random() * 160,
      speed: 1.4 + Math.random() * 1.8,
    }));

    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(streakPositions, 3)
    );
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const streakLines = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(streakLines);

    // Window-level non-blocking interactivity
    const onPointerMove = (e) => {
      stateRef.current.targetPointerX =
        (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      stateRef.current.targetPointerY =
        (e.clientY / (window.innerHeight || 1)) * 2 - 1;
    };

    const onPointerDown = (e) => {
      onPointerMove(e);
      stateRef.current.salvoTrigger = 1;
    };

    const onScroll = () => {
      stateRef.current.scrollY = window.scrollY || 0;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    let isVisible = true;
    const onVisibility = () => {
      isVisible = !document.hidden;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    let rafId;
    const startTime = performance.now();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const elapsed = (now - startTime) * 0.001;
      const st = stateRef.current;

      st.pointerX += (st.targetPointerX - st.pointerX) * 0.05;
      st.pointerY += (st.targetPointerY - st.pointerY) * 0.05;

      const targetHyper = st.hyperdrive ? 1 : 0;
      st.hyperIntensity += (targetHyper - st.hyperIntensity) * 0.06;

      if (st.salvoTrigger > 0) {
        st.salvoTrigger = Math.max(0, st.salvoTrigger - 0.03);
      }

      const speedMult = 1 + st.hyperIntensity * 3.4 + st.salvoTrigger * 1.4;

      // Scene drift + pointer & scroll parallax
      const driftX = st.autoDrift ? Math.sin(elapsed * 0.22) * 4.5 : 0;
      const driftY = st.autoDrift ? Math.cos(elapsed * 0.17) * 2.5 : 0;

      starWarsGroup.position.x = driftX - st.pointerX * 5.5;
      starWarsGroup.position.y = driftY + st.pointerY * 3.5 - st.scrollY * 0.005;
      starWarsGroup.rotation.y =
        (st.autoDrift ? Math.sin(elapsed * 0.12) * 0.18 : 0) + st.pointerX * 0.28;
      starWarsGroup.rotation.x = -st.pointerY * 0.18 + st.scrollY * 0.0002;

      // Rotate planetary battle station & orbital ring
      stationMesh.rotation.y += 0.002 * speedMult;
      orbitalRing.rotation.z += 0.003 * speedMult;
      dishCore.lookAt(camera.position);

      // Move starfighters in 3D orbits
      for (let i = 0; i < fighters.length; i++) {
        const f = fighters[i];
        f.angle += f.speed * speedMult;
        const nextX = Math.cos(f.angle) * f.radius;
        const nextZ = f.zDepth + Math.sin(f.angle) * (f.radius * 0.65);
        const nextY = f.yBase + Math.sin(f.angle * 2) * 2.2;

        const prevX = f.craft.position.x;
        const prevY = f.craft.position.y;
        const prevZ = f.craft.position.z;

        f.craft.position.set(nextX, nextY, nextZ);
        if (Math.hypot(nextX - prevX, nextY - prevY, nextZ - prevZ) > 0.0001) {
          f.craft.lookAt(
            nextX + (nextX - prevX),
            nextY + (nextY - prevY),
            nextZ + (nextZ - prevZ)
          );
        }
      }

      // Advance laser bolts
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        b.mesh.position.z += b.vz * speedMult;
        b.mesh.position.x += b.vx * speedMult;
        b.mesh.position.y += b.vy * speedMult;
        if (b.mesh.position.z > 42) {
          b.resetBolt(b.mesh);
        }
      }

      // Advance starfield toward camera
      const sPos = starGeo.getAttribute("position");
      for (let i = 0; i < starCount; i++) {
        sPos.array[i * 3 + 2] += (0.28 + st.hyperIntensity * 2.6) * speedMult;
        if (sPos.array[i * 3 + 2] > 45) {
          sPos.array[i * 3 + 2] = -155;
        }
      }
      sPos.needsUpdate = true;

      // Update hyperdrive streaks
      streakMat.opacity = Math.min(0.82, st.hyperIntensity * 0.85);
      if (st.hyperIntensity > 0.02) {
        const lPos = streakGeo.getAttribute("position");
        const streakLen = 6 + st.hyperIntensity * 22;
        for (let i = 0; i < streakCount; i++) {
          const seed = streakSeeds[i];
          seed.z += seed.speed * (1.8 + st.hyperIntensity * 4.5);
          if (seed.z > 40) {
            seed.z = -160;
          }
          const idx = i * 6;
          lPos.array[idx] = seed.x;
          lPos.array[idx + 1] = seed.y;
          lPos.array[idx + 2] = seed.z;

          lPos.array[idx + 3] = seed.x;
          lPos.array[idx + 4] = seed.y;
          lPos.array[idx + 5] = seed.z - streakLen;
        }
        lPos.needsUpdate = true;
      }

      camera.lookAt(0, -st.scrollY * 0.004, 0);
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);

      stationGeo.dispose();
      stationMat.dispose();
      trenchGeo.dispose();
      trenchMat.dispose();
      dishGeo.dispose();
      dishMat.dispose();
      dishCoreGeo.dispose();
      dishCoreMat.dispose();
      orbitalRingGeo.dispose();
      orbitalRingMat.dispose();
      fighters.forEach((f) => {
        f.craft.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
      });
      bolts.forEach((b) => {
        b.geo.dispose();
        b.mat.dispose();
      });
      starGeo.dispose();
      starMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      starTexture.dispose();
      renderer.dispose();
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        pointerEvents: "none",
      }}
    >
      <div
        ref={containerRef}
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
        }}
      />

      {/* Compact Star Wars Control Pill */}
      <div
        style={{
          position: "fixed",
          top: "14px",
          right: "14px",
          zIndex: 20,
          display: "flex",
          alignItems: "center",
          gap: "6px",
          padding: "5px 9px",
          borderRadius: "10px",
          background: "rgba(10, 12, 18, 0.8)",
          border: "1px solid rgba(212, 175, 55, 0.35)",
          backdropFilter: "blur(8px)",
          pointerEvents: "auto",
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: "11px",
          color: "#f5ecd7",
        }}
      >
        <button
          type="button"
          onClick={() => setHyperdrive((h) => !h)}
          style={{
            padding: "4px 8px",
            borderRadius: "6px",
            border: "1px solid rgba(56, 189, 248, 0.65)",
            background: hyperdrive
              ? "rgba(2, 132, 199, 0.45)"
              : "rgba(255, 255, 255, 0.05)",
            color: hyperdrive ? "#e0f2fe" : "#93c5fd",
            cursor: "pointer",
            fontWeight: 700,
          }}
        >
          {hyperdrive ? "Hyper: ON" : "Hyperdrive"}
        </button>

        <button
          type="button"
          onClick={() => setSalvoCount((c) => c + 1)}
          style={{
            padding: "4px 8px",
            borderRadius: "6px",
            border: "1px solid rgba(248, 113, 113, 0.65)",
            background: "rgba(153, 27, 27, 0.65)",
            color: "#fef3c7",
            cursor: "pointer",
            fontWeight: 700,
          }}
        >
          Laser Burst
        </button>

        <button
          type="button"
          onClick={() => setAutoDrift((d) => !d)}
          style={{
            padding: "4px 8px",
            borderRadius: "6px",
            border: "1px solid rgba(212, 175, 55, 0.3)",
            background: autoDrift
              ? "rgba(212, 175, 55, 0.2)"
              : "rgba(255, 255, 255, 0.05)",
            color: "#f5c84c",
            cursor: "pointer",
          }}
        >
          {autoDrift ? "Drift: ON" : "Drift: OFF"}
        </button>
      </div>
    </div>
  );
};

export default SpaceBackground;
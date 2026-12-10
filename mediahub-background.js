/* CyberAlfa Media Hub — shared animated background.
   Self-contained decorative layer. It does not read or modify app/Firebase data. */
(() => {
  'use strict';

  const canvas = document.createElement('canvas');
  canvas.id = 'cyberalfa-3d-background';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loadThree(onReady) {
    if (window.THREE) return onReady();
    const loader = document.createElement('script');
    loader.src = THREE_URL;
    loader.async = true;
    loader.onload = onReady;
    loader.onerror = () => { canvas.style.display = 'none'; };
    document.head.appendChild(loader);
  }

  function startScene() {
    if (!window.THREE) return;

    let renderer;
    try {
      const smallScreen = window.matchMedia('(max-width: 700px)').matches;
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !smallScreen,
        alpha: true,
        powerPreference: 'low-power'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, smallScreen ? 1.35 : 1.7));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.setClearColor(0x000000, 0);
    } catch (error) {
      canvas.style.display = 'none';
      return;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030504, 0.0105);

    const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 180);
    camera.position.set(0, 5.5, 25);

    function makeGlowTexture() {
      const glowCanvas = document.createElement('canvas');
      glowCanvas.width = glowCanvas.height = 64;
      const context = glowCanvas.getContext('2d');
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(.22, 'rgba(220,255,235,.88)');
      gradient.addColorStop(.58, 'rgba(52,211,153,.25)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(glowCanvas);
    }

    const isMobile = window.matchMedia('(max-width: 700px)').matches;
    const columns = isMobile ? 44 : 70;
    const rows = isMobile ? 34 : 60;
    const count = columns * rows;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const galaxy = new Float32Array(count * 3);
    const galaxyColors = new Float32Array(count * 3);
    const sphere = new Float32Array(count * 3);
    const sphereColors = new Float32Array(count * 3);
    const tunnel = new Float32Array(count * 3);
    const wave = new Float32Array(count * 3);
    const waveColors = new Float32Array(count * 3);

    const coreColor = new THREE.Color('#ecfccb');
    const greenColor = new THREE.Color('#34d399');
    const deepColor = new THREE.Color('#065f46');
    const whiteColor = new THREE.Color('#e2e8f0');
    const tempColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const offset = i * 3;
      const radius = Math.pow(Math.random(), 1.32) * 14 + .25;
      const branch = (i % 5) / 5 * Math.PI * 2;
      const spin = radius * .64;
      const spread = (Math.random() - .5) * (.42 + radius * .075);
      galaxy[offset] = Math.cos(branch + spin) * radius + spread;
      galaxy[offset + 1] = (Math.random() - .5) * (1.15 / (1 + radius * .18));
      galaxy[offset + 2] = Math.sin(branch + spin) * radius + (Math.random() - .5) * .8;

      tempColor.copy(coreColor)
        .lerp(greenColor, Math.min(1, radius / 9))
        .lerp(deepColor, Math.max(0, (radius - 8) / 7));
      galaxyColors[offset] = tempColor.r;
      galaxyColors[offset + 1] = tempColor.g;
      galaxyColors[offset + 2] = tempColor.b;

      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const sphereRadius = 7.2 + Math.random() * 4.5;
      sphere[offset] = sphereRadius * Math.sin(phi) * Math.cos(theta);
      sphere[offset + 1] = sphereRadius * Math.sin(phi) * Math.sin(theta);
      sphere[offset + 2] = sphereRadius * Math.cos(phi);

      tempColor.copy(Math.random() > .2 ? whiteColor : greenColor);
      sphereColors[offset] = tempColor.r;
      sphereColors[offset + 1] = tempColor.g;
      sphereColors[offset + 2] = tempColor.b;

      tunnel[offset] = (Math.random() - .5) * 44;
      tunnel[offset + 1] = (Math.random() - .5) * 34;
      tunnel[offset + 2] = (Math.random() - .5) * 48;

      const gx = (i % columns) - columns / 2;
      const gz = Math.floor(i / columns) - rows / 2;
      wave[offset] = gx * .58 + (Math.random() - .5) * .14;
      wave[offset + 1] = -3.8;
      wave[offset + 2] = gz * .58 + (Math.random() - .5) * .14;

      tempColor.copy(Math.random() > .16 ? whiteColor : greenColor);
      waveColors[offset] = tempColor.r;
      waveColors[offset + 1] = tempColor.g;
      waveColors[offset + 2] = tempColor.b;

      positions[offset] = galaxy[offset];
      positions[offset + 1] = galaxy[offset + 1];
      positions[offset + 2] = galaxy[offset + 2];
      colors[offset] = galaxyColors[offset];
      colors[offset + 1] = galaxyColors[offset + 1];
      colors[offset + 2] = galaxyColors[offset + 2];
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: isMobile ? .30 : .34,
      map: makeGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: .9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    const coreMaterial = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0 });
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 28), coreMaterial);
    scene.add(core);

    let targetProgress = 0;
    let smoothProgress = 0;
    let pointerX = 0;
    let pointerY = 0;
    let currentPointerX = 0;
    let currentPointerY = 0;
    let frameId = 0;
    let lastRender = 0;
    const clock = new THREE.Clock();
    const scratch = new THREE.Vector3();

    function clamp01(value) { return Math.max(0, Math.min(1, value)); }
    function smoothstep(min, max, value) {
      const x = clamp01((value - min) / (max - min));
      return x * x * (3 - 2 * x);
    }

    function updateScroll() {
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      targetProgress = maxScroll > 0 ? clamp01(window.scrollY / maxScroll) : 0;
    }
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });

    window.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      pointerX = (event.clientX / Math.max(1, window.innerWidth) - .5) * 2;
      pointerY = (event.clientY / Math.max(1, window.innerHeight) - .5) * 2;
    }, { passive: true });

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      updateScroll();
    }, { passive: true });

    function renderFrame(time) {
      if (document.hidden || (reducedMotion && lastRender)) {
        frameId = 0;
        return;
      }
      frameId = requestAnimationFrame(renderFrame);
      if (!reducedMotion && time - lastRender < (isMobile ? 32 : 16)) return;
      lastRender = time;

      const elapsed = clock.getElapsedTime();
      if (!reducedMotion) smoothProgress += (targetProgress - smoothProgress) * .055;
      const toSphere = reducedMotion ? 0 : smoothstep(.07, .29, smoothProgress);
      const toTunnel = reducedMotion ? 0 : smoothstep(.36, .55, smoothProgress);
      const toWave = reducedMotion ? 0 : smoothstep(.60, .78, smoothProgress);

      const positionAttribute = geometry.attributes.position;
      const colorAttribute = geometry.attributes.color;
      const positionArray = positionAttribute.array;
      const colorArray = colorAttribute.array;

      for (let i = 0; i < count; i++) {
        const offset = i * 3;
        let x = galaxy[offset] + (sphere[offset] - galaxy[offset]) * toSphere;
        let y = galaxy[offset + 1] + (sphere[offset + 1] - galaxy[offset + 1]) * toSphere;
        let z = galaxy[offset + 2] + (sphere[offset + 2] - galaxy[offset + 2]) * toSphere;

        x += (tunnel[offset] - x) * toTunnel;
        y += (tunnel[offset + 1] - y) * toTunnel;
        z += (tunnel[offset + 2] - z) * toTunnel;

        const waveX = wave[offset];
        const waveZ = wave[offset + 2];
        const waveY = wave[offset + 1]
          + Math.sin(waveX * .26 + elapsed * .9) * 1.25
          + Math.cos(waveZ * .28 + elapsed * .78) * 1.05;

        positionArray[offset] = x + (waveX - x) * toWave;
        positionArray[offset + 1] = y + (waveY - y) * toWave;
        positionArray[offset + 2] = z + (waveZ - z) * toWave;

        let red = galaxyColors[offset] + (sphereColors[offset] - galaxyColors[offset]) * toSphere;
        let green = galaxyColors[offset + 1] + (sphereColors[offset + 1] - galaxyColors[offset + 1]) * toSphere;
        let blue = galaxyColors[offset + 2] + (sphereColors[offset + 2] - galaxyColors[offset + 2]) * toSphere;
        colorArray[offset] = red + (waveColors[offset] - red) * toWave;
        colorArray[offset + 1] = green + (waveColors[offset + 1] - green) * toWave;
        colorArray[offset + 2] = blue + (waveColors[offset + 2] - blue) * toWave;
      }

      positionAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
      particles.rotation.y = elapsed * (1 - toWave) * .12;
      particles.rotation.x = .24 * (1 - toSphere) * (1 - toWave);

      coreMaterial.opacity = Math.max(0, Math.sin(smoothstep(.12, .62, smoothProgress) * Math.PI)) * .20;
      const coreScale = .82 + toTunnel * .82 + Math.sin(elapsed * 2.1) * .045;
      core.scale.setScalar(coreScale);

      if (!reducedMotion) {
        currentPointerX += (pointerX - currentPointerX) * .035;
        currentPointerY += (pointerY - currentPointerY) * .035;
      }
      const cameraY = THREE.MathUtils.lerp(5.4, .8, toSphere) + toWave * 2.4;
      const cameraZ = THREE.MathUtils.lerp(25, 21, toSphere) - toTunnel * 5 + toWave * 8;
      camera.position.x += (currentPointerX * 1.25 - camera.position.x) * .025;
      camera.position.y += (cameraY - currentPointerY * .85 - camera.position.y) * .035;
      camera.position.z += (cameraZ - camera.position.z) * .035;
      camera.lookAt(0, toWave * -1.1, 0);

      renderer.render(scene, camera);
    }

    function resume() {
      if (!frameId) frameId = requestAnimationFrame(renderFrame);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
      } else {
        updateScroll();
        resume();
      }
    });

    // Draw immediately so the background is present before the first animation frame.
    renderer.render(scene, camera);
    resume();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadThree(startScene), { once: true });
  } else {
    loadThree(startScene);
  }
})();

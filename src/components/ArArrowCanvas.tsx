import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ArArrowCanvasProps {
  /** Relative horizontal yaw in degrees: 0 = straight ahead, +90 = right, -90 = left */
  relativeYawDeg: number;
  /** Vertical tilt in degrees: +32 = stairs/elevator up, -32 = down, 0 = flat */
  pitchDeg: number;
  /** True when user has reached the target room/stand */
  arrived: boolean;
  /** Distance to next waypoint in meters (used for subtle pulse speed) */
  distanceMeters: number;
  /** Changes whenever a new turn instruction becomes active to trigger a short fade-in */
  transitionKey: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Erstellt einen mehrteiligen festlichen 3D-AR-Navigationspfeil (Gold & Weihnachtsrot)
 * als THREE.Group mit ExtrudeGeometry-Fasen, Emaille-Einlage, Leit-Chevrons und Kompassring.
 */
function buildFestiveArArrow(): {
  root: THREE.Group;
  arrowBody: THREE.Group;
  ringGroup: THREE.Group;
  chevronGroup: THREE.Group;
  arrivalStar: THREE.Group;
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] };
} {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const root = new THREE.Group();
  const arrowBody = new THREE.Group();
  root.add(arrowBody);

  // Materials: deliberate metalness/roughness contrast (>= 0.25 delta), transparent enabled for smooth instruction fade-in
  const brushedGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4c44e,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    emissive: 0x5c3a04,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 1,
  });

  const crimsonEnamelMat = new THREE.MeshStandardMaterial({
    color: 0xc8232c,
    metalness: 0.15,
    roughness: 0.48,
    emissive: 0x7a1118,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 1,
  });

  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    metalness: 0.4,
    roughness: 0.25,
    emissive: 0xffc857,
    emissiveIntensity: 0.62,
    transparent: true,
    opacity: 1,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: 0x7c5b1e,
    metalness: 0.85,
    roughness: 0.35,
    transparent: true,
    opacity: 1,
  });

  materials.push(brushedGoldMat, crimsonEnamelMat, warmGlowMat, darkBrassMat);

  // 1. Primary silhouette: Outer beveled gold arrow pointing along -Z (forward into scene)
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, 1.38); // Tip
  outerShape.lineTo(0.86, 0.26); // Right wing outer
  outerShape.lineTo(0.36, 0.26); // Right notch
  outerShape.lineTo(0.36, -1.08); // Right tail
  outerShape.lineTo(0, -0.84); // Rear chevron indent
  outerShape.lineTo(-0.36, -1.08); // Left tail
  outerShape.lineTo(-0.36, 0.26); // Left notch
  outerShape.lineTo(-0.86, 0.26); // Left wing outer
  outerShape.closePath();

  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  outerGeo.center();
  // Rotate so shape's +Y tip points forward along -Z, lying horizontal on XZ plane
  outerGeo.rotateX(-Math.PI / 2);
  geometries.push(outerGeo);

  const outerMesh = new THREE.Mesh(outerGeo, brushedGoldMat);
  arrowBody.add(outerMesh);

  // 2. Secondary read: Crimson festive enamel inlay raised slightly on top & bottom
  const inlayShape = new THREE.Shape();
  inlayShape.moveTo(0, 1.06);
  inlayShape.lineTo(0.56, 0.35);
  inlayShape.lineTo(0.22, 0.35);
  inlayShape.lineTo(0.22, -0.86);
  inlayShape.lineTo(0, -0.68);
  inlayShape.lineTo(-0.22, -0.86);
  inlayShape.lineTo(-0.22, 0.35);
  inlayShape.lineTo(-0.56, 0.35);
  inlayShape.closePath();

  const inlayGeo = new THREE.ExtrudeGeometry(inlayShape, {
    depth: 0.31,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  inlayGeo.center();
  inlayGeo.rotateX(-Math.PI / 2);
  geometries.push(inlayGeo);

  const inlayMesh = new THREE.Mesh(inlayGeo, crimsonEnamelMat);
  arrowBody.add(inlayMesh);

  // 3. Accent detail: Glowing golden spine ridge + side fin rails
  const spineGeo = new THREE.BoxGeometry(0.11, 0.39, 1.48);
  geometries.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, warmGlowMat);
  spineMesh.position.set(0, 0.01, -0.02);
  arrowBody.add(spineMesh);

  // Tip beacon jewel
  const tipGeo = new THREE.OctahedronGeometry(0.15, 0);
  geometries.push(tipGeo);
  const tipMesh = new THREE.Mesh(tipGeo, warmGlowMat);
  tipMesh.position.set(0, 0.02, -1.52);
  tipMesh.scale.set(0.85, 0.85, 1.35);
  arrowBody.add(tipMesh);

  // 4. Trailing animated chevrons behind the arrow
  const chevronGroup = new THREE.Group();
  arrowBody.add(chevronGroup);

  const chevShape = new THREE.Shape();
  chevShape.moveTo(0, 0.28);
  chevShape.lineTo(0.42, -0.08);
  chevShape.lineTo(0.32, -0.18);
  chevShape.lineTo(0, 0.1);
  chevShape.lineTo(-0.32, -0.18);
  chevShape.lineTo(-0.42, -0.08);
  chevShape.closePath();

  const chevGeo = new THREE.ExtrudeGeometry(chevShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  chevGeo.center();
  chevGeo.rotateX(-Math.PI / 2);
  geometries.push(chevGeo);

  for (let i = 0; i < 2; i++) {
    const cMesh = new THREE.Mesh(chevGeo, warmGlowMat);
    cMesh.position.set(0, 0, 1.42 + i * 0.45);
    cMesh.scale.setScalar(1 - i * 0.16);
    chevronGroup.add(cMesh);
  }

  // 5. Floating brass & gold orientation ring underneath the arrow
  const ringGroup = new THREE.Group();
  ringGroup.position.set(0, -0.68, 0);
  root.add(ringGroup);

  const mainRingGeo = new THREE.TorusGeometry(1.05, 0.032, 12, 48);
  mainRingGeo.rotateX(Math.PI / 2);
  geometries.push(mainRingGeo);
  const mainRing = new THREE.Mesh(mainRingGeo, darkBrassMat);
  ringGroup.add(mainRing);

  const accentArcGeo = new THREE.TorusGeometry(1.16, 0.022, 10, 28, Math.PI * 0.45);
  accentArcGeo.rotateX(Math.PI / 2);
  geometries.push(accentArcGeo);
  const arc1 = new THREE.Mesh(accentArcGeo, brushedGoldMat);
  const arc2 = new THREE.Mesh(accentArcGeo, brushedGoldMat);
  arc2.rotation.y = Math.PI;
  ringGroup.add(arc1, arc2);

  // 6. Arrival festive 8-point Christmas star (shown when arrived)
  const arrivalStar = new THREE.Group();
  arrivalStar.visible = false;
  root.add(arrivalStar);

  const starShape = new THREE.Shape();
  const points = 8;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 1.05 : 0.44;
    const angle = (i * Math.PI) / points;
    const sx = Math.cos(angle) * r;
    const sy = Math.sin(angle) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  starGeo.center();
  geometries.push(starGeo);

  const starMesh = new THREE.Mesh(starGeo, brushedGoldMat);
  const starCoreGeo = new THREE.OctahedronGeometry(0.42, 0);
  geometries.push(starCoreGeo);
  const starCore = new THREE.Mesh(starCoreGeo, crimsonEnamelMat);
  arrivalStar.add(starMesh, starCore);

  return {
    root,
    arrowBody,
    ringGroup,
    chevronGroup,
    arrivalStar,
    disposables: { geometries, materials },
  };
}

export function ArArrowCanvas({
  relativeYawDeg,
  pitchDeg,
  arrived,
  distanceMeters,
  transitionKey,
}: ArArrowCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  // Store latest navigation state in ref so WebGLRenderer mounts once and never resets
  const transitionStartedAtRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : 0,
  );
  const lastPropTransitionKeyRef = useRef<string>(transitionKey);
  if (lastPropTransitionKeyRef.current !== transitionKey) {
    lastPropTransitionKeyRef.current = transitionKey;
    transitionStartedAtRef.current =
      typeof performance !== 'undefined' ? performance.now() : 0;
  }

  const stateRef = useRef({
    relativeYawDeg,
    pitchDeg,
    arrived,
    distanceMeters,
    transitionKey,
    transitionStartedAt: transitionStartedAtRef.current,
  });
  stateRef.current = {
    relativeYawDeg,
    pitchDeg,
    arrived,
    distanceMeters,
    transitionKey,
    transitionStartedAt: transitionStartedAtRef.current,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('data-testid', 'ar-three-canvas');

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio PBR environment reflections so gold shines warmly on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 100);
    const updateCameraForAspect = (w: number, h: number) => {
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      // Frame the full beveled arrow, tip jewel, trailing chevrons, and compass ring cleanly even at ±90° yaw
      const distZ = nextAspect < 0.72 ? 9.4 : 5.2;
      const posY = nextAspect < 0.72 ? 2.55 : 1.7;
      camera.position.set(0, posY, distZ);
      camera.lookAt(0, 0.2, 0);
      camera.updateProjectionMatrix();
    };
    updateCameraForAspect(width, height);
    renderer.setSize(width, height, false);

    // Warm/Cool 3-point lighting rig
    const keyLight = new THREE.DirectionalLight(0xfff1d0, 2.5);
    keyLight.position.set(3.2, 5.5, 4.2);
    scene.add(keyLight);

    const hemiFill = new THREE.HemisphereLight(0xd9ecff, 0x1b3328, 1.25);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0xffb74d, 1.7);
    rimLight.position.set(-3.5, 2.2, -3.8);
    scene.add(rimLight);

    const { root, arrowBody, ringGroup, chevronGroup, arrivalStar, disposables } =
      buildFestiveArArrow();
    root.position.set(0, 0.34, 0);
    scene.add(root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    const handleContextRestored = () => {
      setWebglFallback(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 1);
        const h = Math.max(Math.floor(entry.contentRect.height), 1);
        updateCameraForAspect(w, h);
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentYawRad = THREE.MathUtils.degToRad(-stateRef.current.relativeYawDeg);
    let currentPitchRad = THREE.MathUtils.degToRad(stateRef.current.pitchDeg);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const fadeDurationMs = 340;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 85);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = window.setTimeout(cb, 95);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.12);
      lastTime = now;
      elapsed += dt;

      const {
        relativeYawDeg: targetYawDeg,
        pitchDeg: targetPitchDeg,
        arrived: isArrived,
        transitionStartedAt,
      } = stateRef.current;

      // Wall-clock short fade-in (340ms cubic ease-out) whenever a new turn instruction activates
      const rawFade = reducedMotion
        ? 1
        : Math.max(0, Math.min(1, (now - transitionStartedAt) / fadeDurationMs));
      const easedFade = reducedMotion ? 1 : 1 - Math.pow(1 - rawFade, 3);
      const opacity = reducedMotion ? 1 : 0.12 + 0.88 * easedFade;
      for (const mat of disposables.materials) {
        mat.opacity = opacity;
        mat.depthWrite = opacity >= 0.65;
      }
      const enterScale = 0.88 + 0.12 * easedFade;
      root.scale.setScalar(enterScale);
      const enterLiftY = (1 - easedFade) * -0.14;

      // Positive relativeYawDeg means target is to the right -> rotate arrow clockwise (-Y in Three.js)
      const targetYawRad = THREE.MathUtils.degToRad(-targetYawDeg);
      // Shortest angular interpolation around the circle
      let yawDiff = targetYawRad - currentYawRad;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      currentYawRad += yawDiff * (1 - Math.exp(-8 * dt));

      const targetPitchRad = THREE.MathUtils.degToRad(targetPitchDeg);
      currentPitchRad = THREE.MathUtils.damp(currentPitchRad, targetPitchRad, 7, dt);

      arrowBody.visible = !isArrived;
      arrivalStar.visible = isArrived;

      const bobAmp = reducedMotion ? 0 : 0.11;
      const bobY = Math.sin(elapsed * 2.4) * bobAmp;
      root.position.y = 0.34 + bobY + enterLiftY;

      if (isArrived) {
        arrivalStar.rotation.y = elapsed * (reducedMotion ? 0.2 : 1.1);
        arrivalStar.rotation.z = Math.sin(elapsed * 1.4) * 0.08;
      } else {
        arrowBody.rotation.set(0, 0, 0);
        arrowBody.rotation.order = 'YXZ';
        arrowBody.rotation.y = currentYawRad;
        // Tilt nose up when going upstairs (+pitch) or down when going downstairs (-pitch)
        const stairPulse =
          targetPitchDeg !== 0 && !reducedMotion
            ? Math.sin(elapsed * 3.6) * 0.08
            : 0;
        arrowBody.rotation.x = currentPitchRad + stairPulse;

        // Subtle forward gliding motion of trailing chevrons
        chevronGroup.children.forEach((child, idx) => {
          const wave = reducedMotion ? 0 : Math.sin(elapsed * 4.2 - idx * 1.1) * 0.09;
          child.position.z = 1.42 + idx * 0.45 - wave;
        });
      }

      ringGroup.rotation.y = elapsed * (reducedMotion ? 0.1 : 0.45);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFallback) {
    return (
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
        aria-label="2D-Pfeil-Fallback"
        data-transition-key={transitionKey}
      >
        <div key={transitionKey} className="arrow-fade-in">
          <div
            className="flex flex-col items-center gap-2 transition-transform duration-200"
            style={{ transform: `rotate(${relativeYawDeg}deg)` }}
          >
            <svg width="128" height="128" viewBox="0 0 120 120" fill="none">
              <path
                d="M60 12 L102 64 H75 V106 L60 94 L45 106 V64 H18 Z"
                fill="#F3C969"
                stroke="#C8232C"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="ar-arrow-overlay"
      data-transition-key={transitionKey}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
      aria-hidden="true"
    />
  );
}

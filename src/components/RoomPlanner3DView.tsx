import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatNumber } from '../utils/format';

type FloorStyle = 'parquet' | 'laminate' | 'tile-warm' | 'tile-slate' | 'concrete';
type CameraPreset = 'iso' | 'inside' | 'top';

const FLOOR_PRESETS: { id: FloorStyle; label: string; swatch: string; price: number }[] = [
  { id: 'parquet', label: 'Eman parket', swatch: '#A67C52', price: 380000 },
  { id: 'laminate', label: 'Och laminat', swatch: '#C9AE8C', price: 145000 },
  { id: 'tile-warm', label: 'Travertin kafel', swatch: '#C7BDAE', price: 195000 },
  { id: 'tile-slate', label: 'To‘q keramogranit', swatch: '#4B5563', price: 215000 },
  { id: 'concrete', label: 'Silliq beton', swatch: '#7C8594', price: 110000 },
];

const WALL_SWATCHES = [
  { label: 'Issiq oq', color: '#E8E4DC' },
  { label: 'Kulrang tosh', color: '#C9CFD6' },
  { label: 'Ko‘k-kulrang', color: '#8FA3B8' },
  { label: 'To‘q navy', color: '#24344D' },
  { label: 'Qum rang', color: '#D6C4AB' },
  { label: 'Zaytun', color: '#9BA596' },
];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createProceduralFloorTexture(
  style: FloorStyle,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (style === 'parquet' || style === 'laminate') {
    const base = style === 'parquet' ? ['#9E7348', '#8C6239', '#B1875B', '#946B43'] : ['#CBB08E', '#BFA27D', '#D3BB9B', '#B69974'];
    ctx.fillStyle = base[0];
    ctx.fillRect(0, 0, size, size);
    const rows = style === 'parquet' ? 8 : 6;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = style === 'parquet' ? 4 : 2;
      const colW = size / cols;
      const offset = (r % 2) * (colW / 2);
      for (let c = -1; c <= cols; c++) {
        const idx = Math.abs(r * 3 + c * 7) % base.length;
        ctx.fillStyle = base[idx];
        ctx.fillRect(c * colW + offset + 1, r * rowH + 1, colW - 2, rowH - 2);
        // Subtle wood grain
        ctx.strokeStyle = 'rgba(40,22,8,0.12)';
        ctx.lineWidth = 1;
        for (let g = 0; g < 6; g++) {
          const gy = r * rowH + 6 + g * ((rowH - 12) / 6);
          ctx.beginPath();
          ctx.moveTo(c * colW + offset, gy);
          ctx.lineTo(c * colW + offset + colW, gy + ((g % 2 === 0 ? 1 : -1) * 1.5));
          ctx.stroke();
        }
      }
    }
  } else if (style === 'tile-warm' || style === 'tile-slate') {
    const grout = style === 'tile-warm' ? '#9C9488' : '#262E3A';
    const tiles = style === 'tile-warm' ? ['#CFC6B8', '#C6BCAD', '#D4CCC0'] : ['#4E5866', '#454F5C', '#55606F'];
    ctx.fillStyle = grout;
    ctx.fillRect(0, 0, size, size);
    const grid = 2;
    const cell = size / grid;
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        ctx.fillStyle = tiles[(x + y * 2) % tiles.length];
        ctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
        // Subtle mineral speckles
        ctx.fillStyle = style === 'tile-warm' ? 'rgba(90,75,55,0.08)' : 'rgba(255,255,255,0.04)';
        for (let s = 0; s < 35; s++) {
          const sx = x * cell + 8 + ((s * 53 + x * 17) % (cell - 16));
          const sy = y * cell + 8 + ((s * 97 + y * 29) % (cell - 16));
          ctx.fillRect(sx, sy, 3, 2);
        }
      }
    }
  } else {
    ctx.fillStyle = '#7E8794';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      const px = (i * 73) % size;
      const py = (i * 139) % size;
      const shade = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.06)';
      ctx.fillStyle = shade;
      ctx.fillRect(px, py, 8 + (i % 9), 5 + (i % 6));
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, repeatX / 2), Math.max(1, repeatY / 2));
  tex.anisotropy = Math.min(8, maxAniso || 1);
  return tex;
}

export function RoomPlanner3DView() {
  const { queueMaterialsForEstimate } = useStore();
  const mountRef = useRef<HTMLDivElement>(null);

  const [length, setLength] = useState(5.2);
  const [width, setWidth] = useState(4.2);
  const [height, setHeight] = useState(2.9);
  const [wallColor, setWallColor] = useState('#E8E4DC');
  const [floorStyle, setFloorStyle] = useState<FloorStyle>('parquet');
  const [ceilingColor, setCeilingColor] = useState('#F2F4F7');
  const [dockOpen, setDockOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'dims' | 'materials' | 'camera'>('dims');
  const [preset, setPreset] = useState<CameraPreset>('iso');
  const [webglError, setWebglError] = useState<string | null>(null);

  const sceneStateRef = useRef<{
    roomGroup: THREE.Group | null;
    requestRender: (() => void) | null;
    setCameraPreset: ((p: CameraPreset) => void) | null;
    floorTex: THREE.CanvasTexture | null;
    maxAniso: number;
    isSoftwareGl: boolean;
  }>({
    roomGroup: null,
    requestRender: null,
    setCameraPreset: null,
    floorTex: null,
    maxAniso: 1,
    isSoftwareGl: false,
  });

  // Live architectural calculations from 3D dimensions
  const metrics = useMemo(() => {
    const floorArea = length * width;
    const ceilingArea = floorArea;
    const wallArea = Math.max(0, 2 * (length + width) * height - (1.8 + 2.4)); // minus door & window approx
    const volume = floorArea * height;
    return { floorArea, ceilingArea, wallArea, volume };
  }, [length, width, height]);

  // Mount Three.js renderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.error('WebGL ishga tushirish xatosi:', err);
      setWebglError(
        err instanceof Error ? err.message : 'Brauzerda WebGL qo‘llab-quvvatlanmadi.'
      );
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1221');
    scene.fog = new THREE.Fog('#0B1221', 18, 42);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 800) / (container.clientHeight || 520),
      0.1,
      100
    );
    camera.position.set(7.2, 5.2, 7.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.1, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.2;
    controls.maxDistance = 18;
    controls.update();

    // Studio warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#BFD7FF', '#2C3340', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF1DC', 1.65);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7DD3FC', 0.55);
    rimLight.position.set(-6, 5, -6);
    scene.add(rimLight);

    // Subtle architectural floor reference grid outside room
    const grid = new THREE.GridHelper(24, 24, '#1E3A5F', '#16243D');
    grid.position.y = -0.06;
    scene.add(grid);

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    // Transition helpers
    const targetCamPos = new THREE.Vector3();
    const targetLookAt = new THREE.Vector3();
    let transitioning = false;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!sync || gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.UNSIGNALED) {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        } else {
          frameId = window.setTimeout(poll, 5);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const requestRender = () => {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame((now) => {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        renderDirty = false;

        if (transitioning) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.z, 7, dt);
          if (
            camera.position.distanceTo(targetCamPos) < 0.04 &&
            controls.target.distanceTo(targetLookAt) < 0.04
          ) {
            transitioning = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const setCameraPreset = (p: CameraPreset) => {
      if (p === 'iso') {
        targetCamPos.set(7.2, 5.2, 7.6);
        targetLookAt.set(0, 1.0, 0);
      } else if (p === 'inside') {
        targetCamPos.set(0, 1.65, 2.35);
        targetLookAt.set(-0.3, 1.15, -2.0);
      } else {
        targetCamPos.set(0, 10.5, 0.25);
        targetLookAt.set(0, 0, 0);
      }
      if (isSoftwareGl) {
        camera.position.copy(targetCamPos);
        controls.target.copy(targetLookAt);
        transitioning = false;
      } else {
        transitioning = true;
      }
      requestRender();
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitioning = false;
    });

    sceneStateRef.current = {
      roomGroup,
      requestRender,
      setCameraPreset,
      floorTex: null,
      maxAniso: renderer.capabilities.getMaxAnisotropy(),
      isSoftwareGl,
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      ro.disconnect();
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.dispose();
      sceneStateRef.current.floorTex?.dispose();
      roomGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild parametric architectural room whenever user adjusts dimensions or finishes
  useEffect(() => {
    const state = sceneStateRef.current;
    const roomGroup = state.roomGroup;
    if (!roomGroup || !state.requestRender) return;

    // Dispose previous meshes
    while (roomGroup.children.length > 0) {
      const child = roomGroup.children[0];
      roomGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
    state.floorTex?.dispose();

    const L = length;
    const W = width;
    const H = height;
    const t = 0.12; // wall thickness

    const floorTex = createProceduralFloorTexture(floorStyle, L, W, state.maxAniso);
    state.floorTex = floorTex;

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: floorStyle === 'tile-warm' || floorStyle === 'tile-slate' ? 0.38 : floorStyle === 'concrete' ? 0.72 : 0.56,
      metalness: floorStyle === 'concrete' ? 0.08 : 0.03,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.88,
      metalness: 0.0,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#F1F5F9',
      roughness: 0.45,
      metalness: 0.05,
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: ceilingColor,
      roughness: 0.92,
      metalness: 0.0,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#D4A843',
      roughness: 0.25,
      metalness: 0.9,
    });
    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.38,
      metalness: 0.75,
    });

    // Floor slab (grounded top at y = 0)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(L + t * 2, 0.1, W + t * 2), new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.85 }));
    slab.position.set(0, -0.05, 0);
    slab.receiveShadow = true;
    roomGroup.add(slab);

    const floorTop = new THREE.Mesh(new THREE.PlaneGeometry(L, W), floorMat);
    floorTop.rotation.x = -Math.PI / 2;
    floorTop.position.y = 0.004;
    floorTop.receiveShadow = true;
    roomGroup.add(floorTop);

    // Back wall (-Z) and Left wall (-X) — cutaway front/right for unobstructed architectural viewing
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(L + t * 2, H, t), wallMat);
    backWall.position.set(0, H / 2, -W / 2 - t / 2);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    roomGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(t, H, W), wallMat);
    leftWall.position.set(-L / 2 - t / 2, H / 2, 0);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    roomGroup.add(leftWall);

    // Low cutaway sill walls on front/right edges to clearly indicate room footprint
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(L + t * 2, 0.14, 0.06), edgeMat);
    frontEdge.position.set(0, 0.07, W / 2 + 0.03);
    roomGroup.add(frontEdge);

    const rightEdge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, W), edgeMat);
    rightEdge.position.set(L / 2 + 0.03, 0.07, 0);
    roomGroup.add(rightEdge);

    // Baseboards (plintus)
    const backPlinth = new THREE.Mesh(new THREE.BoxGeometry(L, 0.1, 0.025), plinthMat);
    backPlinth.position.set(0, 0.05, -W / 2 + 0.013);
    roomGroup.add(backPlinth);

    const leftPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, W), plinthMat);
    leftPlinth.position.set(-L / 2 + 0.013, 0.05, 0);
    roomGroup.add(leftPlinth);

    // Architectural ceiling trim + warm recessed LED cove bar
    const ceilingStripBack = new THREE.Mesh(
      new THREE.BoxGeometry(L - 0.15, 0.06, 0.14),
      ceilingMat
    );
    ceilingStripBack.position.set(0, H - 0.03, -W / 2 + 0.07);
    roomGroup.add(ceilingStripBack);

    const ceilingStripLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, W - 0.15),
      ceilingMat
    );
    ceilingStripLeft.position.set(-L / 2 + 0.07, H - 0.03, 0);
    roomGroup.add(ceilingStripLeft);

    const ledMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });
    const ledBack = new THREE.Mesh(new THREE.BoxGeometry(L - 0.4, 0.02, 0.025), ledMat);
    ledBack.position.set(0, H - 0.065, -W / 2 + 0.1);
    roomGroup.add(ledBack);

    // Composite Window on back wall (-Z)
    const winW = Math.min(2.1, L * 0.44);
    const winH = Math.min(1.55, H * 0.56);
    const winY = Math.min(H - winH / 2 - 0.28, 0.85 + winH / 2);
    const winGroup = new THREE.Group();
    winGroup.position.set(L * 0.14, winY, -W / 2 + 0.02);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#BAE6FD',
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: state.isSoftwareGl ? 0.55 : 0.42,
      transmission: state.isSoftwareGl ? 0 : 0.35,
      ior: 1.5,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.1, winH - 0.1), glassMat);
    glass.position.z = 0.005;
    winGroup.add(glass);

    // Window frame bars
    const frameThick = 0.06;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(winW, frameThick, 0.07), darkFrameMat);
    topBar.position.y = winH / 2 - frameThick / 2;
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.05, 0.16), plinthMat);
    botBar.position.set(0, -winH / 2 + 0.025, 0.04);
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, 0.07), darkFrameMat);
    leftBar.position.x = -winW / 2 + frameThick / 2;
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, 0.07), darkFrameMat);
    rightBar.position.x = winW / 2 - frameThick / 2;
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, winH - 0.08, 0.055), darkFrameMat);
    winGroup.add(topBar, botBar, leftBar, rightBar, midBar);
    roomGroup.add(winGroup);

    // Composite Door on left wall (-X)
    const doorH = Math.min(2.1, H - 0.25);
    const doorW = 0.9;
    const doorGroup = new THREE.Group();
    doorGroup.position.set(-L / 2 + 0.025, 0, W * 0.22);

    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, doorH + 0.06, doorW + 0.12),
      darkFrameMat
    );
    doorFrame.position.y = (doorH + 0.06) / 2;
    doorGroup.add(doorFrame);

    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, doorH, doorW),
      new THREE.MeshStandardMaterial({ color: '#5A4634', roughness: 0.62, metalness: 0.05 })
    );
    doorLeaf.position.set(0.02, doorH / 2, 0);
    doorGroup.add(doorLeaf);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.13), goldMat);
    handle.position.set(0.055, 1.0, -doorW / 2 + 0.12);
    doorGroup.add(handle);
    roomGroup.add(doorGroup);

    // Grounded Composite Furniture: Modern Sofa (for real architectural scale)
    if (L >= 3.2 && W >= 2.8) {
      const sofaGroup = new THREE.Group();
      const sofaW = Math.min(2.1, L * 0.45);
      const sofaD = 0.86;
      const fabricMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92, metalness: 0.0 });
      const legMat = new THREE.MeshStandardMaterial({ color: '#785639', roughness: 0.55 });
      const cushionMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
      const accentPillowMat = new THREE.MeshStandardMaterial({ color: '#C99B35', roughness: 0.88 });

      // 4 legs
      [
        [-sofaW / 2 + 0.12, -sofaD / 2 + 0.12],
        [sofaW / 2 - 0.12, -sofaD / 2 + 0.12],
        [-sofaW / 2 + 0.12, sofaD / 2 - 0.12],
        [sofaW / 2 - 0.12, sofaD / 2 - 0.12],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.16, 8), legMat);
        leg.position.set(lx, 0.08, lz);
        leg.castShadow = true;
        sofaGroup.add(leg);
      });

      const base = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 0.24, sofaD), fabricMat);
      base.position.set(0, 0.28, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 0.5, 0.18), fabricMat);
      back.position.set(0, 0.56, -sofaD / 2 + 0.09);
      back.castShadow = true;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, sofaD), fabricMat);
      armL.position.set(-sofaW / 2 + 0.07, 0.44, 0);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, sofaD), fabricMat);
      armR.position.set(sofaW / 2 - 0.07, 0.44, 0);
      const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.1), accentPillowMat);
      pillow1.position.set(-sofaW / 2 + 0.38, 0.56, -sofaD / 2 + 0.24);
      pillow1.rotation.z = 0.08;
      const seat1 = new THREE.Mesh(new THREE.BoxGeometry((sofaW - 0.32) / 2, 0.12, sofaD - 0.22), cushionMat);
      seat1.position.set(-(sofaW - 0.32) / 4 - 0.01, 0.42, 0.08);
      const seat2 = seat1.clone();
      seat2.position.x = (sofaW - 0.32) / 4 + 0.01;

      sofaGroup.add(base, back, armL, armR, pillow1, seat1, seat2);
      sofaGroup.position.set(-L * 0.12, 0, -W / 2 + sofaD / 2 + 0.18);
      roomGroup.add(sofaGroup);

      // Coffee table
      const tableGroup = new THREE.Group();
      const topMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.28, metalness: 0.15 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.045, 0.6), topMat);
      top.position.y = 0.38;
      top.castShadow = true;
      top.receiveShadow = true;
      tableGroup.add(top);
      [
        [-0.44, -0.22],
        [0.44, -0.22],
        [-0.44, 0.22],
        [0.44, 0.22],
      ].forEach(([tx, tz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), goldMat);
        leg.position.set(tx, 0.18, tz);
        leg.castShadow = true;
        tableGroup.add(leg);
      });
      tableGroup.position.set(-L * 0.12, 0, -W / 2 + sofaD + 0.85);
      roomGroup.add(tableGroup);

      // Standing architectural floor lamp
      const lampGroup = new THREE.Group();
      const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.035, 16), goldMat);
      lBase.position.y = 0.0175;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.48, 10), darkFrameMat);
      pole.position.y = 0.75;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.28, 16, 1, false),
        new THREE.MeshStandardMaterial({ color: '#FDE68A', emissive: '#D4A843', emissiveIntensity: 0.25, roughness: 0.7 })
      );
      shade.position.y = 1.52;
      lampGroup.add(lBase, pole, shade);
      lampGroup.position.set(-L / 2 + 0.45, 0, -W / 2 + 0.45);
      roomGroup.add(lampGroup);
    }

    state.requestRender();
  }, [length, width, height, wallColor, floorStyle, ceilingColor]);

  const handlePreset = (p: CameraPreset) => {
    setPreset(p);
    sceneStateRef.current.setCameraPreset?.(p);
  };

  const handleSendToEstimate = () => {
    const floorPreset = FLOOR_PRESETS.find((f) => f.id === floorStyle) ?? FLOOR_PRESETS[0];
    queueMaterialsForEstimate([
      {
        name: `${floorPreset.label} (3D xona: ${length}×${width} m)`,
        unit: 'm²',
        quantity: Number((metrics.floorArea * 1.1).toFixed(1)),
        unitPrice: floorPreset.price,
      },
      {
        name: 'Ichki devor bo‘yog‘i (2 qatlam, 3D hisob)',
        unit: 'l',
        quantity: Math.ceil((metrics.wallArea * 2) / 9),
        unitPrice: 60000,
      },
      {
        name: 'Shift bo‘yog‘i (3D hisob)',
        unit: 'l',
        quantity: Math.ceil((metrics.ceilingArea * 2) / 9),
        unitPrice: 52000,
      },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Interaktiv 3D xona rejalashtiruvchi
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sichqoncha yoki barmoq bilan aylantiring, kattalashtiring va materiallarni jonli ko‘ring.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSendToEstimate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          O‘lchamlarni smetaga yuborish
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Unobstructed 3D Viewport with Unified Collapsible Bottom Dock */}
      <div className="relative h-[560px] sm:h-[620px] rounded-xl overflow-hidden border border-slate-200 dark:border-[#1E2C47] bg-[#0B1221]">
        {/* Isolated WebGL canvas mount */}
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B1221] p-6 text-center z-10">
            <div className="max-w-sm space-y-2">
              <p className="text-sm font-semibold text-white">3D ko‘rinishni ishga tushirib bo‘lmadi</p>
              <p className="text-xs text-slate-400">
                Ushbu brauzer yoki qurilmada WebGL mavjud emas: {webglError}
              </p>
            </div>
          </div>
        )}

        {/* Minimal Spec Readout Top-Left (solid translucent surface, NO backdrop-blur over WebGL) */}
        <div className="absolute top-3 left-3 px-3.5 py-2 rounded-lg bg-[#080E1A]/90 border border-[#1E2C47] text-xs text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 pointer-events-none">
          <span className="font-mono tabular-nums text-cyan-300">
            {formatNumber(length, 1)}×{formatNumber(width, 1)}×{formatNumber(height, 1)} m
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono tabular-nums">Pol: {formatNumber(metrics.floorArea, 1)} m²</span>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <span className="font-mono tabular-nums hidden sm:inline">Devor: {formatNumber(metrics.wallArea, 1)} m²</span>
          <span className="text-slate-600 hidden md:inline">·</span>
          <span className="font-mono tabular-nums hidden md:inline">Hajm: {formatNumber(metrics.volume, 1)} m³</span>
        </div>

        {/* Collapsible Bottom Control Dock (solid dark surface — zero backdrop-filter over WebGL) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(780px,95%)] flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0F172A]/95 border border-[#1E2C47] text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            {dockOpen ? 'Boshqaruvni yashirish' : 'Boshqaruv paneli'}
          </button>

          {dockOpen && (
            <div className="w-full rounded-xl bg-[#0F172A]/95 border border-[#1E2C47] p-3.5 shadow-2xl space-y-3 text-slate-200">
              {/* Dock Tabs */}
              <div className="flex items-center justify-between gap-2 border-b border-[#1E2C47] pb-2">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['dims', 'O‘lchamlar'],
                      ['materials', 'Rang va material'],
                      ['camera', 'Kamera'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        activeTab === id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLength(5.2);
                    setWidth(4.2);
                    setHeight(2.9);
                    setWallColor('#E8E4DC');
                    setFloorStyle('parquet');
                    setCeilingColor('#F2F4F7');
                    handlePreset('iso');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Tiklash
                </button>
              </div>

              {activeTab === 'dims' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <SliderControl label="Uzunlik" unit="m" value={length} min={2.5} max={9} step={0.1} onChange={setLength} />
                  <SliderControl label="Eni" unit="m" value={width} min={2.5} max={8} step={0.1} onChange={setWidth} />
                  <SliderControl label="Balandlik" unit="m" value={height} min={2.3} max={4.2} step={0.05} onChange={setHeight} />
                </div>
              )}

              {activeTab === 'materials' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] text-slate-400 mb-2">Pol qoplamasi</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {FLOOR_PRESETS.map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => setFloorStyle(fp.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
                            floorStyle === fp.id
                              ? 'border-cyan-400 bg-cyan-500/15 text-white'
                              : 'border-[#1E2C47] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: fp.swatch }} />
                          {fp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400 mb-2">Devor rangi va shift</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {WALL_SWATCHES.map((ws) => (
                        <button
                          key={ws.color}
                          type="button"
                          onClick={() => setWallColor(ws.color)}
                          title={ws.label}
                          className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                            wallColor === ws.color ? 'border-cyan-400 scale-110' : 'border-white/15'
                          }`}
                          style={{ backgroundColor: ws.color }}
                        />
                      ))}
                      <span className="mx-1 text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={() => setCeilingColor((c) => (c === '#F2F4F7' ? '#CBD5E1' : '#F2F4F7'))}
                        className="px-2.5 py-1 rounded-lg border border-[#1E2C47] text-xs text-slate-300 hover:border-slate-500"
                      >
                        Shift: {ceilingColor === '#F2F4F7' ? 'Oq' : 'Kulrang'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'camera' && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {(
                      [
                        ['iso', 'Izometrik ko‘rinish'],
                        ['inside', 'Xona ichidan'],
                        ['top', 'Yuqoridan reja'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handlePreset(id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          preset === id
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'border-[#1E2C47] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Scroll — zoom · Chap tugma — aylantirish · O‘ng tugma — surish
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SliderControl({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-white font-medium">
          {value.toFixed(step < 0.1 ? 2 : 1)} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan-400 cursor-pointer"
      />
    </label>
  );
}

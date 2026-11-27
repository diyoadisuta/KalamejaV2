import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getMaxCalendarDimensions,
  getWireCountForWidth,
  PAPER_THEMES,
  STAND_COLORS,
  STUDIO_BACKDROPS,
  WIRE_COLORS,
} from '../data/calendarData';
import type { CalendarConfig, CameraAngle, PageConfig } from '../types/calendar';
import {
  getSpineWireWidthCm,
  renderPageTextureCanvas,
  renderStandFrontCanvas,
} from '../utils/exportMockup';

export interface SheetSizeCm {
  widthCm: number;
  heightCm: number;
}

export interface Calendar3DViewerHandle {
  capturePng: () => string | null;
  triggerFlip: (
    direction: 1 | -1,
    sheetFront: PageConfig,
    sheetBack: PageConfig | null,
    flipDims: SheetSizeCm
  ) => void;
  setCameraPreset: (angle: CameraAngle) => void;
}

interface Calendar3DViewerProps {
  config: CalendarConfig;
  frontDisplayPage: PageConfig;
  backDisplayPage: PageConfig | null; // null in 1-sided mode -> blank paper back
  hasFrontSheet: boolean; // false when all sheets are flipped to the back (Cover Belakang view)
  hasBackSheet: boolean; // false when on Sheet 1 Front (Cover Depan) so back incline shows only hardboard stand
  frontDisplayDims: SheetSizeCm;
  backDisplayDims: SheetSizeCm;
  activeSheetIndex: number;
  onFlipNext: () => void;
  onFlipPrev: () => void;
}

const _targetCamPos = new THREE.Vector3();
const _targetControlsLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

function createContactShadowTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, isDark ? 'rgba(0,0,0,0.72)' : 'rgba(15,23,42,0.34)');
  grad.addColorStop(0.55, isDark ? 'rgba(0,0,0,0.3)' : 'rgba(15,23,42,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createBlankBackCanvas(paperHex: string, isDark: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = paperHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.02)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 256, 1);
  }
  return canvas;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const Calendar3DViewer = forwardRef<Calendar3DViewerHandle, Calendar3DViewerProps>(
  function Calendar3DViewer(
    {
      config,
      frontDisplayPage,
      backDisplayPage,
      hasFrontSheet,
      hasBackSheet,
      frontDisplayDims,
      backDisplayDims,
      activeSheetIndex,
      onFlipNext,
      onFlipPrev,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [webglLost, setWebglLost] = useState(false);

    const runtimeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      calendarGroup: THREE.Group;
      deskMesh: THREE.Mesh;
      wallMesh: THREE.Mesh;
      shadowPlane: THREE.Mesh;
      wallShadowPlane: THREE.Mesh;
      flipPivot: THREE.Group | null;
      flipFrontMesh: THREE.Mesh | null;
      flipBackMesh: THREE.Mesh | null;
      flipFrontBasePos: Float32Array | null;
      flipBackBasePos: Float32Array | null;
      frontMat: THREE.MeshStandardMaterial;
      backMat: THREE.MeshStandardMaterial;
      flipFrontMat: THREE.MeshStandardMaterial;
      flipBackMat: THREE.MeshStandardMaterial;
      standFrontMat: THREE.MeshStandardMaterial;
      standSideMat: THREE.MeshStandardMaterial;
      wireMat: THREE.MeshStandardMaterial;
      paperEdgeMat: THREE.MeshStandardMaterial;
      requestRender: () => void;
      tiltRad: number;
      sheetH: number;
      flipGeoW: number;
      flipGeoH: number;
      isWood: boolean;
      isWall: boolean;
      isWallSpiral: boolean;
      maxAniso: number;
      isSoftwareGl: boolean;
      camAnimActive: boolean;
      flipAnim: {
        active: boolean;
        direction: 1 | -1;
        progress: number;
        duration: number;
        onCompleteFrontTex?: THREE.CanvasTexture;
        onCompleteBackTex?: THREE.CanvasTexture;
      };
      disposables: Array<THREE.BufferGeometry>;
      textures: {
        front?: THREE.CanvasTexture;
        back?: THREE.CanvasTexture;
        flipFront?: THREE.CanvasTexture;
        flipBack?: THREE.CanvasTexture;
        standFront?: THREE.CanvasTexture;
        contactShadow?: THREE.CanvasTexture;
      };
    } | null>(null);

    const configRef = useRef(config);
    configRef.current = config;

    const computeCameraTarget = (angle: CameraAngle, cfg: CalendarConfig) => {
      const { maxWidthCm, maxHeightCm } = getMaxCalendarDimensions(cfg);
      const isWall = cfg.calendarType === 'wall';
      const W = maxWidthCm / 10;
      const H = isWall
        ? maxHeightCm / 10
        : (maxHeightCm + (cfg.bindingStyle === 'wood-block' ? 2.3 : cfg.standBaseCm)) / 10;
      const radius = isWall ? Math.max(W * 1.35, H * 1.55) + 0.85 : Math.max(W, H) * 1.62 + 0.55;
      const centerY = isWall ? H * 0.5 + 0.34 : H * 0.48;
      _targetControlsLook.set(0, centerY, 0);

      switch (angle) {
        case 'front':
          _targetCamPos.set(0, centerY + (isWall ? radius * 0.03 : radius * 0.14), radius * 1.05);
          break;
        case 'left-34':
          _targetCamPos.set(
            -radius * (isWall ? 0.44 : 0.56),
            centerY + (isWall ? radius * 0.08 : radius * 0.24),
            radius * 0.94
          );
          break;
        case 'right-34':
          _targetCamPos.set(
            radius * (isWall ? 0.44 : 0.56),
            centerY + (isWall ? radius * 0.08 : radius * 0.24),
            radius * 0.94
          );
          break;
        case 'back':
          _targetCamPos.set(radius * 0.34, centerY + (isWall ? 0.1 : radius * 0.2), -radius * 1.04);
          break;
        case 'top':
          _targetCamPos.set(0, centerY + radius * (isWall ? 0.86 : 1.08), radius * 0.56);
          break;
        default:
          _targetCamPos.set(-radius * 0.5, centerY + radius * 0.2, radius * 0.94);
          break;
      }
    };

    // Initialize WebGLRenderer, Scene, Lights, RoomEnvironment, OrbitControls ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 0.96;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglLost(true);
      };
      const handleContextRestored = () => {
        setWebglLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.35;
      pmremGenerator.dispose();

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 520;
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.enablePan = false;
      controls.minPolarAngle = 0.18;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minDistance = 1.5;
      controls.maxDistance = 19;
      controls.rotateSpeed = 0.85;

      // Balanced, soft studio lighting without harsh specular washout on paper
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd4d8e2, 0.72);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfffaf2, 0.92);
      keyLight.position.set(3.2, 5.4, 4.4);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      const d = 5.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const backFillLight = new THREE.DirectionalLight(0xf0f4ff, 0.68);
      backFillLight.position.set(-3.0, 4.0, -4.4);
      scene.add(backFillLight);

      const deskGeo = new THREE.PlaneGeometry(42, 42);
      const deskMat = new THREE.MeshStandardMaterial({
        color: 0xdde2eb,
        roughness: 0.92,
        metalness: 0.02,
      });
      const deskMesh = new THREE.Mesh(deskGeo, deskMat);
      deskMesh.rotation.x = -Math.PI / 2;
      deskMesh.position.y = 0;
      deskMesh.receiveShadow = true;
      scene.add(deskMesh);

      // Vertical studio wall (FrontSide only so orbiting behind 2-sided wall calendars stays unobstructed!)
      const wallGeo = new THREE.PlaneGeometry(48, 36);
      const wallMat = new THREE.MeshStandardMaterial({
        color: 0xe6eaf2,
        roughness: 0.94,
        metalness: 0.01,
        side: THREE.FrontSide,
      });
      const wallMesh = new THREE.Mesh(wallGeo, wallMat);
      wallMesh.position.set(0, 6, -0.14);
      wallMesh.receiveShadow = true;
      wallMesh.visible = false;
      scene.add(wallMesh);

      const contactShadowTex = createContactShadowTexture(false);
      const shadowGeo = new THREE.PlaneGeometry(1, 1);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.85,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.003;
      scene.add(shadowPlane);

      const wallShadowGeo = new THREE.PlaneGeometry(1, 1);
      const wallShadowMat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
        side: THREE.FrontSide,
      });
      const wallShadowPlane = new THREE.Mesh(wallShadowGeo, wallShadowMat);
      wallShadowPlane.position.set(0.08, 2.5, -0.125);
      wallShadowPlane.visible = false;
      scene.add(wallShadowPlane);

      const calendarGroup = new THREE.Group();
      scene.add(calendarGroup);

      const frontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.25,
      });
      const backMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.25,
      });
      const flipFrontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.25,
        side: THREE.FrontSide,
      });
      const flipBackMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        metalness: 0.0,
        envMapIntensity: 0.25,
        side: THREE.FrontSide, // flipBackMesh geometry is rotated Y=PI so its front faces -Z cleanly!
      });
      const standFrontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.3,
      });
      const standSideMat = new THREE.MeshStandardMaterial({
        color: 0x24262b,
        roughness: 0.92,
        metalness: 0.02,
        envMapIntensity: 0.3,
      });
      const wireMat = new THREE.MeshStandardMaterial({
        color: 0x232529,
        roughness: 0.34,
        metalness: 0.84,
      });
      const paperEdgeMat = new THREE.MeshStandardMaterial({
        color: 0xedeff2,
        roughness: 0.9,
        metalness: 0.0,
      });

      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;
      const clock = new THREE.Clock();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function deformSheetMesh(
        mesh: THREE.Mesh,
        base: Float32Array,
        sheetH: number,
        curlAmp: number
      ) {
        const posAttr = mesh.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < posAttr.count; i++) {
          const bx = base[i * 3];
          const by = base[i * 3 + 1];
          const bz = base[i * 3 + 2];
          const u = Math.min(1, Math.max(0, -by / Math.max(0.01, sheetH)));
          const bendZ = Math.sin(u * Math.PI) * curlAmp;
          arr[i * 3] = bx;
          arr[i * 3 + 1] = by;
          arr[i * 3 + 2] = bz + bendZ;
        }
        posAttr.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      }

      function applyPageFlipKinematics(dt: number) {
        const rt = runtimeRef.current;
        if (!rt || !rt.flipAnim.active || !rt.flipPivot || !rt.flipFrontMesh) return false;

        const anim = rt.flipAnim;
        anim.progress = Math.min(1, anim.progress + dt / anim.duration);
        const eased = easeInOutCubic(anim.progress);

        if (rt.isWall) {
          const startTheta = 0;
          const endTheta = rt.isWallSpiral ? -Math.PI * 1.92 : -Math.PI * 0.94;
          const theta =
            anim.direction === 1
              ? THREE.MathUtils.lerp(startTheta, endTheta, eased)
              : THREE.MathUtils.lerp(endTheta, startTheta, eased);

          rt.flipPivot.rotation.x = theta;
          const curlAmp = Math.sin(anim.progress * Math.PI) * rt.sheetH * 0.13;
          if (rt.flipFrontBasePos) {
            deformSheetMesh(rt.flipFrontMesh, rt.flipFrontBasePos, rt.sheetH, curlAmp);
          }
          if (rt.flipBackMesh && rt.flipBackBasePos) {
            deformSheetMesh(rt.flipBackMesh, rt.flipBackBasePos, rt.sheetH, curlAmp);
          }
          if (!rt.isWallSpiral) {
            const fade = anim.direction === 1
              ? 1 - Math.max(0, (eased - 0.65) / 0.35)
              : Math.min(1, eased / 0.35);
            rt.flipFrontMat.transparent = true;
            rt.flipFrontMat.opacity = fade;
            rt.flipBackMat.transparent = true;
            rt.flipBackMat.opacity = fade;
          }
        } else if (rt.isWood) {
          const lift = Math.sin(eased * Math.PI) * (rt.sheetH * 0.42);
          const zShift = anim.direction === 1 ? eased * 0.28 : (1 - eased) * 0.28;
          rt.flipPivot.position.y = lift;
          rt.flipPivot.position.z = zShift;
          rt.flipFrontMat.opacity = 1 - Math.max(0, (eased - 0.55) / 0.45);
          rt.flipFrontMat.transparent = true;
        } else {
          const startTheta = -rt.tiltRad;
          const endTheta = -(Math.PI * 2 - rt.tiltRad);
          const theta =
            anim.direction === 1
              ? THREE.MathUtils.lerp(startTheta, endTheta, eased)
              : THREE.MathUtils.lerp(endTheta, startTheta, eased);

          rt.flipPivot.rotation.x = theta;

          const curlAmp = Math.sin(anim.progress * Math.PI) * rt.sheetH * 0.14;
          if (rt.flipFrontBasePos) {
            deformSheetMesh(rt.flipFrontMesh, rt.flipFrontBasePos, rt.sheetH, curlAmp);
          }
          if (rt.flipBackMesh && rt.flipBackBasePos) {
            deformSheetMesh(rt.flipBackMesh, rt.flipBackBasePos, rt.sheetH, curlAmp);
          }
        }

        if (anim.progress >= 1) {
          anim.active = false;
          rt.flipPivot.visible = false;
          rt.flipPivot.position.set(
            0,
            rt.flipPivot.userData.baseY ?? 0,
            rt.flipPivot.userData.baseZ ?? 0
          );
          rt.flipFrontMat.transparent = false;
          rt.flipFrontMat.opacity = 1;
          rt.flipBackMat.transparent = false;
          rt.flipBackMat.opacity = 1;

          if (anim.onCompleteFrontTex) {
            if (rt.textures.front && rt.textures.front !== anim.onCompleteFrontTex) {
              rt.textures.front.dispose();
            }
            rt.textures.front = anim.onCompleteFrontTex;
            rt.frontMat.map = anim.onCompleteFrontTex;
            rt.frontMat.needsUpdate = true;
            anim.onCompleteFrontTex = undefined;
          }
          if (anim.onCompleteBackTex) {
            if (rt.textures.back && rt.textures.back !== anim.onCompleteBackTex) {
              rt.textures.back.dispose();
            }
            rt.textures.back = anim.onCompleteBackTex;
            rt.backMat.map = anim.onCompleteBackTex;
            rt.backMat.needsUpdate = true;
            anim.onCompleteBackTex = undefined;
          }
          return false;
        }
        return true;
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const dt = Math.min(0.05, clock.getDelta() || 0.016);
          const rt = runtimeRef.current;

          let needsAnotherFrame = false;

          if (rt && rt.camAnimActive) {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              _targetCamPos.x,
              lambda,
              dt
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              _targetCamPos.y,
              lambda,
              dt
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              _targetCamPos.z,
              lambda,
              dt
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              _targetControlsLook.x,
              lambda,
              dt
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              _targetControlsLook.y,
              lambda,
              dt
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              _targetControlsLook.z,
              lambda,
              dt
            );
            if (
              camera.position.distanceTo(_targetCamPos) < 0.008 &&
              controls.target.distanceTo(_targetControlsLook) < 0.005
            ) {
              camera.position.copy(_targetCamPos);
              controls.target.copy(_targetControlsLook);
              rt.camAnimActive = false;
            } else {
              needsAnotherFrame = true;
            }
          }

          if (applyPageFlipKinematics(dt)) {
            needsAnotherFrame = true;
          }

          const dampingMoving = controls.update();
          if (dampingMoving && controls.enableDamping) {
            needsAnotherFrame = true;
          }

          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsAnotherFrame) {
              requestRender();
            }
          };

          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      const onControlsStart = () => {
        if (runtimeRef.current) {
          runtimeRef.current.camAnimActive = false;
        }
      };
      const onControlsChange = () => {
        requestRender();
      };
      controls.addEventListener('start', onControlsStart);
      controls.addEventListener('change', onControlsChange);

      runtimeRef.current = {
        renderer,
        scene,
        camera,
        controls,
        calendarGroup,
        deskMesh,
        wallMesh,
        shadowPlane,
        wallShadowPlane,
        flipPivot: null,
        flipFrontMesh: null,
        flipBackMesh: null,
        flipFrontBasePos: null,
        flipBackBasePos: null,
        frontMat,
        backMat,
        flipFrontMat,
        flipBackMat,
        standFrontMat,
        standSideMat,
        wireMat,
        paperEdgeMat,
        requestRender,
        tiltRad: 0.27,
        sheetH: 1.5,
        flipGeoW: 2.1,
        flipGeoH: 1.5,
        isWood: false,
        isWall: false,
        isWallSpiral: true,
        maxAniso: renderer.capabilities.getMaxAnisotropy(),
        isSoftwareGl,
        camAnimActive: false,
        flipAnim: {
          active: false,
          direction: 1,
          progress: 0,
          duration: 0.72,
        },
        disposables: [],
        textures: {
          contactShadow: contactShadowTex,
        },
      };

      computeCameraTarget(configRef.current.cameraAngle, configRef.current);
      camera.position.copy(_targetCamPos);
      controls.target.copy(_targetControlsLook);
      controls.update();

      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const cw = Math.max(100, entry.contentRect.width);
          const ch = Math.max(100, entry.contentRect.height);
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(cw, ch, false);
          requestRender();
        }
      });
      resizeObserver.observe(container);
      renderer.setSize(width, height, false);
      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlsStart);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        const rt = runtimeRef.current;
        if (rt) {
          rt.disposables.forEach((g) => g.dispose());
          Object.values(rt.textures).forEach((t) => t?.dispose());
          rt.frontMat.dispose();
          rt.backMat.dispose();
          rt.flipFrontMat.dispose();
          rt.flipBackMat.dispose();
          rt.standFrontMat.dispose();
          rt.standSideMat.dispose();
          rt.wireMat.dispose();
          rt.paperEdgeMat.dispose();
        }
        deskGeo.dispose();
        deskMat.dispose();
        wallGeo.dispose();
        wallMat.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        wallShadowGeo.dispose();
        wallShadowMat.dispose();
        envTex.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        runtimeRef.current = null;
      };
    }, []);

    // Rebuild 3D Desk Calendar Geometry whenever dimensions, stand height, sheetCount, or binding change
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;

      while (rt.calendarGroup.children.length > 0) {
        rt.calendarGroup.remove(rt.calendarGroup.children[0]);
      }
      rt.disposables.forEach((g) => g.dispose());
      rt.disposables = [];

      const { maxWidthCm, maxHeightCm } = getMaxCalendarDimensions(config);
      const standW = maxWidthCm / 10;
      const standMaxH = maxHeightCm / 10;

      const innerW = config.widthCm / 10;
      const innerH = config.heightCm / 10;
      const frontW = frontDisplayDims.widthCm / 10;
      const frontH = frontDisplayDims.heightCm / 10;
      const backW = backDisplayDims.widthCm / 10;
      const backH = backDisplayDims.heightCm / 10;

      const isWall = config.calendarType === 'wall';
      const isWood = !isWall && config.bindingStyle === 'wood-block';
      const standLip = isWood ? 0.23 : config.standBaseCm / 10;
      const tilt = isWall ? 0 : isWood ? 0.11 : 0.27;
      const boardThick = 0.028;

      const totalSheets = Math.max(1, config.sheetCount);
      const totalPaperThick = Math.min(0.088, 0.012 + totalSheets * 0.0044);
      const backRatio =
        totalSheets <= 1 ? 0.25 : Math.max(0.15, Math.min(0.85, (activeSheetIndex + 0.3) / totalSheets));
      const frontStackThick = Math.max(0.01, totalPaperThick * (1 - backRatio * 0.65));
      const backStackThick = Math.max(0.008, totalPaperThick * (0.25 + backRatio * 0.65));

      const hasDistinctFront =
        config.customCoverSize &&
        totalSheets >= 2 &&
        (Math.abs(frontW - innerW) > 0.005 || Math.abs(frontH - innerH) > 0.005);
      const hasDistinctBack =
        config.customCoverSize &&
        totalSheets >= 2 &&
        (Math.abs(backW - innerW) > 0.005 || Math.abs(backH - innerH) > 0.005);

      rt.tiltRad = tilt;
      rt.sheetH = frontH;
      rt.flipGeoW = Math.max(0.1, frontW - 0.012);
      rt.flipGeoH = Math.max(0.1, frontH);
      rt.isWood = isWood;
      rt.isWall = isWall;
      rt.isWallSpiral = isWall && config.wallBindingStyle === 'spiral-hanger';

      const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
        rt.disposables.push(g);
        return g;
      };

      if (isWall) {
        const topY = standMaxH + 0.34;
        const wallStackThick = Math.min(0.072, 0.01 + totalSheets * 0.0036);

        // 1. Hanging Paper Stack (top-aligned at topY against the studio wall)
        const wallSheetPivot = new THREE.Group();
        wallSheetPivot.position.set(0, topY, 0);
        rt.calendarGroup.add(wallSheetPivot);

        if (hasDistinctFront || hasDistinctBack) {
          const underGeo = trackGeo(
            new THREE.BoxGeometry(innerW, innerH, Math.max(0.008, wallStackThick - 0.008))
          );
          const underMesh = new THREE.Mesh(underGeo, rt.paperEdgeMat);
          underMesh.position.set(0, -innerH / 2, 0);
          underMesh.castShadow = true;
          underMesh.receiveShadow = true;
          wallSheetPivot.add(underMesh);

          const frontPlateGeo = trackGeo(new THREE.BoxGeometry(frontW, frontH, 0.007));
          const frontPlate = new THREE.Mesh(frontPlateGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.frontMat,
            rt.paperEdgeMat,
          ]);
          frontPlate.position.set(0, -frontH / 2, wallStackThick / 2 + 0.003);
          frontPlate.castShadow = true;
          frontPlate.receiveShadow = true;
          wallSheetPivot.add(frontPlate);

          const backPlateGeo = trackGeo(new THREE.BoxGeometry(backW, backH, 0.007));
          const backPlate = new THREE.Mesh(backPlateGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.backMat,
          ]);
          backPlate.position.set(0, -backH / 2, -(wallStackThick / 2 + 0.003));
          backPlate.castShadow = true;
          backPlate.receiveShadow = true;
          wallSheetPivot.add(backPlate);
        } else {
          const stackGeo = trackGeo(new THREE.BoxGeometry(frontW, frontH, wallStackThick));
          const stackMesh = new THREE.Mesh(stackGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.frontMat,
            rt.backMat,
          ]);
          stackMesh.position.set(0, -frontH / 2, 0);
          stackMesh.castShadow = true;
          stackMesh.receiveShadow = true;
          wallSheetPivot.add(stackMesh);
        }

        // 2. Wall Mounting Hardware (Spiral + Wire Hanger, Klep Seng, or Mata Ayam)
        const nailPinGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.022, 0.18, 16));
        nailPinGeo.rotateX(Math.PI / 2);
        const nailHeadGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 18));
        nailHeadGeo.rotateX(Math.PI / 2);

        if (config.wallBindingStyle === 'spiral-hanger') {
          const spineWireWcm = getSpineWireWidthCm(config);
          const spineWireW = spineWireWcm / 10;
          const wireCount = getWireCountForWidth(spineWireWcm);
          const ringRadius = 0.072 + totalSheets * 0.0018;
          const tubeRadius = 0.013;
          const torusGeo = trackGeo(new THREE.TorusGeometry(ringRadius, tubeRadius, 12, 26));
          torusGeo.rotateY(Math.PI / 2);

          const margin = spineWireW * 0.07;
          const span = spineWireW - margin * 2;
          const pairOffset = 0.02;
          const centerGap = 0.23;

          for (let i = 0; i < wireCount; i++) {
            const cx =
              wireCount === 1 ? 0 : -spineWireW / 2 + margin + (span * i) / (wireCount - 1);
            if (Math.abs(cx) < centerGap) continue;
            [-pairOffset, pairOffset].forEach((dx) => {
              const loop = new THREE.Mesh(torusGeo, rt.wireMat);
              loop.position.set(cx + dx, topY + ringRadius * 0.22, 0);
              loop.castShadow = true;
              rt.calendarGroup.add(loop);
            });
          }

          // Center metallic wire U-hanger hook arching above spine
          const hookGeo = trackGeo(new THREE.TorusGeometry(0.19, 0.018, 12, 24, Math.PI));
          const hookMesh = new THREE.Mesh(hookGeo, rt.wireMat);
          hookMesh.position.set(0, topY + 0.01, -0.01);
          hookMesh.castShadow = true;
          rt.calendarGroup.add(hookMesh);

          // Wall nail supporting the hanger hook
          const nailPin = new THREE.Mesh(nailPinGeo, rt.standSideMat);
          nailPin.position.set(0, topY + 0.16, -0.05);
          rt.calendarGroup.add(nailPin);
          const nailHead = new THREE.Mesh(nailHeadGeo, rt.standSideMat);
          nailHead.position.set(0, topY + 0.16, 0.035);
          rt.calendarGroup.add(nailHead);
        } else if (config.wallBindingStyle === 'klep-seng') {
          const clampH = 0.145;
          const clampDepth = wallStackThick + 0.055;
          const clampW = standW + 0.04;
          const clampGeo = trackGeo(new THREE.BoxGeometry(clampW, clampH, clampDepth));
          const clampMesh = new THREE.Mesh(clampGeo, rt.wireMat);
          clampMesh.position.set(0, topY - clampH * 0.36, 0);
          clampMesh.castShadow = true;
          clampMesh.receiveShadow = true;
          rt.calendarGroup.add(clampMesh);

          // Center stamped hanging tab + eyelet loop
          const tabRingGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.018, 12, 22, Math.PI));
          const tabRing = new THREE.Mesh(tabRingGeo, rt.wireMat);
          tabRing.position.set(0, topY + clampH * 0.12, -0.005);
          tabRing.castShadow = true;
          rt.calendarGroup.add(tabRing);

          const nailPin = new THREE.Mesh(nailPinGeo, rt.standSideMat);
          nailPin.position.set(0, topY + clampH * 0.48, -0.05);
          rt.calendarGroup.add(nailPin);
          const nailHead = new THREE.Mesh(nailHeadGeo, rt.standSideMat);
          nailHead.position.set(0, topY + clampH * 0.48, 0.035);
          rt.calendarGroup.add(nailHead);
        } else {
          // Mata Ayam (metallic grommet ring on front & back + wall nail)
          const grommetGeo = trackGeo(new THREE.TorusGeometry(0.058, 0.016, 12, 24));
          const grommetFront = new THREE.Mesh(grommetGeo, rt.wireMat);
          grommetFront.position.set(0, topY - 0.12, wallStackThick / 2 + 0.008);
          rt.calendarGroup.add(grommetFront);

          const grommetBack = new THREE.Mesh(grommetGeo, rt.wireMat);
          grommetBack.position.set(0, topY - 0.12, -(wallStackThick / 2 + 0.008));
          rt.calendarGroup.add(grommetBack);

          const nailPin = new THREE.Mesh(nailPinGeo, rt.standSideMat);
          nailPin.position.set(0, topY - 0.12, -0.04);
          rt.calendarGroup.add(nailPin);
          const nailHead = new THREE.Mesh(nailHeadGeo, rt.standSideMat);
          nailHead.position.set(0, topY - 0.12, wallStackThick / 2 + 0.045);
          rt.calendarGroup.add(nailHead);
        }

        // 3. Curved Flipping Sheet for Wall Calendar
        const flipPivot = new THREE.Group();
        flipPivot.position.set(0, topY, 0);
        flipPivot.userData.baseY = topY;
        flipPivot.userData.baseZ = 0;
        flipPivot.visible = false;
        rt.calendarGroup.add(flipPivot);

        const zFlipOffset = wallStackThick / 2 + 0.016;
        const flipFrontGeo = trackGeo(new THREE.PlaneGeometry(rt.flipGeoW, rt.flipGeoH, 1, 22));
        flipFrontGeo.translate(0, -rt.flipGeoH / 2, zFlipOffset);
        const flipFrontBase = new Float32Array(
          (flipFrontGeo.attributes.position as THREE.BufferAttribute).array
        );

        const flipBackGeo = trackGeo(new THREE.PlaneGeometry(rt.flipGeoW, rt.flipGeoH, 1, 22));
        flipBackGeo.rotateY(Math.PI);
        flipBackGeo.translate(0, -rt.flipGeoH / 2, zFlipOffset - 0.003);
        const flipBackBase = new Float32Array(
          (flipBackGeo.attributes.position as THREE.BufferAttribute).array
        );

        const flipFrontMesh = new THREE.Mesh(flipFrontGeo, rt.flipFrontMat);
        flipFrontMesh.castShadow = true;
        const flipBackMesh = new THREE.Mesh(flipBackGeo, rt.flipBackMat);
        flipPivot.add(flipFrontMesh);
        flipPivot.add(flipBackMesh);

        rt.flipPivot = flipPivot;
        rt.flipFrontMesh = flipFrontMesh;
        rt.flipBackMesh = flipBackMesh;
        rt.flipFrontBasePos = flipFrontBase;
        rt.flipBackBasePos = flipBackBase;

        // Position soft wall contact shadow behind the hanging calendar
        rt.wallShadowPlane.position.set(0.12, standMaxH * 0.5 + 0.24, -0.125);
        rt.wallShadowPlane.scale.set(standW * 1.48, standMaxH * 1.38, 1);
      } else if (isWood) {
        const blockW = standW + 0.16;
        const blockH = 0.25;
        const blockD = 0.44;
        const woodGeo = trackGeo(new THREE.BoxGeometry(blockW, blockH, blockD));
        const woodMesh = new THREE.Mesh(woodGeo, [
          rt.standSideMat,
          rt.standSideMat,
          rt.standSideMat,
          rt.standSideMat,
          rt.standFrontMat,
          rt.standSideMat,
        ]);
        woodMesh.position.set(0, blockH / 2, 0);
        woodMesh.castShadow = true;
        woodMesh.receiveShadow = true;
        rt.calendarGroup.add(woodMesh);

        const slotGeo = trackGeo(
          new THREE.BoxGeometry(standW + 0.03, 0.025, Math.max(0.065, totalPaperThick + 0.024))
        );
        const slotMesh = new THREE.Mesh(slotGeo, rt.standSideMat);
        slotMesh.position.set(0, blockH - 0.005, 0.02);
        rt.calendarGroup.add(slotMesh);

        const cardGroup = new THREE.Group();
        cardGroup.position.set(0, blockH - 0.04, 0.02);
        cardGroup.rotation.x = -tilt;
        rt.calendarGroup.add(cardGroup);

        if (hasDistinctFront || hasDistinctBack) {
          const innerDeckGeo = trackGeo(
            new THREE.BoxGeometry(innerW, innerH, Math.max(0.008, totalPaperThick - 0.01))
          );
          const innerDeckMesh = new THREE.Mesh(innerDeckGeo, rt.paperEdgeMat);
          innerDeckMesh.position.set(0, innerH / 2, 0);
          innerDeckMesh.castShadow = true;
          innerDeckMesh.receiveShadow = true;
          cardGroup.add(innerDeckMesh);

          const frontCardGeo = trackGeo(new THREE.BoxGeometry(frontW, frontH, 0.008));
          const frontCardMesh = new THREE.Mesh(frontCardGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.frontMat,
            rt.paperEdgeMat,
          ]);
          frontCardMesh.position.set(0, frontH / 2, totalPaperThick / 2 + 0.002);
          frontCardMesh.castShadow = true;
          frontCardMesh.receiveShadow = true;
          cardGroup.add(frontCardMesh);

          const backCardGeo = trackGeo(new THREE.BoxGeometry(backW, backH, 0.008));
          const backCardMesh = new THREE.Mesh(backCardGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.backMat,
          ]);
          backCardMesh.position.set(0, backH / 2, -(totalPaperThick / 2 + 0.002));
          backCardMesh.castShadow = true;
          backCardMesh.receiveShadow = true;
          cardGroup.add(backCardMesh);
        } else {
          const deckGeo = trackGeo(new THREE.BoxGeometry(frontW, frontH, totalPaperThick));
          const deckMesh = new THREE.Mesh(deckGeo, [
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.paperEdgeMat,
            rt.frontMat,
            rt.backMat,
          ]);
          deckMesh.position.set(0, frontH / 2, 0);
          deckMesh.castShadow = true;
          deckMesh.receiveShadow = true;
          cardGroup.add(deckMesh);
        }

        const flipPivot = new THREE.Group();
        flipPivot.visible = false;
        flipPivot.userData.baseY = 0;
        flipPivot.userData.baseZ = 0;
        cardGroup.add(flipPivot);

        const fGeo = trackGeo(new THREE.PlaneGeometry(rt.flipGeoW, rt.flipGeoH, 1, 1));
        const fMesh = new THREE.Mesh(fGeo, rt.flipFrontMat);
        fMesh.position.set(0, rt.flipGeoH / 2, totalPaperThick / 2 + 0.012);
        flipPivot.add(fMesh);
        rt.flipPivot = flipPivot;
        rt.flipFrontMesh = fMesh;
        rt.flipBackMesh = null;
        rt.flipFrontBasePos = null;
        rt.flipBackBasePos = null;

        rt.shadowPlane.scale.set(blockW * 1.38, blockD * 2.4, 1);
      } else {
        const S = standMaxH + standLip;
        const apexY = S * Math.cos(tilt);
        const halfD = S * Math.sin(tilt);

        // 1. Front Hardboard Panel (sized to max cover/inner dimensions)
        const frontBoardGeo = trackGeo(new THREE.BoxGeometry(standW, S, boardThick));
        const frontBoard = new THREE.Mesh(frontBoardGeo, [
          rt.standSideMat,
          rt.standSideMat,
          rt.standSideMat,
          rt.standSideMat,
          rt.standFrontMat,
          rt.standSideMat,
        ]);
        frontBoard.position.set(0, apexY / 2, halfD / 2);
        frontBoard.rotation.x = -tilt;
        frontBoard.castShadow = true;
        frontBoard.receiveShadow = true;
        rt.calendarGroup.add(frontBoard);

        // 2. Back Hardboard Easel Leg
        const backBoardGeo = trackGeo(new THREE.BoxGeometry(standW, S, boardThick));
        const backBoard = new THREE.Mesh(backBoardGeo, rt.standSideMat);
        backBoard.position.set(0, apexY / 2, -halfD / 2);
        backBoard.rotation.x = tilt;
        backBoard.castShadow = true;
        backBoard.receiveShadow = true;
        rt.calendarGroup.add(backBoard);

        // 3. Bottom Horizontal Base Gusset
        const baseDepth = halfD * 2;
        const baseGeo = trackGeo(new THREE.BoxGeometry(standW - 0.01, boardThick * 0.85, baseDepth));
        const baseMesh = new THREE.Mesh(baseGeo, rt.standSideMat);
        baseMesh.position.set(0, boardThick * 0.45, 0);
        baseMesh.receiveShadow = true;
        rt.calendarGroup.add(baseMesh);

        // 4. Front Paper Stack Block (hidden when all sheets are flipped to back on Cover Belakang)
        if (hasFrontSheet) {
          const frontStackPivot = new THREE.Group();
          frontStackPivot.position.set(0, apexY, 0);
          frontStackPivot.rotation.x = -tilt;
          rt.calendarGroup.add(frontStackPivot);

          if (hasDistinctFront) {
            const underThick = Math.max(0.008, frontStackThick - 0.006);
            const underGeo = trackGeo(new THREE.BoxGeometry(innerW - 0.014, innerH, underThick));
            const underMesh = new THREE.Mesh(underGeo, rt.paperEdgeMat);
            underMesh.position.set(0, -innerH / 2, boardThick / 2 + underThick / 2 + 0.002);
            underMesh.castShadow = true;
            underMesh.receiveShadow = true;
            frontStackPivot.add(underMesh);

            const topSheetThick = 0.007;
            const topGeo = trackGeo(new THREE.BoxGeometry(frontW - 0.012, frontH, topSheetThick));
            const topMesh = new THREE.Mesh(topGeo, [
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.frontMat,
              rt.paperEdgeMat,
            ]);
            topMesh.position.set(
              0,
              -frontH / 2,
              boardThick / 2 + underThick + topSheetThick / 2 + 0.0035
            );
            topMesh.castShadow = true;
            topMesh.receiveShadow = true;
            frontStackPivot.add(topMesh);
          } else {
            const frontStackGeo = trackGeo(
              new THREE.BoxGeometry(frontW - 0.012, frontH, frontStackThick)
            );
            const frontStackMesh = new THREE.Mesh(frontStackGeo, [
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.frontMat,
              rt.paperEdgeMat,
            ]);
            frontStackMesh.position.set(
              0,
              -frontH / 2,
              boardThick / 2 + frontStackThick / 2 + 0.002
            );
            frontStackMesh.castShadow = true;
            frontStackMesh.receiveShadow = true;
            frontStackPivot.add(frontStackMesh);
          }
        }

        // 5. Back Flipped Paper Stack Block (only rendered if at least 1 sheet has been flipped to the back!)
        if (hasBackSheet) {
          const backStackPivot = new THREE.Group();
          backStackPivot.position.set(0, apexY, 0);
          backStackPivot.rotation.x = tilt;
          rt.calendarGroup.add(backStackPivot);

          if (hasDistinctBack) {
            const underBackThick = Math.max(0.006, backStackThick - 0.006);
            const underBackGeo = trackGeo(
              new THREE.BoxGeometry(innerW - 0.016, innerH, underBackThick)
            );
            const underBackMesh = new THREE.Mesh(underBackGeo, rt.paperEdgeMat);
            underBackMesh.position.set(
              0,
              -innerH / 2,
              -(boardThick / 2 + underBackThick / 2 + 0.002)
            );
            underBackMesh.castShadow = true;
            underBackMesh.receiveShadow = true;
            backStackPivot.add(underBackMesh);

            const topBackThick = 0.007;
            const topBackGeo = trackGeo(new THREE.BoxGeometry(backW - 0.014, backH, topBackThick));
            const topBackMesh = new THREE.Mesh(topBackGeo, [
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.backMat,
            ]);
            topBackMesh.position.set(
              0,
              -backH / 2,
              -(boardThick / 2 + underBackThick + topBackThick / 2 + 0.0035)
            );
            topBackMesh.castShadow = true;
            topBackMesh.receiveShadow = true;
            backStackPivot.add(topBackMesh);
          } else {
            const backStackGeo = trackGeo(
              new THREE.BoxGeometry(backW - 0.014, backH, backStackThick)
            );
            const backStackMesh = new THREE.Mesh(backStackGeo, [
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.paperEdgeMat,
              rt.backMat,
            ]);
            backStackMesh.position.set(
              0,
              -backH / 2,
              -(boardThick / 2 + backStackThick / 2 + 0.002)
            );
            backStackMesh.castShadow = true;
            backStackMesh.receiveShadow = true;
            backStackPivot.add(backStackMesh);
          }
        }

        // 6. Subdivided Curved Double-Sided Flipping Sheet pivoted at top ring spine
        const flipPivot = new THREE.Group();
        flipPivot.position.set(0, apexY, 0);
        flipPivot.userData.baseY = apexY;
        flipPivot.userData.baseZ = 0;
        flipPivot.visible = false;
        rt.calendarGroup.add(flipPivot);

        const zFlipOffset = boardThick / 2 + frontStackThick + 0.011;

        const flipFrontGeo = trackGeo(new THREE.PlaneGeometry(rt.flipGeoW, rt.flipGeoH, 1, 22));
        flipFrontGeo.translate(0, -rt.flipGeoH / 2, zFlipOffset);
        const flipFrontBase = new Float32Array(
          (flipFrontGeo.attributes.position as THREE.BufferAttribute).array
        );

        const flipBackGeo = trackGeo(new THREE.PlaneGeometry(rt.flipGeoW, rt.flipGeoH, 1, 22));
        flipBackGeo.rotateY(Math.PI);
        flipBackGeo.translate(0, -rt.flipGeoH / 2, zFlipOffset - 0.0025);
        const flipBackBase = new Float32Array(
          (flipBackGeo.attributes.position as THREE.BufferAttribute).array
        );

        const flipFrontMesh = new THREE.Mesh(flipFrontGeo, rt.flipFrontMat);
        flipFrontMesh.castShadow = true;
        const flipBackMesh = new THREE.Mesh(flipBackGeo, rt.flipBackMat);
        flipPivot.add(flipFrontMesh);
        flipPivot.add(flipBackMesh);

        rt.flipPivot = flipPivot;
        rt.flipFrontMesh = flipFrontMesh;
        rt.flipBackMesh = flipBackMesh;
        rt.flipFrontBasePos = flipFrontBase;
        rt.flipBackBasePos = flipBackBase;

        // 7. Metallic Twin-Loop Wire-O Rings aligned to shared minimum spine width
        if (config.bindingStyle === 'wire-o') {
          const spineWireWcm = getSpineWireWidthCm(config);
          const spineWireW = spineWireWcm / 10;
          const wireCount = getWireCountForWidth(spineWireWcm);
          const ringRadius = 0.068 + totalSheets * 0.0018;
          const tubeRadius = 0.012;
          const torusGeo = trackGeo(new THREE.TorusGeometry(ringRadius, tubeRadius, 12, 26));
          torusGeo.rotateY(Math.PI / 2);

          const margin = spineWireW * 0.07;
          const span = spineWireW - margin * 2;
          const pairOffset = 0.018;

          for (let i = 0; i < wireCount; i++) {
            const cx =
              wireCount === 1 ? 0 : -spineWireW / 2 + margin + (span * i) / (wireCount - 1);
            [-pairOffset, pairOffset].forEach((dx) => {
              const loop = new THREE.Mesh(torusGeo, rt.wireMat);
              loop.position.set(cx + dx, apexY + ringRadius * 0.26, 0);
              loop.castShadow = true;
              rt.calendarGroup.add(loop);
            });
          }
        }

        rt.shadowPlane.scale.set(standW * 1.38, baseDepth * 1.9 + 0.5, 1);
      }

      rt.requestRender();
    }, [
      config.calendarType,
      config.widthCm,
      config.heightCm,
      config.standBaseCm,
      config.bindingStyle,
      config.wallBindingStyle,
      config.sheetCount,
      config.customCoverSize,
      config.frontCoverWidthCm,
      config.frontCoverHeightCm,
      config.backCoverWidthCm,
      config.backCoverHeightCm,
      frontDisplayDims.widthCm,
      frontDisplayDims.heightCm,
      backDisplayDims.widthCm,
      backDisplayDims.heightCm,
      activeSheetIndex,
      hasFrontSheet,
      hasBackSheet,
    ]);

    // Update Backdrop, Desk/Wall Surface, Fog, and Material Colors
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;

      const backdrop =
        STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) ?? STUDIO_BACKDROPS[0];
      const stand = STAND_COLORS.find((s) => s.id === config.standColorId) ?? STAND_COLORS[0];
      const wire = WIRE_COLORS.find((w) => w.id === config.wireColorId) ?? WIRE_COLORS[0];
      const paper = PAPER_THEMES.find((p) => p.id === config.paperThemeId) ?? PAPER_THEMES[0];
      const isWall = config.calendarType === 'wall';

      if (backdrop.isTransparent) {
        rt.scene.background = null;
        rt.scene.fog = null;
        rt.deskMesh.visible = false;
        rt.wallMesh.visible = false;
        rt.shadowPlane.visible = !isWall;
        rt.wallShadowPlane.visible = isWall;
      } else {
        const bgCol = new THREE.Color(backdrop.exportTopHex);
        rt.scene.background = bgCol;
        rt.scene.fog = new THREE.Fog(bgCol, 12, 32);
        rt.deskMesh.visible = !isWall;
        rt.wallMesh.visible = isWall;
        rt.shadowPlane.visible = !isWall;
        rt.wallShadowPlane.visible = isWall;
        (rt.deskMesh.material as THREE.MeshStandardMaterial).color.set(backdrop.exportDeskHex);
        (rt.wallMesh.material as THREE.MeshStandardMaterial).color.set(backdrop.exportBottomHex);
      }

      const nextShadowTex = createContactShadowTexture(Boolean(backdrop.isDark));
      if (rt.textures.contactShadow) rt.textures.contactShadow.dispose();
      rt.textures.contactShadow = nextShadowTex;
      const sm = rt.shadowPlane.material as THREE.MeshBasicMaterial;
      sm.map = nextShadowTex;
      sm.needsUpdate = true;
      const wsm = rt.wallShadowPlane.material as THREE.MeshBasicMaterial;
      wsm.map = nextShadowTex;
      wsm.needsUpdate = true;

      rt.standSideMat.color.set(isWall ? '#475569' : (stand.secondaryHex ?? stand.hex));
      const standCanvas = renderStandFrontCanvas(config);
      const standTex = new THREE.CanvasTexture(standCanvas);
      standTex.colorSpace = THREE.SRGBColorSpace;
      standTex.anisotropy = rt.maxAniso;
      if (rt.textures.standFront) rt.textures.standFront.dispose();
      rt.textures.standFront = standTex;
      rt.standFrontMat.map = standTex;
      rt.standFrontMat.needsUpdate = true;

      rt.wireMat.color.set(wire.hex);
      const isMatteWire = wire.id === 'black' || wire.id === 'white';
      rt.wireMat.metalness = isMatteWire ? 0.35 : 0.9;
      rt.wireMat.roughness = isMatteWire ? 0.42 : 0.2;
      rt.wireMat.needsUpdate = true;

      rt.paperEdgeMat.color.set(paper.isDark ? '#2c3038' : '#e8eaef');

      rt.requestRender();
    }, [
      config.calendarType,
      config.backdropId,
      config.standColorId,
      config.wireColorId,
      config.paperThemeId,
      config.brandFooter,
      config.widthCm,
      config.heightCm,
      config.standBaseCm,
      config.bindingStyle,
      config.customCoverSize,
      config.frontCoverWidthCm,
      config.frontCoverHeightCm,
      config.backCoverWidthCm,
      config.backCoverHeightCm,
      config.sheetCount,
    ]);

    // Update Front & Back Sheet CanvasTextures (supports both 1-sided blank back & 2-sided unique back artwork)
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt) return;

      let cancelled = false;
      const showHoles =
        config.calendarType === 'wall'
          ? config.wallBindingStyle === 'spiral-hanger' || config.wallBindingStyle === 'mata-ayam'
          : config.bindingStyle === 'wire-o';
      const paper = PAPER_THEMES.find((p) => p.id === config.paperThemeId) ?? PAPER_THEMES[0];

      const frontPromise = renderPageTextureCanvas(
        config,
        frontDisplayPage,
        1150,
        showHoles,
        frontDisplayDims
      );
      const backPromise = backDisplayPage
        ? renderPageTextureCanvas(config, backDisplayPage, 1024, showHoles, backDisplayDims)
        : Promise.resolve(createBlankBackCanvas(paper.surface, paper.isDark));

      Promise.all([frontPromise, backPromise]).then(([frontCanvas, backCanvas]) => {
        if (cancelled || !runtimeRef.current) return;
        const curr = runtimeRef.current;

        const frontTex = new THREE.CanvasTexture(frontCanvas);
        frontTex.colorSpace = THREE.SRGBColorSpace;
        frontTex.anisotropy = curr.maxAniso;

        const backTex = new THREE.CanvasTexture(backCanvas);
        backTex.colorSpace = THREE.SRGBColorSpace;
        backTex.anisotropy = curr.maxAniso;

        if (curr.flipAnim.active && curr.flipAnim.direction === -1) {
          curr.flipAnim.onCompleteFrontTex = frontTex;
          curr.flipAnim.onCompleteBackTex = backTex;
        } else {
          if (curr.textures.front) curr.textures.front.dispose();
          curr.textures.front = frontTex;
          curr.frontMat.map = frontTex;
          curr.frontMat.needsUpdate = true;

          if (curr.textures.back) curr.textures.back.dispose();
          curr.textures.back = backTex;
          curr.backMat.map = backTex;
          curr.backMat.needsUpdate = true;
        }

        curr.requestRender();
      });

      return () => {
        cancelled = true;
      };
    }, [
      config,
      frontDisplayPage,
      backDisplayPage,
      frontDisplayDims.widthCm,
      frontDisplayDims.heightCm,
      backDisplayDims.widthCm,
      backDisplayDims.heightCm,
    ]);

    useImperativeHandle(
      ref,
      () => ({
        capturePng: () => {
          const rt = runtimeRef.current;
          if (!rt) return null;
          rt.renderer.render(rt.scene, rt.camera);
          return rt.renderer.domElement.toDataURL('image/png');
        },
        setCameraPreset: (angle: CameraAngle) => {
          const rt = runtimeRef.current;
          if (!rt) return;
          computeCameraTarget(angle, configRef.current);
          rt.camAnimActive = true;
          rt.requestRender();
        },
        triggerFlip: (
          direction: 1 | -1,
          sheetFront: PageConfig,
          sheetBack: PageConfig | null,
          flipDims: SheetSizeCm
        ) => {
          const rt = runtimeRef.current;
          if (!rt || !rt.flipPivot) return;

          const cfg = configRef.current;
          const showHoles =
            cfg.calendarType === 'wall'
              ? cfg.wallBindingStyle === 'spiral-hanger' || cfg.wallBindingStyle === 'mata-ayam'
              : cfg.bindingStyle === 'wire-o';
          const paper = PAPER_THEMES.find((p) => p.id === cfg.paperThemeId) ?? PAPER_THEMES[0];

          const frontP = renderPageTextureCanvas(cfg, sheetFront, 1024, showHoles, flipDims);
          const backP = sheetBack
            ? renderPageTextureCanvas(cfg, sheetBack, 1024, showHoles, flipDims)
            : Promise.resolve(createBlankBackCanvas(paper.surface, paper.isDark));

          Promise.all([frontP, backP]).then(([frontCanvas, backCanvas]) => {
            const curr = runtimeRef.current;
            if (!curr || !curr.flipPivot) return;

            const fTex = new THREE.CanvasTexture(frontCanvas);
            fTex.colorSpace = THREE.SRGBColorSpace;
            fTex.anisotropy = curr.maxAniso;

            const bTex = new THREE.CanvasTexture(backCanvas);
            bTex.colorSpace = THREE.SRGBColorSpace;
            bTex.anisotropy = curr.maxAniso;

            if (curr.textures.flipFront) curr.textures.flipFront.dispose();
            curr.textures.flipFront = fTex;
            curr.flipFrontMat.map = fTex;
            curr.flipFrontMat.needsUpdate = true;

            if (curr.textures.flipBack) curr.textures.flipBack.dispose();
            curr.textures.flipBack = bTex;
            curr.flipBackMat.map = bTex;
            curr.flipBackMat.needsUpdate = true;

            const targetW = Math.max(0.1, flipDims.widthCm / 10 - 0.012);
            const targetH = Math.max(0.1, flipDims.heightCm / 10);
            curr.flipPivot.scale.set(
              targetW / Math.max(0.1, curr.flipGeoW),
              targetH / Math.max(0.1, curr.flipGeoH),
              1
            );

            curr.flipAnim.active = true;
            curr.flipAnim.direction = direction;
            curr.flipAnim.progress = 0;
            curr.flipAnim.duration = curr.isWood ? 0.48 : 0.76;
            curr.flipPivot.visible = true;
            curr.requestRender();
          });
        },
      }),
      []
    );

    const backdrop =
      STUDIO_BACKDROPS.find((b) => b.id === config.backdropId) ?? STUDIO_BACKDROPS[0];

    return (
      <div
        className={`relative w-full h-full min-h-[430px] overflow-hidden select-none ${
          backdrop.isTransparent ? 'checker-bg' : ''
        }`}
      >
        <div
          ref={mountRef}
          className="w-full h-full cursor-grab active:cursor-grabbing"
          aria-label="Viewport 3D interaktif kalender meja"
        />

        {webglLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#EEF0F4] text-[#3F3F46] p-6 text-center z-20">
            <p className="text-sm font-medium">Konteks grafis 3D sedang dipulihkan...</p>
            <p className="text-xs text-[#64748B] mt-1">
              Anda juga dapat beralih ke mode 2D pada bilah atas.
            </p>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-4 inset-x-0 flex items-center justify-center px-4 z-10">
          <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/95 border border-[#E2E5EC] shadow-sm text-xs text-[#18181B]">
            <button
              type="button"
              onClick={onFlipPrev}
              className="px-2.5 py-1 rounded-md hover:bg-[#F2F4F7] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              ← Balik Mundur
            </button>
            <span className="w-px h-3.5 bg-[#E2E5EC]" aria-hidden="true" />
            <span className="px-1.5 text-[11px] text-[#64748B] hidden sm:inline whitespace-nowrap">
              Seret putar 360° · Gulir zoom
            </span>
            <span className="w-px h-3.5 bg-[#E2E5EC] hidden sm:inline" aria-hidden="true" />
            <button
              type="button"
              onClick={onFlipNext}
              className="px-2.5 py-1 rounded-md bg-[#18181B] text-white hover:bg-[#27272A] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Balik Lembar →
            </button>
          </div>
        </div>
      </div>
    );
  }
);

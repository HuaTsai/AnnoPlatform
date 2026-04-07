import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";

function parsePCD(buffer: ArrayBuffer): Float32Array {
  const text = new TextDecoder().decode(buffer);
  const lines = text.split("\n");
  let dataLineIdx = 0;
  let dataType = "ascii";
  let pointCount = 0;
  const fields: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("FIELDS")) fields.push(...line.split(/\s+/).slice(1));
    if (line.startsWith("POINTS")) pointCount = parseInt(line.split(/\s+/)[1]);
    if (line.startsWith("DATA")) {
      dataType = line.split(/\s+/)[1];
      dataLineIdx = i;
      break;
    }
  }

  const positions = new Float32Array(pointCount * 3);

  if (dataType === "ascii") {
    for (let i = 0; i < pointCount; i++) {
      const parts = lines[dataLineIdx + 1 + i]?.trim().split(/\s+/);
      if (!parts || parts.length < 3) continue;
      positions[i * 3] = parseFloat(parts[0]);
      positions[i * 3 + 1] = parseFloat(parts[1]);
      positions[i * 3 + 2] = parseFloat(parts[2]);
    }
  } else {
    // Binary: header is ASCII, data after "DATA binary\n"
    const headerStr = lines.slice(0, dataLineIdx + 1).join("\n") + "\n";
    const headerBytes = new TextEncoder().encode(headerStr).length;
    const dataView = new DataView(buffer, headerBytes);
    const stride = fields.length * 4;
    for (let i = 0; i < pointCount; i++) {
      positions[i * 3] = dataView.getFloat32(i * stride, true);
      positions[i * 3 + 1] = dataView.getFloat32(i * stride + 4, true);
      positions[i * 3 + 2] = dataView.getFloat32(i * stride + 8, true);
    }
  }
  return positions;
}

export default function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const frameIdRef = useRef<string | null>(null);

  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const currentFrame = getCurrentFrame();

  // Initialize Three.js scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, -20, 15);
    camera.up.set(0, 0, 1); // Z-up

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    // Grid on XY plane
    const grid = new THREE.GridHelper(100, 100, 0x222222, 0x111111);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    controlsRef.current = controls;

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  // Load point cloud on frame change
  useEffect(() => {
    if (!currentFrame || !sceneRef.current) return;
    if (frameIdRef.current === currentFrame.id) return;
    frameIdRef.current = currentFrame.id;

    const scene = sceneRef.current;

    (async () => {
      const resp = await api.get(`/api/frames/${currentFrame.id}/pcd`, {
        responseType: "arraybuffer",
      });
      const positions = parsePCD(resp.data as ArrayBuffer);

      // Remove old
      if (pointsRef.current) {
        scene.remove(pointsRef.current);
        pointsRef.current.geometry.dispose();
        (pointsRef.current.material as THREE.Material).dispose();
      }

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
      );

      // Color by height
      const colors = new Float32Array(positions.length);
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 2; i < positions.length; i += 3) {
        minZ = Math.min(minZ, positions[i]);
        maxZ = Math.max(maxZ, positions[i]);
      }
      const range = maxZ - minZ || 1;
      const color = new THREE.Color();
      for (let i = 0; i < positions.length / 3; i++) {
        const t = (positions[i * 3 + 2] - minZ) / range;
        color.setHSL(0.3 - t * 0.3, 0.8, 0.4 + t * 0.3);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const material = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        sizeAttenuation: true,
      });
      const points = new THREE.Points(geometry, material);
      scene.add(points);
      pointsRef.current = points;
    })();
  }, [currentFrame?.id]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%" }} />;
}

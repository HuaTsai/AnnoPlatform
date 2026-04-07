import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { TransformControls } from "three/examples/jsm/controls/TransformControls.js";
import { useEditorStore } from "../../store/editorStore";
import api from "../../api/client";
import ClassSelector from "./ClassSelector";

/* ---------- PCD parser ---------- */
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

/* ---------- Count points inside 3D box ---------- */
function countPointsInBox(
  positions: THREE.BufferAttribute,
  center: THREE.Vector3,
  dims: { l: number; w: number; h: number },
  yaw: number,
): number {
  const cosY = Math.cos(-yaw);
  const sinY = Math.sin(-yaw);
  const halfL = dims.l / 2;
  const halfW = dims.w / 2;
  const halfH = dims.h / 2;
  let count = 0;
  for (let i = 0; i < positions.count; i++) {
    const dx = positions.getX(i) - center.x;
    const dy = positions.getY(i) - center.y;
    const dz = positions.getZ(i) - center.z;
    const rx = dx * cosY - dy * sinY;
    const ry = dx * sinY + dy * cosY;
    if (Math.abs(rx) <= halfL && Math.abs(ry) <= halfW && Math.abs(dz) <= halfH) count++;
  }
  return count;
}

/* ---------- Component ---------- */
export default function Viewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const transformControlsRef = useRef<TransformControls | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const frameIdRef = useRef<string | null>(null);
  const boxGroupRef = useRef<THREE.Group | null>(null);
  const ghostGroupRef = useRef<THREE.Group | null>(null);
  const positionsRef = useRef<Float32Array | null>(null);

  // Box select state
  const [boxSelectRect, setBoxSelectRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [showClassSelector, setShowClassSelector] = useState(false);
  const boxSelectStartRef = useRef<{ x: number; y: number } | null>(null);
  const selectedPointsBoundsRef = useRef<{
    min: THREE.Vector3;
    max: THREE.Vector3;
  } | null>(null);
  const isDraggingBoxSelectRef = useRef(false);

  const getCurrentFrame = useEditorStore((s) => s.getCurrentFrame);
  const getAnnotationsForCurrentFrame = useEditorStore(
    (s) => s.getAnnotationsForCurrentFrame
  );
  const objectClasses = useEditorStore((s) => s.objectClasses);
  const selectedAnnotationId = useEditorStore((s) => s.selectedAnnotationId);
  const selectAnnotation = useEditorStore((s) => s.selectAnnotation);
  const activeTool = useEditorStore((s) => s.activeTool);
  const trackingIdFocus = useEditorStore((s) => s.trackingIdFocus);
  const updateAnnotation = useEditorStore((s) => s.updateAnnotation);
  const addAnnotation = useEditorStore((s) => s.addAnnotation);
  const annotations = useEditorStore((s) => s.annotations);
  const frames = useEditorStore((s) => s.frames);
  const currentFrameIndex = useEditorStore((s) => s.currentFrameIndex);

  const currentFrame = getCurrentFrame();
  const currentAnnotations = getAnnotationsForCurrentFrame();

  const classMap = new Map(objectClasses.map((c) => [c.id, c]));

  /* ---------- Init Three.js ---------- */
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
    camera.up.set(0, 0, 1);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;

    const tControls = new TransformControls(camera, renderer.domElement);
    tControls.addEventListener("dragging-changed", (event) => {
      controls.enabled = !event.value;
    });
    scene.add(tControls.getHelper());

    const grid = new THREE.GridHelper(100, 100, 0x222222, 0x111111);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);

    const boxGroup = new THREE.Group();
    scene.add(boxGroup);
    boxGroupRef.current = boxGroup;

    const ghostGroup = new THREE.Group();
    scene.add(ghostGroup);
    ghostGroupRef.current = ghostGroup;

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    controlsRef.current = controls;
    transformControlsRef.current = tControls;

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
      tControls.dispose();
      renderer.dispose();
      container.removeChild(renderer.domElement);
    };
  }, []);

  /* ---------- Load PCD ---------- */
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
      positionsRef.current = positions;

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

  /* ---------- Sync annotation boxes ---------- */
  useEffect(() => {
    const boxGroup = boxGroupRef.current;
    if (!boxGroup) return;

    // Clear old boxes
    while (boxGroup.children.length > 0) {
      const child = boxGroup.children[0];
      boxGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            (obj.material as THREE.Material).dispose();
          }
        }
      });
    }

    for (const ann of currentAnnotations) {
      const cls = classMap.get(ann.object_class_id);
      const hexColor = cls?.color ?? "#ffffff";
      const threeColor = new THREE.Color(hexColor);

      const { l, w, h } = ann.dimensions;
      const boxGeom = new THREE.BoxGeometry(l, w, h);
      const edgesGeom = new THREE.EdgesGeometry(boxGeom);
      const lineMat = new THREE.LineBasicMaterial({ color: threeColor });
      const wireframe = new THREE.LineSegments(edgesGeom, lineMat);

      wireframe.position.set(ann.position.x, ann.position.y, ann.position.z);
      wireframe.rotation.set(0, 0, ann.rotation.yaw);
      wireframe.userData = { annotationId: ann.id, isGhost: false };

      boxGroup.add(wireframe);

      // Selected box: add corner spheres
      if (ann.id === selectedAnnotationId) {
        const cornerRadius = 0.08;
        const cornerGeom = new THREE.SphereGeometry(cornerRadius, 6, 6);
        const cornerMat = new THREE.MeshBasicMaterial({ color: 0x4fc3f7 });
        const hl = l / 2,
          hw = w / 2,
          hh = h / 2;
        const corners = [
          [hl, hw, hh],
          [hl, hw, -hh],
          [hl, -hw, hh],
          [hl, -hw, -hh],
          [-hl, hw, hh],
          [-hl, hw, -hh],
          [-hl, -hw, hh],
          [-hl, -hw, -hh],
        ];
        for (const [cx, cy, cz] of corners) {
          const sphere = new THREE.Mesh(cornerGeom, cornerMat);
          sphere.position.set(cx, cy, cz);
          wireframe.add(sphere);
        }
      }

      boxGeom.dispose();
    }
  }, [currentAnnotations, selectedAnnotationId, objectClasses]);

  /* ---------- Ghost boxes ---------- */
  useEffect(() => {
    const ghostGroup = ghostGroupRef.current;
    if (!ghostGroup) return;

    // Clear old ghosts
    while (ghostGroup.children.length > 0) {
      const child = ghostGroup.children[0];
      ghostGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
    }

    if (!trackingIdFocus || !currentFrame) return;

    // Check if current frame already has this tracking id
    const hasInCurrent = currentAnnotations.some(
      (a) => a.tracking_id === trackingIdFocus
    );
    if (hasInCurrent) return;

    // Search backward for the nearest frame that has this tracking_id
    let sourceAnnotation = null;
    for (let i = currentFrameIndex - 1; i >= 0; i--) {
      const f = frames[i];
      const anns = annotations.get(f.id);
      if (anns) {
        const found = anns.find((a) => a.tracking_id === trackingIdFocus);
        if (found) {
          sourceAnnotation = found;
          break;
        }
      }
    }

    // Also search forward if nothing found backward
    if (!sourceAnnotation) {
      for (let i = currentFrameIndex + 1; i < frames.length; i++) {
        const f = frames[i];
        const anns = annotations.get(f.id);
        if (anns) {
          const found = anns.find((a) => a.tracking_id === trackingIdFocus);
          if (found) {
            sourceAnnotation = found;
            break;
          }
        }
      }
    }

    if (!sourceAnnotation) return;

    const cls = classMap.get(sourceAnnotation.object_class_id);
    const hexColor = cls?.color ?? "#ffffff";
    const threeColor = new THREE.Color(hexColor);

    const { l, w, h } = sourceAnnotation.dimensions;
    const boxGeom = new THREE.BoxGeometry(l, w, h);
    const edgesGeom = new THREE.EdgesGeometry(boxGeom);
    const lineMat = new THREE.LineDashedMaterial({
      color: threeColor,
      dashSize: 0.3,
      gapSize: 0.15,
      opacity: 0.5,
      transparent: true,
    });
    const wireframe = new THREE.LineSegments(edgesGeom, lineMat);
    wireframe.computeLineDistances();
    wireframe.position.set(
      sourceAnnotation.position.x,
      sourceAnnotation.position.y,
      sourceAnnotation.position.z
    );
    wireframe.rotation.set(0, 0, sourceAnnotation.rotation.yaw);
    wireframe.userData = {
      isGhost: true,
      sourceAnnotation,
      annotationId: null,
    };

    ghostGroup.add(wireframe);
    boxGeom.dispose();
  }, [
    trackingIdFocus,
    currentFrame?.id,
    currentAnnotations,
    currentFrameIndex,
    frames,
    annotations,
  ]);

  /* ---------- TransformControls sync ---------- */
  useEffect(() => {
    const tControls = transformControlsRef.current;
    const boxGroup = boxGroupRef.current;
    if (!tControls || !boxGroup) return;

    const toolToMode: Record<string, string> = {
      move: "translate",
      rotate: "rotate",
      scale: "scale",
    };
    const mode = toolToMode[activeTool];

    if (!mode || !selectedAnnotationId) {
      tControls.detach();
      return;
    }

    // Find the wireframe for the selected annotation
    const target = boxGroup.children.find(
      (c) => c.userData.annotationId === selectedAnnotationId
    );
    if (!target) {
      tControls.detach();
      return;
    }

    tControls.setMode(mode as "translate" | "rotate" | "scale");
    tControls.attach(target);

    return () => {
      tControls.detach();
    };
  }, [activeTool, selectedAnnotationId, currentAnnotations]);

  /* ---------- TransformControls change listener ---------- */
  useEffect(() => {
    const tControls = transformControlsRef.current;
    if (!tControls) return;

    const handleChange = () => {
      if (!tControls.object) return;
      const obj = tControls.object;
      const annId = obj.userData.annotationId as string;
      if (!annId || !currentFrame) return;

      const ann = currentAnnotations.find((a) => a.id === annId);
      if (!ann) return;

      const updated = { ...ann };
      updated.position = {
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
      };
      updated.rotation = { yaw: obj.rotation.z };
      if (activeTool === "scale") {
        updated.dimensions = {
          l: ann.dimensions.l * obj.scale.x,
          w: ann.dimensions.w * obj.scale.y,
          h: ann.dimensions.h * obj.scale.z,
        };
      }
      updateAnnotation(currentFrame.id, updated);
    };

    const handleMouseUp = async () => {
      if (!tControls.object) return;
      const obj = tControls.object;
      const annId = obj.userData.annotationId as string;
      if (!annId || !currentFrame) return;

      const ann = currentAnnotations.find((a) => a.id === annId);
      if (!ann) return;

      // Build updated annotation from object transform
      const patchData: Record<string, unknown> = {
        position: {
          x: obj.position.x,
          y: obj.position.y,
          z: obj.position.z,
        },
        rotation: { yaw: obj.rotation.z },
      };
      let finalDims = ann.dimensions;
      if (activeTool === "scale") {
        finalDims = {
          l: ann.dimensions.l * obj.scale.x,
          w: ann.dimensions.w * obj.scale.y,
          h: ann.dimensions.h * obj.scale.z,
        };
        patchData.dimensions = finalDims;
        // Reset scale after applying to dimensions
        obj.scale.set(1, 1, 1);
      }

      // Recompute points_count
      if (pointsRef.current) {
        const posAttr = pointsRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
        const center = new THREE.Vector3(obj.position.x, obj.position.y, obj.position.z);
        const pts = countPointsInBox(posAttr, center, finalDims, obj.rotation.z);
        patchData.points_count = pts;
      }

      try {
        await api.patch(`/api/annotations/${annId}`, patchData);
      } catch (err: unknown) {
        console.error("Failed to persist transform", err);
      }
    };

    tControls.addEventListener("change", handleChange);
    tControls.addEventListener("mouseUp", handleMouseUp);

    return () => {
      tControls.removeEventListener("change", handleChange);
      tControls.removeEventListener("mouseUp", handleMouseUp);
    };
  }, [currentAnnotations, currentFrame, activeTool, updateAnnotation]);

  /* ---------- Click handler: select / ghost double-click ---------- */
  const handleCanvasClick = useCallback(
    (event: React.MouseEvent) => {
      if (activeTool === "boxSelect") return;
      const container = containerRef.current;
      const camera = cameraRef.current;
      const boxGroup = boxGroupRef.current;
      const ghostGroup = ghostGroupRef.current;
      if (!container || !camera || !boxGroup) return;

      const rect = container.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );

      const raycaster = new THREE.Raycaster();
      raycaster.params.Line = { threshold: 0.3 };
      raycaster.setFromCamera(mouse, camera);

      // Check box group
      const intersects = raycaster.intersectObjects(
        boxGroup.children,
        true
      );
      if (intersects.length > 0) {
        let obj: THREE.Object3D | null = intersects[0].object;
        while (obj && !obj.userData.annotationId) obj = obj.parent;
        if (obj?.userData.annotationId) {
          selectAnnotation(obj.userData.annotationId as string);
          return;
        }
      }

      // Check ghost group for double-click
      if (ghostGroup && event.detail === 2) {
        const ghostIntersects = raycaster.intersectObjects(
          ghostGroup.children,
          true
        );
        if (ghostIntersects.length > 0) {
          let obj: THREE.Object3D | null = ghostIntersects[0].object;
          while (obj && !obj.userData.isGhost) obj = obj.parent;
          if (obj?.userData.isGhost && obj.userData.sourceAnnotation) {
            createFromGhost(obj.userData.sourceAnnotation);
            return;
          }
        }
      }

      selectAnnotation(null);
    },
    [activeTool, selectAnnotation, currentFrame]
  );

  const createFromGhost = async (sourceAnnotation: {
    object_class_id: string;
    tracking_id: string;
    position: { x: number; y: number; z: number };
    dimensions: { l: number; w: number; h: number };
    rotation: { yaw: number };
    points_count: number;
  }) => {
    if (!currentFrame) return;
    try {
      const resp = await api.post(
        `/api/frames/${currentFrame.id}/annotations`,
        {
          object_class_id: sourceAnnotation.object_class_id,
          tracking_id: sourceAnnotation.tracking_id,
          position: sourceAnnotation.position,
          dimensions: sourceAnnotation.dimensions,
          rotation: sourceAnnotation.rotation,
          points_count: sourceAnnotation.points_count,
        }
      );
      addAnnotation(currentFrame.id, resp.data);
      selectAnnotation(resp.data.id);
    } catch (err) {
      console.error("Failed to create annotation from ghost", err);
    }
  };

  /* ---------- Box select tool ---------- */
  const handleMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (activeTool !== "boxSelect") return;
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      boxSelectStartRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      isDraggingBoxSelectRef.current = true;

      if (controlsRef.current) controlsRef.current.enabled = false;
    },
    [activeTool]
  );

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      if (!isDraggingBoxSelectRef.current || !boxSelectStartRef.current) return;
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      const sx = boxSelectStartRef.current.x;
      const sy = boxSelectStartRef.current.y;

      setBoxSelectRect({
        x: Math.min(sx, cx),
        y: Math.min(sy, cy),
        w: Math.abs(cx - sx),
        h: Math.abs(cy - sy),
      });
    },
    []
  );

  const handleMouseUp = useCallback(() => {
    if (!isDraggingBoxSelectRef.current) return;
    isDraggingBoxSelectRef.current = false;

    if (controlsRef.current) controlsRef.current.enabled = true;

    const selRect = boxSelectRect;
    if (!selRect || selRect.w < 5 || selRect.h < 5) {
      setBoxSelectRect(null);
      return;
    }

    const positions = positionsRef.current;
    const camera = cameraRef.current;
    const container = containerRef.current;
    if (!positions || !camera || !container) {
      setBoxSelectRect(null);
      return;
    }

    const rect = container.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;

    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    let count = 0;
    const vec = new THREE.Vector3();

    for (let i = 0; i < positions.length / 3; i++) {
      vec.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      vec.project(camera);
      const sx = ((vec.x + 1) / 2) * w;
      const sy = ((-vec.y + 1) / 2) * h;

      if (
        sx >= selRect.x &&
        sx <= selRect.x + selRect.w &&
        sy >= selRect.y &&
        sy <= selRect.y + selRect.h &&
        vec.z > 0 &&
        vec.z < 1
      ) {
        min.min(
          new THREE.Vector3(
            positions[i * 3],
            positions[i * 3 + 1],
            positions[i * 3 + 2]
          )
        );
        max.max(
          new THREE.Vector3(
            positions[i * 3],
            positions[i * 3 + 1],
            positions[i * 3 + 2]
          )
        );
        count++;
      }
    }

    setBoxSelectRect(null);

    if (count < 3) return;

    selectedPointsBoundsRef.current = { min, max };
    setShowClassSelector(true);
  }, [boxSelectRect]);

  const handleClassSelect = async (classId: string) => {
    setShowClassSelector(false);
    const bounds = selectedPointsBoundsRef.current;
    if (!bounds || !currentFrame) return;

    const { min, max } = bounds;
    const center = new THREE.Vector3()
      .addVectors(min, max)
      .multiplyScalar(0.5);
    const size = new THREE.Vector3().subVectors(max, min);

    const trackingId = crypto.randomUUID().slice(0, 8);

    try {
      const resp = await api.post(
        `/api/frames/${currentFrame.id}/annotations`,
        {
          object_class_id: classId,
          tracking_id: trackingId,
          position: { x: center.x, y: center.y, z: center.z },
          dimensions: {
            l: Math.max(size.x, 0.1),
            w: Math.max(size.y, 0.1),
            h: Math.max(size.z, 0.1),
          },
          rotation: { yaw: 0 },
          points_count: 0,
        }
      );
      const data = resp.data;
      if (pointsRef.current) {
        const posAttr = pointsRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
        const pts = countPointsInBox(posAttr, center, { l: Math.max(size.x, 0.1), w: Math.max(size.y, 0.1), h: Math.max(size.z, 0.1) }, 0);
        await api.patch(`/api/annotations/${data.id}`, { points_count: pts });
        data.points_count = pts;
      }
      addAnnotation(currentFrame.id, data);
      selectAnnotation(data.id);
    } catch (err) {
      console.error("Failed to create annotation", err);
    }

    selectedPointsBoundsRef.current = null;
  };

  return (
    <div style={{ width: "100%", height: "100%", position: "relative" }}>
      <div
        ref={containerRef}
        style={{ width: "100%", height: "100%" }}
        onClick={handleCanvasClick}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      />

      {/* Box select rectangle overlay */}
      {boxSelectRect && (
        <div
          style={{
            position: "absolute",
            left: boxSelectRect.x,
            top: boxSelectRect.y,
            width: boxSelectRect.w,
            height: boxSelectRect.h,
            border: "1px solid #4fc3f7",
            background: "rgba(79, 195, 247, 0.1)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Class selector modal */}
      {showClassSelector && (
        <ClassSelector
          onSelect={handleClassSelect}
          onCancel={() => {
            setShowClassSelector(false);
            selectedPointsBoundsRef.current = null;
          }}
        />
      )}
    </div>
  );
}

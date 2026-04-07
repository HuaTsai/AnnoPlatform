import { create } from "zustand";
import type { Annotation, Frame, ObjectClass } from "../types";

export type Tool = "select" | "boxSelect" | "move" | "rotate" | "scale";

interface EditorState {
  sceneId: string | null;
  frames: Frame[];
  currentFrameIndex: number;
  annotations: Map<string, Annotation[]>; // frameId -> annotations
  objectClasses: ObjectClass[];
  selectedAnnotationId: string | null;
  activeTool: Tool;
  trackingIdFocus: string | null;

  setScene: (sceneId: string, frames: Frame[], objectClasses: ObjectClass[]) => void;
  setCurrentFrameIndex: (index: number) => void;
  setAnnotationsForFrame: (frameId: string, annotations: Annotation[]) => void;
  addAnnotation: (frameId: string, annotation: Annotation) => void;
  updateAnnotation: (frameId: string, annotation: Annotation) => void;
  removeAnnotation: (frameId: string, annotationId: string) => void;
  selectAnnotation: (id: string | null) => void;
  setActiveTool: (tool: Tool) => void;
  setTrackingIdFocus: (id: string | null) => void;
  getCurrentFrame: () => Frame | null;
  getAnnotationsForCurrentFrame: () => Annotation[];
}

export const useEditorStore = create<EditorState>((set, get) => ({
  sceneId: null,
  frames: [],
  currentFrameIndex: 0,
  annotations: new Map(),
  objectClasses: [],
  selectedAnnotationId: null,
  activeTool: "select",
  trackingIdFocus: null,

  setScene: (sceneId, frames, objectClasses) => set({ sceneId, frames, objectClasses, currentFrameIndex: 0, annotations: new Map(), selectedAnnotationId: null }),
  setCurrentFrameIndex: (index) => set({ currentFrameIndex: index, selectedAnnotationId: null }),
  setAnnotationsForFrame: (frameId, annotations) => set((state) => {
    const map = new Map(state.annotations);
    map.set(frameId, annotations);
    return { annotations: map };
  }),
  addAnnotation: (frameId, annotation) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, [...existing, annotation]);
    return { annotations: map };
  }),
  updateAnnotation: (frameId, annotation) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, existing.map((a) => (a.id === annotation.id ? annotation : a)));
    return { annotations: map };
  }),
  removeAnnotation: (frameId, annotationId) => set((state) => {
    const map = new Map(state.annotations);
    const existing = map.get(frameId) || [];
    map.set(frameId, existing.filter((a) => a.id !== annotationId));
    return { annotations: map, selectedAnnotationId: state.selectedAnnotationId === annotationId ? null : state.selectedAnnotationId };
  }),
  selectAnnotation: (id) => set({ selectedAnnotationId: id }),
  setActiveTool: (tool) => set({ activeTool: tool }),
  setTrackingIdFocus: (id) => set({ trackingIdFocus: id }),
  getCurrentFrame: () => {
    const { frames, currentFrameIndex } = get();
    return frames[currentFrameIndex] || null;
  },
  getAnnotationsForCurrentFrame: () => {
    const frame = get().getCurrentFrame();
    if (!frame) return [];
    return get().annotations.get(frame.id) || [];
  },
}));

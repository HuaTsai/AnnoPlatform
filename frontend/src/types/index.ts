export interface User {
  id: string; username: string; email: string; role: "admin" | "developer" | "annotator";
}
export interface ObjectClass { id: string; name: string; color: string; }
export interface Project { id: string; name: string; description: string; created_by: string; object_classes: ObjectClass[]; }
export interface Scene { id: string; project_id: string; name: string; description: string; frame_count: number; uploaded_by: string; }
export interface Frame { id: string; scene_id: string; frame_index: number; pcd_file_path: string; image_file_paths: string[]; }
export interface Task { id: string; scene_id: string; status: "available" | "in_progress" | "completed" | "reviewing"; assigned_to: string | null; }
export interface Position { x: number; y: number; z: number; }
export interface Dimensions { l: number; w: number; h: number; }
export interface Rotation { yaw: number; }
export interface Annotation { id: string; frame_id: string; tracking_id: string; object_class_id: string; position: Position; dimensions: Dimensions; rotation: Rotation; points_count: number; created_by: string; }

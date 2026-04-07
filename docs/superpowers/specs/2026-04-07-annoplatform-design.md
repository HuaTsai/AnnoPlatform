# AnnoPlatform Design Spec

Point cloud annotation platform for autonomous driving. Developers upload scene point clouds and images, define object classes. Annotators label objects with 3D bounding boxes in the browser using a keyframe interpolation workflow.

## Use Case

- Domain: autonomous driving (road scenes)
- Developers define object classes per project (e.g. Car, Person, Bike)
- Annotators select from defined classes when labeling
- Team size: 2-3 annotators

## System Architecture

```
Browser (React SPA)
  ├── Admin UI (user/project management)
  ├── 3D Annotation Editor (Three.js)
  └── Task list (claim/progress)
        │
        │ REST API (JSON)
        ▼
FastAPI Backend
  ├── Auth Module (JWT, roles)
  ├── Project Module (CRUD, object classes)
  ├── Task Module (pool, claim/release)
  └── Annotation Module (CRUD, interpolation, export)
        │                    │
   PostgreSQL           Local FS
   (metadata,           (PCD files,
    users, annots)       images)
```

- Frontend and backend fully decoupled via REST API
- Point cloud files served as static files from backend
- Three roles: admin, developer, annotator

## Data Model

### User
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| username | string | unique |
| email | string | unique |
| password_hash | string | |
| role | enum | admin / developer / annotator |
| created_at | timestamp | |
| updated_at | timestamp | |

### Project
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| name | string | |
| description | string | |
| created_by | UUID | FK → User |
| object_classes | JSON | `[{"id", "name", "color"}]` |
| created_at | timestamp | |
| updated_at | timestamp | |

### Scene
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| project_id | UUID | FK → Project |
| name | string | |
| description | string | |
| frame_count | int | total frames (e.g. 200) |
| uploaded_by | UUID | FK → User |
| created_at | timestamp | |

### Frame
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| scene_id | UUID | FK → Scene |
| frame_index | int | 0-based index |
| pcd_file_path | string | relative path to PCD file |
| image_file_paths | JSON | array of relative paths to images |
| created_at | timestamp | |

### Task
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| scene_id | UUID | FK → Scene |
| status | enum | available / in_progress / completed / reviewing |
| assigned_to | UUID | FK → User, nullable |
| claimed_at | timestamp | nullable |
| completed_at | timestamp | nullable |
| created_at | timestamp | |

### Annotation
| Field | Type | Notes |
|-------|------|-------|
| id | UUID | PK |
| frame_id | UUID | FK → Frame |
| tracking_id | string | shared across frames for same object |
| object_class_id | string | references Project.object_classes[].id |
| position | JSON | `{x, y, z}` — box center |
| dimensions | JSON | `{l, w, h}` — box size |
| rotation | JSON | `{yaw}` — radians, rotation around z-axis |
| points_count | int | number of point cloud points inside box |
| created_by | UUID | FK → User |
| created_at | timestamp | |
| updated_at | timestamp | |

Task granularity is at the Scene level — one annotator claims an entire scene to maintain tracking ID consistency.

## Editor UI Layout

Two-column layout:

- **Left**: 3D viewport (Three.js), maximized space
- **Right**: Object list panel — collapsed shows name + tracking ID, click to expand full properties (class, position, dimensions, rotation, points_count, delete button)
- **Top toolbar**: Annotation tools (box select, move, rotate, scale) + reference photo button
- **Bottom timeline**: Frame scrubber with markers for annotated frames (green = annotated)

Each object's left border color matches its class color, same color used for the 3D box wireframe.

## Annotation Workflow

### Creating a Box
1. Switch to "box select" tool
2. Drag to select a region of points in the 3D viewport
3. System computes initial bounding box from selected points (min/max)
4. Annotator selects object class from popup
5. Tracking ID auto-assigned

### Adjusting a Box
- Move tool: drag to translate
- Rotate tool: drag to adjust yaw
- Scale tool: drag box corners to resize
- Direct numeric input in the right panel

### Keyframe Interpolation (Multi-frame)
1. Annotator labels an object at frame t (e.g. a car), focuses on it
2. Scrubs timeline to frame t+5 — a **dashed outline box** appears at the last known position for that tracking ID (ghost preview)
3. Annotator **double-clicks the dashed box** to create an actual annotation at frame t+5
4. Adjusts box position/size/rotation to match the object's current state
5. Triggers **interpolation** for frames t+1 through t+4 — system linearly interpolates position, dimensions, and yaw between the two keyframes, creating annotations for all intermediate frames with the same tracking ID

Interpolation range is fully determined by the user's keyframes. No automatic propagation or ICP.

### Occlusion Handling
- Occluded objects are still interpolated — the box represents estimated position
- `points_count` field records how many points fall inside the box
- Occluded frames will have low or zero `points_count`
- Post-processing can filter by `points_count` threshold

### Keyboard Shortcuts
| Key | Action |
|-----|--------|
| N | Next frame |
| P | Previous frame |
| B | Box select tool |
| Delete | Delete selected box |
| Ctrl+S | Save annotations |

## API Endpoints

### Auth
```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/auth/me
```

### Users (admin only)
```
GET    /api/users
PATCH  /api/users/:id
```

### Projects
```
GET    /api/projects
POST   /api/projects
GET    /api/projects/:id
PATCH  /api/projects/:id
DELETE /api/projects/:id
```

### Scenes
```
POST   /api/projects/:id/scenes
GET    /api/projects/:id/scenes
GET    /api/scenes/:id
DELETE /api/scenes/:id
```

### Frames
```
GET    /api/scenes/:id/frames
GET    /api/frames/:id/pcd
GET    /api/frames/:id/images
```

### Tasks
```
GET    /api/tasks/available
POST   /api/tasks/:id/claim
POST   /api/tasks/:id/release
POST   /api/tasks/:id/complete
GET    /api/tasks/mine
```

### Annotations
```
GET    /api/frames/:id/annotations
POST   /api/frames/:id/annotations
PATCH  /api/annotations/:id
DELETE /api/annotations/:id
POST   /api/scenes/:id/interpolate
GET    /api/scenes/:id/export
```

The interpolate endpoint accepts `tracking_id`, `start_frame`, `end_frame` and computes linear interpolation between the two keyframes.

The export endpoint generates `annotations.json` — browser download only includes the JSON, not point cloud or image files. Developers access full data directly from the server storage directory.

## Export JSON Format

```json
{
  "scene": "十字路口_01",
  "project": "自駕標註專案_v1",
  "object_classes": [
    {"id": "cls_1", "name": "Car", "color": "#4fc3f7"},
    {"id": "cls_2", "name": "Person", "color": "#ff7043"}
  ],
  "frames": [
    {
      "pcd_file": "pcds/frame_000.pcd",
      "image_files": ["images/cam_front_000.jpg"],
      "annotations": [
        {
          "tracking_id": "T-001",
          "object_class": "Car",
          "position": {"x": 12.3, "y": -4.5, "z": 0.8},
          "dimensions": {"l": 4.5, "w": 1.8, "h": 1.5},
          "rotation": {"yaw": 0.789},
          "points_count": 342
        }
      ]
    }
  ]
}
```

- `rotation.yaw` in radians (autonomous driving convention)
- File paths relative to scene root directory
- `frames` array order is the frame order — no explicit frame_index needed

## File Storage Structure

```
storage/projects/{project_id}/{scene_id}/
├── pcds/
│   ├── frame_000.pcd
│   ├── frame_001.pcd
│   └── ...
├── images/
│   ├── cam_front_000.jpg
│   ├── cam_front_001.jpg
│   └── ...
└── annotations.json          # generated on export
```

## Project Structure

```
AnnoPlatform/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── auth/
│   │   └── migrations/
│   └── requirements.txt
├── frontend/
│   ├── Dockerfile
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor/
│   │   │   │   ├── Viewport.tsx
│   │   │   │   ├── ObjectList.tsx
│   │   │   │   ├── Toolbar.tsx
│   │   │   │   ├── Timeline.tsx
│   │   │   │   └── BoxControls.tsx
│   │   │   ├── Admin/
│   │   │   ├── Projects/
│   │   │   └── Tasks/
│   │   ├── hooks/
│   │   ├── services/
│   │   └── store/
│   └── package.json
└── storage/
```

## Deployment

Docker Compose with three services:
- `frontend` — React dev server (dev) / Nginx (prod)
- `backend` — FastAPI + Uvicorn
- `db` — PostgreSQL

Shared volume mounts `storage/` directory for point cloud and image files.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + TypeScript |
| 3D Rendering | Three.js |
| Backend | FastAPI (Python) |
| ORM | SQLAlchemy |
| Migration | Alembic |
| Database | PostgreSQL |
| Auth | JWT |
| Deployment | Docker Compose |
| File Storage | Local filesystem |

## Input Format

- Point cloud: PCD format (Point Cloud Library standard)
- Images: standard formats (JPG, PNG) — reference only, no calibration sync

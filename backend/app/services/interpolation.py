def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t

def interpolate_keyframes(kf_start: dict, kf_end: dict, start_index: int, end_index: int) -> list[dict]:
    """
    Linearly interpolate between two keyframes.
    Returns list of dicts for intermediate frames (exclusive of start and end).
    Each dict has: frame_offset, position, dimensions, rotation.
    """
    count = end_index - start_index
    if count <= 1:
        return []
    results = []
    for i in range(1, count):
        t = i / count
        results.append({
            "frame_offset": start_index + i,
            "position": {
                "x": _lerp(kf_start["position"]["x"], kf_end["position"]["x"], t),
                "y": _lerp(kf_start["position"]["y"], kf_end["position"]["y"], t),
                "z": _lerp(kf_start["position"]["z"], kf_end["position"]["z"], t),
            },
            "dimensions": {
                "l": _lerp(kf_start["dimensions"]["l"], kf_end["dimensions"]["l"], t),
                "w": _lerp(kf_start["dimensions"]["w"], kf_end["dimensions"]["w"], t),
                "h": _lerp(kf_start["dimensions"]["h"], kf_end["dimensions"]["h"], t),
            },
            "rotation": {
                "yaw": _lerp(kf_start["rotation"]["yaw"], kf_end["rotation"]["yaw"], t),
            },
        })
    return results

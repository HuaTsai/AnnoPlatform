from app.services.interpolation import interpolate_keyframes

def test_interpolate_position():
    kf_start = {"position": {"x": 0.0, "y": 0.0, "z": 0.0}, "dimensions": {"l": 4.0, "w": 2.0, "h": 1.5}, "rotation": {"yaw": 0.0}}
    kf_end = {"position": {"x": 10.0, "y": 0.0, "z": 0.0}, "dimensions": {"l": 4.0, "w": 2.0, "h": 1.5}, "rotation": {"yaw": 1.0}}
    results = interpolate_keyframes(kf_start, kf_end, start_index=0, end_index=4)
    assert len(results) == 3
    assert results[0]["frame_offset"] == 1
    assert results[1]["frame_offset"] == 2
    assert results[2]["frame_offset"] == 3
    assert abs(results[1]["position"]["x"] - 5.0) < 0.001
    assert abs(results[1]["rotation"]["yaw"] - 0.5) < 0.001

def test_interpolate_adjacent_frames():
    kf_start = {"position": {"x": 0, "y": 0, "z": 0}, "dimensions": {"l": 1, "w": 1, "h": 1}, "rotation": {"yaw": 0}}
    kf_end = {"position": {"x": 1, "y": 0, "z": 0}, "dimensions": {"l": 1, "w": 1, "h": 1}, "rotation": {"yaw": 0}}
    results = interpolate_keyframes(kf_start, kf_end, start_index=0, end_index=1)
    assert len(results) == 0

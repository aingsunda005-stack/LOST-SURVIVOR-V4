extends Node
## Real Device Detection, Android 10+ Compatibility, Memory & Adaptive FPS Optimizer (Godot 4.3).

signal capabilities_detected(caps: Dictionary)
signal settings_applied(settings: Dictionary)

const SETTINGS_PATH := "user://device_perf_settings.cfg"

var device_caps: Dictionary = {}
var current_settings: Dictionary = {
	"graphics_preset": "Low",
	"fps_limit": 30,
	"shadow_quality": "Off",
	"texture_quality": "Low",
	"effects_quality": "Low",
	"render_distance": 140.0,
	"resolution_scale": 0.70,
	"anti_aliasing": false,
	"auto_low_end_mode": true,
	"adaptive_fps": true,
	"dynamic_resolution": true,
	"vsync": true
}

var _sample_elapsed: float = 0.0
var _sample_frames: int = 0
var _low_fps_streak: int = 0
var _high_fps_streak: int = 0
var _dynamic_scale: float = 0.70
var _adaptive_shadows_off: bool = false

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	detect_device_capabilities()
	if not _load_saved_settings():
		auto_optimize_for_device()
	else:
		apply_runtime_settings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		# Throttle rendering & pause audio buses in background to prevent Android 10 OOM/battery kill
		Engine.max_fps = 10
		AudioServer.set_bus_mute(0, true)
	elif what == NOTIFICATION_APPLICATION_RESUMED or what == NOTIFICATION_APPLICATION_FOCUS_IN:
		AudioServer.set_bus_mute(0, false)
		Engine.max_fps = int(current_settings.get("fps_limit", 30))

func _process(delta: float) -> void:
	if not bool(current_settings.get("adaptive_fps", true)):
		return
	_sample_elapsed += delta
	_sample_frames += 1
	if _sample_elapsed < 0.75:
		return

	var avg_fps := float(_sample_frames) / max(0.01, _sample_elapsed)
	_sample_elapsed = 0.0
	_sample_frames = 0

	var target_fps := float(current_settings.get("fps_limit", 30))
	var base_scale := float(current_settings.get("resolution_scale", 0.75))

	if avg_fps < max(16.0, target_fps * 0.82):
		_low_fps_streak += 1
		_high_fps_streak = 0
		if bool(current_settings.get("dynamic_resolution", true)) and _dynamic_scale > 0.55:
			_dynamic_scale = max(0.55, _dynamic_scale - 0.05)
			_apply_viewport_scale(_dynamic_scale)
		if _low_fps_streak >= 2 and not _adaptive_shadows_off:
			_adaptive_shadows_off = true
			RenderingServer.directional_shadow_atlas_set_size(0, false)
	elif avg_fps >= max(18.0, target_fps * 0.95):
		_high_fps_streak += 1
		_low_fps_streak = 0
		if _high_fps_streak >= 4 and bool(current_settings.get("dynamic_resolution", true)) and _dynamic_scale < base_scale:
			_dynamic_scale = min(base_scale, _dynamic_scale + 0.05)
			_apply_viewport_scale(_dynamic_scale)
		if _high_fps_streak >= 6 and _adaptive_shadows_off:
			_adaptive_shadows_off = false
			_apply_shadow_quality(str(current_settings.get("shadow_quality", "Off")))

func detect_device_capabilities() -> Dictionary:
	var os_name := OS.get_name()
	var os_version := OS.get_version()
	var gpu_name := RenderingServer.get_video_adapter_name()
	var gpu_vendor := RenderingServer.get_video_adapter_vendor()
	var cpu_cores := max(1, OS.get_processor_count())
	var screen_size := DisplayServer.window_get_size()
	var refresh_rate := DisplayServer.screen_get_refresh_rate()
	if refresh_rate <= 0.0:
		refresh_rate = 60.0

	var ram_mb := _read_system_ram_mb()
	var ram_gb := round((float(ram_mb) / 1024.0) * 10.0) / 10.0
	var android_api := _parse_android_api(os_version) if os_name == "Android" else 0

	var low_gpu := _is_low_end_gpu(gpu_name)
	var tier := "mid"
	if ram_mb <= 2300 or low_gpu or (os_name == "Android" and cpu_cores <= 4):
		tier = "low"
	elif ram_mb <= 3500:
		tier = "mid"
	elif ram_mb >= 5800 and refresh_rate >= 85.0 and not low_gpu:
		tier = "ultra"
	else:
		tier = "high"

	device_caps = {
		"os_name": os_name,
		"os_version": os_version,
		"android_api": android_api,
		"ram_mb": ram_mb,
		"ram_gb": ram_gb,
		"cpu_cores": cpu_cores,
		"screen_width": screen_size.x,
		"screen_height": screen_size.y,
		"refresh_rate": refresh_rate,
		"gpu_name": gpu_name,
		"gpu_vendor": gpu_vendor,
		"tier": tier,
		"supports_high_refresh": refresh_rate >= 85.0 and tier != "low",
		"low_end_recommended": tier == "low" or ram_mb <= 2300
	}
	emit_signal("capabilities_detected", device_caps)
	return device_caps

func auto_optimize_for_device() -> Dictionary:
	if device_caps.is_empty():
		detect_device_capabilities()
	var tier := str(device_caps.get("tier", "low"))
	if tier == "low" or bool(device_caps.get("low_end_recommended", false)):
		enable_auto_low_end_mode()
	elif tier == "mid":
		apply_preset("Medium")
	elif tier == "ultra":
		apply_preset("Ultra")
	else:
		apply_preset("High")
	return current_settings

func enable_auto_low_end_mode() -> void:
	current_settings["graphics_preset"] = "Low"
	current_settings["fps_limit"] = 30
	current_settings["shadow_quality"] = "Off"
	current_settings["texture_quality"] = "Low"
	current_settings["effects_quality"] = "Low"
	current_settings["render_distance"] = 140.0
	current_settings["resolution_scale"] = 0.68
	current_settings["anti_aliasing"] = false
	current_settings["auto_low_end_mode"] = true
	current_settings["adaptive_fps"] = true
	current_settings["dynamic_resolution"] = true
	apply_runtime_settings()
	_save_settings()

func apply_preset(preset_name: String) -> void:
	var canonical := preset_name
	if canonical == "Smooth":
		canonical = "Low"
	elif canonical == "Standard":
		canonical = "Medium"

	current_settings["graphics_preset"] = canonical
	current_settings["auto_low_end_mode"] = canonical == "Low"
	match canonical:
		"Low":
			current_settings["fps_limit"] = 30
			current_settings["shadow_quality"] = "Off"
			current_settings["texture_quality"] = "Low"
			current_settings["effects_quality"] = "Low"
			current_settings["render_distance"] = 140.0
			current_settings["resolution_scale"] = 0.65
			current_settings["anti_aliasing"] = false
		"Medium":
			current_settings["fps_limit"] = 40
			current_settings["shadow_quality"] = "Low"
			current_settings["texture_quality"] = "Medium"
			current_settings["effects_quality"] = "Medium"
			current_settings["render_distance"] = 210.0
			current_settings["resolution_scale"] = 0.80
			current_settings["anti_aliasing"] = false
		"High":
			current_settings["fps_limit"] = 60
			current_settings["shadow_quality"] = "High"
			current_settings["texture_quality"] = "High"
			current_settings["effects_quality"] = "High"
			current_settings["render_distance"] = 280.0
			current_settings["resolution_scale"] = 1.0
			current_settings["anti_aliasing"] = true
		"Ultra":
			var can_90 := bool(device_caps.get("supports_high_refresh", false))
			current_settings["fps_limit"] = 90 if can_90 else 60
			current_settings["shadow_quality"] = "High"
			current_settings["texture_quality"] = "High"
			current_settings["effects_quality"] = "Ultra"
			current_settings["render_distance"] = 340.0
			current_settings["resolution_scale"] = 1.0
			current_settings["anti_aliasing"] = true

	apply_runtime_settings()
	_save_settings()

func set_fps_limit(fps: int) -> void:
	var allowed := [20, 30, 40, 60, 90]
	current_settings["fps_limit"] = fps if fps in allowed else 30
	apply_runtime_settings()
	_save_settings()

func apply_runtime_settings() -> void:
	var fps_cap := int(current_settings.get("fps_limit", 30))
	Engine.max_fps = fps_cap
	var vsync_mode := DisplayServer.VSYNC_ENABLED if bool(current_settings.get("vsync", true)) else DisplayServer.VSYNC_DISABLED
	DisplayServer.window_set_vsync_mode(vsync_mode)

	_dynamic_scale = float(current_settings.get("resolution_scale", 0.70))
	_apply_viewport_scale(_dynamic_scale)
	_apply_shadow_quality(str(current_settings.get("shadow_quality", "Off")))

	var viewport := get_viewport()
	if viewport:
		var aa := bool(current_settings.get("anti_aliasing", false))
		viewport.msaa_3d = Viewport.MSAA_2X if aa else Viewport.MSAA_DISABLED
		viewport.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA if aa else Viewport.SCREEN_SPACE_AA_DISABLED
		viewport.mesh_lod_threshold = 2.5 if bool(current_settings.get("auto_low_end_mode", false)) else 1.2

	emit_signal("settings_applied", current_settings)

func _apply_viewport_scale(scale_val: float) -> void:
	var viewport := get_viewport()
	if viewport:
		viewport.scaling_3d_scale = clampf(scale_val, 0.55, 1.0)

func _apply_shadow_quality(quality: String) -> void:
	match quality:
		"Off":
			RenderingServer.directional_shadow_atlas_set_size(0, false)
		"Low":
			RenderingServer.directional_shadow_atlas_set_size(512, true)
		"Medium":
			RenderingServer.directional_shadow_atlas_set_size(1024, true)
		_:
			RenderingServer.directional_shadow_atlas_set_size(2048, true)

func _read_system_ram_mb() -> int:
	if FileAccess.file_exists("/proc/meminfo"):
		var f := FileAccess.open("/proc/meminfo", FileAccess.READ)
		if f:
			while not f.eof_reached():
				var line := f.get_line()
				if line.begins_with("MemTotal:"):
					var parts := line.split(" ", false)
					if parts.size() >= 2 and parts[1].is_valid_int():
						return int(int(parts[1]) / 1024)
	return 2048 if OS.get_name() == "Android" else 4096

func _parse_android_api(ver_str: String) -> int:
	var major := int(ver_str.get_slice(".", 0)) if ver_str.is_valid_int() or ver_str.contains(".") else 10
	if major <= 10:
		return 29
	if major == 11:
		return 30
	if major == 12:
		return 31
	if major == 13:
		return 33
	if major == 14:
		return 34
	return 35

func _is_low_end_gpu(gpu_name: String) -> bool:
	var lower := gpu_name.to_lower()
	return (
		"mali-g31" in lower
		or "mali-g52" in lower
		or "mali-t" in lower
		or "powervr" in lower
		or "adreno (tm) 5" in lower
		or "adreno (tm) 610" in lower
	)

func _save_settings() -> void:
	var cfg := ConfigFile.new()
	for k in current_settings.keys():
		cfg.set_value("perf", k, current_settings[k])
	cfg.save(SETTINGS_PATH)

func _load_saved_settings() -> bool:
	var cfg := ConfigFile.new()
	if cfg.load(SETTINGS_PATH) != OK:
		return false
	for k in current_settings.keys():
		if cfg.has_section_key("perf", k):
			current_settings[k] = cfg.get_value("perf", k)
	return true

class_name StorageManager
extends RefCounted

## Manages Android user://resources/ directory, capacity checks, and safe pack deletion.

const ROOT_DIR := "user://resources/"
const TEMP_DIR := "user://resources/.partial/"
const SAFETY_HEADROOM_BYTES := 262144

static func ensure_directories() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(ROOT_DIR))
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(TEMP_DIR))

static func get_available_bytes() -> int:
	ensure_directories()
	var dir := DirAccess.open(ROOT_DIR)
	if dir == null:
		return 0
	return dir.get_space_left()

static func has_capacity_for(remaining_bytes: int) -> bool:
	return get_available_bytes() >= (remaining_bytes + SAFETY_HEADROOM_BYTES)

static func get_partial_path(pack_id: String) -> String:
	return "%s%s.part" % [TEMP_DIR, pack_id]

static func get_partial_bytes(pack_id: String) -> int:
	var p := get_partial_path(pack_id)
	if not FileAccess.file_exists(p):
		return 0
	var f := FileAccess.open(p, FileAccess.READ)
	if f == null:
		return 0
	var sz := f.get_length()
	f.close()
	return sz

static func delete_partial(pack_id: String) -> void:
	var p := get_partial_path(pack_id)
	if FileAccess.file_exists(p):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(p))

static func delete_installed_pack(target_path: String, is_required: bool) -> Dictionary:
	if is_required:
		return {"ok": false, "reason": "Paket CORE wajib tidak dapat dihapus."}
	if FileAccess.file_exists(target_path):
		var err := DirAccess.remove_absolute(ProjectSettings.globalize_path(target_path))
		if err != OK:
			return {"ok": false, "reason": "Gagal menghapus file paket (%d)." % err}
	return {"ok": true}

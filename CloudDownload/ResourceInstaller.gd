class_name ResourceInstaller
extends RefCounted

## Atomically verifies and moves staged .part packages into user://resources/ and mounts them.

const INSTALLED_INDEX_PATH := "user://resources/installed_manifest.json"

static func install_verified_pack(pack: ResourceManifest.PackEntry, staged_part_path: String) -> Dictionary:
	StorageManager.ensure_directories()
	var validation := ChecksumValidator.validate_file(staged_part_path, pack.size_bytes, pack.sha256)
	if not validation.get("ok", false):
		# Keep previous installed version intact while removing corrupted partial staging file
		StorageManager.delete_partial(pack.id)
		return validation

	var global_stage := ProjectSettings.globalize_path(staged_part_path)
	var global_target := ProjectSettings.globalize_path(pack.target_path)
	var target_dir := global_target.get_base_dir()
	DirAccess.make_dir_recursive_absolute(target_dir)

	var backup_path := global_target + ".bak"
	if FileAccess.file_exists(global_target):
		DirAccess.rename_absolute(global_target, backup_path)

	var err := DirAccess.rename_absolute(global_stage, global_target)
	if err != OK:
		if FileAccess.file_exists(backup_path):
			DirAccess.rename_absolute(backup_path, global_target)
		return {"ok": false, "reason": "Gagal memindahkan paket terverifikasi (%d)." % err}

	if FileAccess.file_exists(backup_path):
		DirAccess.remove_absolute(backup_path)

	_update_installed_index(pack)
	return {"ok": true, "path": pack.target_path, "version": pack.version}

static func _update_installed_index(pack: ResourceManifest.PackEntry) -> void:
	var index: Dictionary = load_installed_index()
	index[pack.id] = {
		"version": pack.version,
		"sha256": pack.sha256,
		"sizeBytes": pack.size_bytes,
		"path": pack.target_path,
		"installedAt": Time.get_datetime_string_from_system(true),
	}
	var f := FileAccess.open(INSTALLED_INDEX_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(index, "\t"))
		f.close()

static func load_installed_index() -> Dictionary:
	if not FileAccess.file_exists(INSTALLED_INDEX_PATH):
		return {}
	var f := FileAccess.open(INSTALLED_INDEX_PATH, FileAccess.READ)
	if f == null:
		return {}
	var text := f.get_as_text()
	f.close()
	var parsed: Variant = JSON.parse_string(text)
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}

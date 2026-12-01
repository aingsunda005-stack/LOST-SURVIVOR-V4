class_name ResourceManifest
extends RefCounted

## Parses and validates remote HTTPS cloud resource pack manifests for Last Survivor.

const ALLOWED_CATEGORIES := [
	"CORE PACK",
	"BERMUDA MAP PACK",
	"HD TEXTURE PACK",
	"CHARACTER PACK",
	"WEAPON PACK",
	"AUDIO PACK",
	"SAKURA SEASON PACK",
]

class PackEntry:
	var id: String = ""
	var name: String = ""
	var category: String = ""
	var version: String = ""
	var size_bytes: int = 0
	var sha256: String = ""
	var required: bool = false
	var download_url: String = ""
	var target_path: String = ""

static func parse_manifest_json(json_text: String) -> Dictionary:
	var parsed: Variant = JSON.parse_string(json_text)
	if typeof(parsed) != TYPE_DICTIONARY:
		return {"ok": false, "error": "Invalid manifest JSON root object", "packs": []}

	var root: Dictionary = parsed
	if not root.has("packs") or typeof(root["packs"]) != TYPE_ARRAY:
		return {"ok": false, "error": "Manifest missing packs array", "packs": []}

	var entries: Array[PackEntry] = []
	for item in root["packs"]:
		if typeof(item) != TYPE_DICTIONARY:
			return {"ok": false, "error": "Pack entry must be a JSON object", "packs": []}
		var d: Dictionary = item
		var entry := PackEntry.new()
		entry.id = str(d.get("id", ""))
		entry.name = str(d.get("name", ""))
		entry.category = str(d.get("category", ""))
		entry.version = str(d.get("version", ""))
		entry.size_bytes = int(d.get("sizeBytes", 0))
		entry.sha256 = str(d.get("sha256", "")).to_lower()
		entry.required = bool(d.get("required", false))
		entry.download_url = str(d.get("downloadUrl", ""))
		entry.target_path = str(d.get("androidTargetPath", "user://resources/%s.lspak" % entry.id))

		if entry.id.is_empty() or entry.size_bytes <= 0:
			return {"ok": false, "error": "Invalid pack id or sizeBytes for %s" % entry.id, "packs": []}
		if not is_valid_https_url(entry.download_url):
			return {"ok": false, "error": "Download URL must use HTTPS: %s" % entry.download_url, "packs": []}
		if entry.sha256.length() != 64:
			return {"ok": false, "error": "Invalid SHA-256 hex length for %s" % entry.id, "packs": []}
		if not ALLOWED_CATEGORIES.has(entry.category):
			return {"ok": false, "error": "Unknown category %s" % entry.category, "packs": []}
		entries.append(entry)

	return {"ok": true, "error": "", "packs": entries}

static func is_valid_https_url(url: String) -> bool:
	if url.begins_with("https://"):
		return true
	return false

class_name DownloadManager
extends Node

## Resumable HTTPS chunked Range downloader for Last Survivor Android resource packs.

signal progress_updated(pack_id: String, progress: DownloadProgress)
signal pack_installed(pack_id: String, version: String)
signal download_failed(pack_id: String, reason: String)
signal cellular_confirmation_needed(pack_id: String, reason: String)

@export var manifest_url: String = "https://cdn.example.com/last-survivor/manifest.json"
@export var network_monitor: NetworkMonitor

var manifest_packs: Array[ResourceManifest.PackEntry] = []
var active_progress: Dictionary = {} # pack_id -> DownloadProgress

var _client: HTTPClient = HTTPClient.new()
var _active_pack: ResourceManifest.PackEntry = null
var _active_file: FileAccess = null
var _paused: bool = false
var _cancelled: bool = false

func start_download(pack: ResourceManifest.PackEntry, allow_cellular_once: bool = false) -> void:
	if network_monitor != null:
		var perm := network_monitor.can_download(allow_cellular_once)
		if not perm.get("allowed", false):
			if perm.get("requires_cellular_confirm", false):
				cellular_confirmation_needed.emit(pack.id, str(perm.get("reason", "")))
			else:
				download_failed.emit(pack.id, str(perm.get("reason", "Offline")))
			return

	var resume_offset := StorageManager.get_partial_bytes(pack.id)
	var remaining := maxi(0, pack.size_bytes - resume_offset)
	if not StorageManager.has_capacity_for(remaining):
		download_failed.emit(pack.id, "Penyimpanan perangkat tidak mencukupi.")
		return

	_active_pack = pack
	_paused = false
	_cancelled = false

	var prog := DownloadProgress.new()
	prog.pack_id = pack.id
	prog.total_bytes = pack.size_bytes
	prog.downloaded_bytes = resume_offset
	prog.status = "downloading"
	prog.reset_window()
	active_progress[pack.id] = prog

	var part_path := StorageManager.get_partial_path(pack.id)
	var mode := FileAccess.READ_WRITE if FileAccess.file_exists(part_path) else FileAccess.WRITE_READ
	_active_file = FileAccess.open(part_path, mode)
	if _active_file == null:
		download_failed.emit(pack.id, "Gagal membuka file sementara.")
		return
	_active_file.seek_end()

	_begin_http_range_stream(pack.download_url, resume_offset)

func pause_download() -> void:
	if _active_pack == null:
		return
	_paused = true
	if _active_file != null:
		_active_file.flush()
		_active_file.close()
		_active_file = null
	_client.close()
	var prog: DownloadProgress = active_progress.get(_active_pack.id)
	if prog != null:
		prog.status = "paused"
		prog.bytes_per_sec = 0.0
		progress_updated.emit(_active_pack.id, prog)
	_active_pack = null

func cancel_download(pack_id: String) -> void:
	_cancelled = true
	if _active_file != null:
		_active_file.close()
		_active_file = null
	_client.close()
	StorageManager.delete_partial(pack_id)
	if active_progress.has(pack_id):
		var prog: DownloadProgress = active_progress[pack_id]
		prog.downloaded_bytes = 0
		prog.status = "not_downloaded"
		progress_updated.emit(pack_id, prog)
	_active_pack = null

func _begin_http_range_stream(url: String, offset: int) -> void:
	if not ResourceManifest.is_valid_https_url(url):
		download_failed.emit(_active_pack.id, "URL harus memakai HTTPS.")
		return
	var stripped := url.trim_prefix("https://")
	var slash := stripped.find("/")
	var host := stripped.substr(0, slash) if slash > 0 else stripped
	var path := stripped.substr(slash) if slash > 0 else "/"

	var tls := TLSOptions.client()
	var err := _client.connect_to_host(host, 443, tls)
	if err != OK:
		download_failed.emit(_active_pack.id, "Gagal terhubung ke server CDN.")
		return

	while _client.get_status() == HTTPClient.STATUS_CONNECTING or _client.get_status() == HTTPClient.STATUS_RESOLVING:
		_client.poll()
		await get_tree().process_frame
		if _paused or _cancelled:
			return

	var headers := PackedStringArray(["Accept-Encoding: identity"])
	if offset > 0:
		headers.append("Range: bytes=%d-" % offset)

	err = _client.request(HTTPClient.METHOD_GET, path, headers)
	if err != OK:
		download_failed.emit(_active_pack.id, "Permintaan HTTP Range gagal.")
		return

	while _client.get_status() == HTTPClient.STATUS_REQUESTING:
		_client.poll()
		await get_tree().process_frame
		if _paused or _cancelled:
			return

	var code := _client.get_response_code()
	if code != 200 and code != 206:
		download_failed.emit(_active_pack.id, "Server merespons kode HTTP %d" % code)
		return

	var prog: DownloadProgress = active_progress[_active_pack.id]
	while _client.get_status() == HTTPClient.STATUS_BODY:
		if _paused or _cancelled:
			return
		_client.poll()
		var chunk := _client.read_response_body_chunk()
		if chunk.size() > 0 and _active_file != null:
			_active_file.store_buffer(chunk)
			prog.record_bytes(chunk.size())
			progress_updated.emit(_active_pack.id, prog)
		await get_tree().process_frame

	if _active_file != null:
		_active_file.flush()
		_active_file.close()
		_active_file = null

	prog.status = "verifying"
	progress_updated.emit(_active_pack.id, prog)

	var part_path := StorageManager.get_partial_path(_active_pack.id)
	var install_res := ResourceInstaller.install_verified_pack(_active_pack, part_path)
	if not install_res.get("ok", false):
		prog.status = "error"
		prog.error_message = str(install_res.get("reason", "Verifikasi gagal"))
		download_failed.emit(_active_pack.id, prog.error_message)
		return

	prog.status = "installed"
	progress_updated.emit(_active_pack.id, prog)
	pack_installed.emit(_active_pack.id, _active_pack.version)
	_active_pack = null

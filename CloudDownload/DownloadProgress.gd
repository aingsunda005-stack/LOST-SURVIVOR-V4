class_name DownloadProgress
extends RefCounted

## Tracks real byte transfer progress, rolling throughput (bytes/sec), and ETA.

var pack_id: String = ""
var total_bytes: int = 0
var downloaded_bytes: int = 0
var bytes_per_sec: float = 0.0
var eta_seconds: float = -1.0
var status: String = "not_downloaded" # not_downloaded | downloading | paused | verifying | installing | installed | error
var error_message: String = ""

var _window_start_ms: int = 0
var _window_bytes: int = 0

func reset_window() -> void:
	_window_start_ms = Time.get_ticks_msec()
	_window_bytes = 0
	bytes_per_sec = 0.0
	eta_seconds = -1.0

func record_bytes(chunk_len: int) -> void:
	downloaded_bytes = mini(total_bytes, downloaded_bytes + chunk_len)
	_window_bytes += chunk_len
	var now_ms := Time.get_ticks_msec()
	var elapsed_ms := now_ms - _window_start_ms
	if elapsed_ms >= 200:
		bytes_per_sec = (float(_window_bytes) / float(elapsed_ms)) * 1000.0
		var remaining := maxi(0, total_bytes - downloaded_bytes)
		eta_seconds = (float(remaining) / bytes_per_sec) if bytes_per_sec > 0.0 else -1.0
	if elapsed_ms >= 1000:
		_window_start_ms = now_ms
		_window_bytes = 0

func get_percent() -> int:
	if total_bytes <= 0:
		return 0
	return clampi(int(round((float(downloaded_bytes) / float(total_bytes)) * 100.0)), 0, 100)

func format_speed_label() -> String:
	if bytes_per_sec >= 1048576.0:
		return "%.1f MB/s" % (bytes_per_sec / 1048576.0)
	if bytes_per_sec >= 1024.0:
		return "%d KB/s" % int(round(bytes_per_sec / 1024.0))
	return "%d B/s" % int(round(bytes_per_sec))

func format_eta_label() -> String:
	if eta_seconds < 0.0:
		return "Menghitung..."
	if eta_seconds < 60.0:
		return "%02d detik" % maxi(1, int(ceil(eta_seconds)))
	return "%02d menit" % maxi(1, int(ceil(eta_seconds / 60.0)))

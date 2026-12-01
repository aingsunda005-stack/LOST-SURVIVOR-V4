class_name NetworkMonitor
extends Node

## Monitors Wi-Fi vs Cellular vs Offline policies for Android cloud downloads.

signal network_changed(network_type: String)

enum NetworkMode { AUTO, WIFI, CELLULAR, OFFLINE }

@export var wifi_only: bool = true
@export var auto_download_wifi: bool = true
@export var allow_cellular: bool = false
@export var auto_download_on_lobby: bool = true

var active_network: String = "wifi"

func detect_network() -> String:
	if OS.has_feature("android") and Engine.has_singleton("ConnectivityHelper"):
		var helper := Engine.get_singleton("ConnectivityHelper")
		if helper.has_method("getNetworkType"):
			active_network = str(helper.call("getNetworkType"))
			return active_network
	return active_network

func set_network_type(next_type: String) -> void:
	if next_type != active_network:
		active_network = next_type
		network_changed.emit(active_network)

func can_download(user_confirmed_cellular: bool = false) -> Dictionary:
	var net := detect_network()
	if net == "offline":
		return {"allowed": false, "requires_cellular_confirm": false, "reason": "Tidak ada koneksi internet."}
	if net == "wifi":
		return {"allowed": true, "requires_cellular_confirm": false}
	if wifi_only and not allow_cellular:
		return {
			"allowed": false,
			"requires_cellular_confirm": true,
			"reason": "Mode Wi-Fi Only aktif. Izinkan data seluler untuk melanjutkan.",
		}
	if not user_confirmed_cellular:
		return {
			"allowed": false,
			"requires_cellular_confirm": true,
			"reason": "Mengunduh via data seluler memakai kuota paket internet.",
		}
	return {"allowed": true, "requires_cellular_confirm": false}

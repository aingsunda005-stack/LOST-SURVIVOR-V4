extends Node
## Global GameManager autoload for Last Survivor - Season 1 Sakura & Bermuda (Godot 4).

signal state_changed(new_state: String)
signal currency_updated(coins: int, diamonds: int)

enum MatchMode { CLASSIC, RANKED, TRAINING_GROUND }
enum TeamSize { SOLO, DUO, SQUAD }

const BERMUDA_ZONES: Array[String] = [
	"Clock Tower", "Peak", "Hangar", "Factory", "Mill",
	"Riverside", "Bimasakti Strip", "Observatory", "Shipyard", "Cape Town"
]

const RANK_TIERS: Array[Dictionary] = [
	{"name": "Bronze", "min_rp": 0},
	{"name": "Silver", "min_rp": 500},
	{"name": "Gold", "min_rp": 1000},
	{"name": "Platinum", "min_rp": 1500},
	{"name": "Diamond", "min_rp": 2000},
	{"name": "Heroic", "min_rp": 2600},
	{"name": "Master", "min_rp": 3200}
]

var current_state: String = "boot_loading"
var selected_mode: int = MatchMode.CLASSIC
var selected_team_size: int = TeamSize.SQUAD
var selected_character_id: String = "char_kael"

var player_profile: Dictionary = {
	"uid": "",
	"auth_provider": "guest",
	"nickname": "Survivor_01",
	"level": 1,
	"xp": 0,
	"coins": 4500,
	"diamonds": 350,
	"rank_points": 180,
	"rank_tier": "Bronze",
	"season_number": 1,
	"season_xp": 0,
	"season_tier": 1,
	"season_pass_elite": false,
	"kills": 0,
	"wins": 0,
	"matches": 0
}

var graphics_settings: Dictionary = {
	"preset": "Low", # Low, Medium, High, Ultra
	"shadows": false,
	"render_distance": 140.0,
	"anti_aliasing": 0,
	"fps_cap": 30,
	"resolution_scale": 0.70,
	"auto_low_end_mode": true
}

func set_state(new_state: String) -> void:
	current_state = new_state
	emit_signal("state_changed", new_state)

func get_queue_key() -> String:
	var mode_str := "Classic"
	if selected_mode == MatchMode.RANKED:
		mode_str = "Ranked"
	elif selected_mode == MatchMode.TRAINING_GROUND:
		return "Training Ground:Solo"
	var size_str := "Squad"
	if selected_team_size == TeamSize.SOLO:
		size_str = "Solo"
	elif selected_team_size == TeamSize.DUO:
		size_str = "Duo"
	return "%s:%s" % [mode_str, size_str]

func compute_rank_tier(points: int) -> String:
	var tier := "Bronze"
	for entry in RANK_TIERS:
		if points >= int(entry["min_rp"]):
			tier = str(entry["name"])
	return tier

func apply_graphics_preset(preset_name: String) -> void:
	var optimizer := get_node_or_null("/root/DeviceOptimizer")
	if optimizer and optimizer.has_method("apply_preset"):
		optimizer.call("apply_preset", preset_name)
		var synced: Dictionary = optimizer.get("current_settings")
		graphics_settings["preset"] = str(synced.get("graphics_preset", preset_name))
		graphics_settings["shadows"] = str(synced.get("shadow_quality", "Off")) != "Off"
		graphics_settings["fps_cap"] = int(synced.get("fps_limit", 30))
		graphics_settings["resolution_scale"] = float(synced.get("resolution_scale", 0.70))
		graphics_settings["render_distance"] = float(synced.get("render_distance", 140.0))
		graphics_settings["anti_aliasing"] = 1 if bool(synced.get("anti_aliasing", false)) else 0
		graphics_settings["auto_low_end_mode"] = bool(synced.get("auto_low_end_mode", false))
		return

	graphics_settings["preset"] = preset_name
	var viewport := get_viewport()
	match preset_name:
		"Smooth", "Low":
			graphics_settings["shadows"] = false
			graphics_settings["fps_cap"] = 30
			graphics_settings["resolution_scale"] = 0.65
		"Standard", "Medium":
			graphics_settings["shadows"] = true
			graphics_settings["fps_cap"] = 40
			graphics_settings["resolution_scale"] = 0.80
		"High":
			graphics_settings["shadows"] = true
			graphics_settings["fps_cap"] = 60
			graphics_settings["resolution_scale"] = 1.0
		"Ultra":
			graphics_settings["shadows"] = true
			graphics_settings["fps_cap"] = 90
			graphics_settings["resolution_scale"] = 1.0
	Engine.max_fps = int(graphics_settings["fps_cap"])
	if viewport:
		viewport.scaling_3d_scale = float(graphics_settings["resolution_scale"])

func trigger_auto_optimization() -> void:
	var optimizer := get_node_or_null("/root/DeviceOptimizer")
	if optimizer and optimizer.has_method("auto_optimize_for_device"):
		optimizer.call("auto_optimize_for_device")

func add_currency(coins_delta: int, diamonds_delta: int) -> void:
	player_profile["coins"] = max(0, int(player_profile["coins"]) + coins_delta)
	player_profile["diamonds"] = max(0, int(player_profile["diamonds"]) + diamonds_delta)
	emit_signal("currency_updated", player_profile["coins"], player_profile["diamonds"])

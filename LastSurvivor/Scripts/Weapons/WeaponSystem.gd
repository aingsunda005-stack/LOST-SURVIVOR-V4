extends Node3D
## Original weapon stats, Scope 1x-4x attachment compatibility, magazine/reload cycle, and raycast ballistics for Last Survivor.

signal ammo_changed(mag: int, reserve: int, weapon_name: String)
signal scope_changed(scope_id: String, zoom_mult: float, sens_scale: float)

const SCOPE_CATALOG: Dictionary = {
	"none": {"name": "Iron Sights", "zoom": 1.25, "sens_scale": 0.90},
	"scope_1x": {"name": "Scope 1x Red Dot", "zoom": 1.40, "sens_scale": 0.85},
	"scope_2x": {"name": "Scope 2x Holo", "zoom": 2.00, "sens_scale": 0.68},
	"scope_3x": {"name": "Scope 3x BDC", "zoom": 3.00, "sens_scale": 0.50},
	"scope_4x": {"name": "Scope 4x Precision", "zoom": 4.00, "sens_scale": 0.36}
}

const WEAPON_CATALOG: Dictionary = {
	"ar_pulse": {"name": "VX-47 Stryker", "category": "Assault Rifle", "damage": 24.0, "rpm": 620.0, "mag": 30, "reload": 1.85, "range": 140.0, "scopes": ["scope_1x", "scope_2x", "scope_3x", "scope_4x"]},
	"smg_viper": {"name": "Krait-9 Rapid", "category": "SMG", "damage": 16.0, "rpm": 880.0, "mag": 36, "reload": 1.45, "range": 85.0, "scopes": ["scope_1x", "scope_2x"]},
	"sg_titan": {"name": "Breacher-12", "category": "Shotgun", "damage": 76.0, "rpm": 85.0, "mag": 6, "reload": 2.2, "range": 32.0, "scopes": ["scope_1x"]},
	"sniper_falcon": {"name": "Longshot-M9", "category": "Sniper", "damage": 88.0, "rpm": 42.0, "mag": 5, "reload": 2.6, "range": 260.0, "scopes": ["scope_2x", "scope_3x", "scope_4x"]},
	"pistol_sidearm": {"name": "P-22 Tactical", "category": "Pistol", "damage": 21.0, "rpm": 320.0, "mag": 12, "reload": 1.2, "range": 65.0, "scopes": ["scope_1x"]},
	"melee_blade": {"name": "Titan Edge", "category": "Melee", "damage": 55.0, "rpm": 95.0, "mag": 1, "reload": 0.0, "range": 3.0, "scopes": []},
	"throw_nova": {"name": "Nova Frag", "category": "Throwable", "damage": 95.0, "rpm": 50.0, "mag": 1, "reload": 1.0, "range": 38.0, "scopes": []}
}

var current_weapon_id: String = "ar_pulse"
var current_scope_id: String = "none"
var scope_inventory: Array[String] = []
var current_mag: int = 30
var reserve_ammo: int = 90
var cooldown: float = 0.0
var is_reloading: bool = false

func equip_weapon(weapon_id: String, reserve: int = 90) -> void:
	if not WEAPON_CATALOG.has(weapon_id):
		return
	if current_scope_id != "none" and not is_scope_compatible(weapon_id, current_scope_id):
		scope_inventory.append(current_scope_id)
		current_scope_id = "none"
	current_weapon_id = weapon_id
	var data: Dictionary = WEAPON_CATALOG[weapon_id]
	current_mag = int(data["mag"])
	reserve_ammo = reserve
	is_reloading = false
	emit_signal("ammo_changed", current_mag, reserve_ammo, str(data["name"]))
	_emit_scope_state()

func is_scope_compatible(weapon_id: String, scope_id: String) -> bool:
	if scope_id == "none":
		return true
	if not WEAPON_CATALOG.has(weapon_id):
		return false
	var scopes: Array = WEAPON_CATALOG[weapon_id]["scopes"]
	return scopes.has(scope_id)

func attach_scope(scope_id: String) -> bool:
	if scope_id == "none":
		return detach_scope()
	if not is_scope_compatible(current_weapon_id, scope_id):
		return false
	var idx := scope_inventory.find(scope_id)
	if idx == -1:
		return false
	scope_inventory.remove_at(idx)
	if current_scope_id != "none":
		scope_inventory.append(current_scope_id)
	current_scope_id = scope_id
	_emit_scope_state()
	return true

func detach_scope() -> bool:
	if current_scope_id == "none":
		return false
	scope_inventory.append(current_scope_id)
	current_scope_id = "none"
	_emit_scope_state()
	return true

func _emit_scope_state() -> void:
	var sc: Dictionary = SCOPE_CATALOG.get(current_scope_id, SCOPE_CATALOG["none"])
	emit_signal("scope_changed", current_scope_id, float(sc["zoom"]), float(sc["sens_scale"]))

func _process(delta: float) -> void:
	if cooldown > 0.0:
		cooldown = maxf(0.0, cooldown - delta)

func try_fire(camera: Camera3D) -> Dictionary:
	if is_reloading or cooldown > 0.0:
		return {"fired": false}
	var data: Dictionary = WEAPON_CATALOG[current_weapon_id]
	if str(data["category"]) != "Melee" and current_mag <= 0:
		start_reload()
		return {"fired": false}

	if str(data["category"]) != "Melee":
		current_mag -= 1
	cooldown = 60.0 / float(data["rpm"])
	emit_signal("ammo_changed", current_mag, reserve_ammo, str(data["name"]))

	var space := get_world_3d().direct_space_state
	var origin := camera.global_position
	var end_pos := origin + (-camera.global_transform.basis.z) * float(data["range"])
	var query := PhysicsRayQueryParameters3D.create(origin, end_pos)
	var hit := space.intersect_ray(query)
	return {"fired": true, "hit": hit, "damage": float(data["damage"])}

func start_reload() -> void:
	if is_reloading or reserve_ammo <= 0:
		return
	var data: Dictionary = WEAPON_CATALOG[current_weapon_id]
	var max_mag := int(data["mag"])
	if current_mag >= max_mag:
		return
	is_reloading = true
	await get_tree().create_timer(float(data["reload"])).timeout
	var needed := max_mag - current_mag
	var loaded := mini(needed, reserve_ammo)
	current_mag += loaded
	reserve_ammo -= loaded
	is_reloading = false
	emit_signal("ammo_changed", current_mag, reserve_ammo, str(data["name"]))


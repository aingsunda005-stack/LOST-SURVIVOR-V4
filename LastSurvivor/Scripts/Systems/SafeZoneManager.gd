extends Node3D
## SafeZoneManager handles staged Battle Royale safe-zone shrinking and out-of-zone damage ticks.

signal zone_updated(phase: int, center: Vector2, current_radius: float, target_radius: float, state_label: String, timer_sec: float)

@export var initial_radius: float = 220.0
@export var phases: Array[Dictionary] = [
	{"wait": 30.0, "shrink": 25.0, "target_ratio": 0.68, "dps": 2.0},
	{"wait": 25.0, "shrink": 20.0, "target_ratio": 0.42, "dps": 5.0},
	{"wait": 20.0, "shrink": 18.0, "target_ratio": 0.20, "dps": 10.0},
	{"wait": 15.0, "shrink": 15.0, "target_ratio": 0.06, "dps": 18.0}
]

var current_phase: int = 0
var zone_center: Vector2 = Vector2.ZERO
var next_center: Vector2 = Vector2.ZERO
var current_radius: float = 220.0
var start_radius: float = 220.0
var target_radius: float = 150.0
var is_shrinking: bool = false
var timer: float = 30.0
var active: bool = false

func start_zone(seed_value: int = 101) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_value
	current_phase = 0
	zone_center = Vector2.ZERO
	current_radius = initial_radius
	start_radius = initial_radius
	_prepare_phase(rng)
	active = true

func _prepare_phase(rng: RandomNumberGenerator) -> void:
	if current_phase >= phases.size():
		is_shrinking = false
		timer = 0.0
		return
	var cfg: Dictionary = phases[current_phase]
	start_radius = current_radius
	target_radius = initial_radius * float(cfg["target_ratio"])
	var max_shift := maxf(0.0, (start_radius - target_radius) * 0.45)
	var angle := rng.randf_range(0.0, TAU)
	next_center = zone_center + Vector2(cos(angle), sin(angle)) * rng.randf_range(0.0, max_shift)
	is_shrinking = false
	timer = float(cfg["wait"])

func _process(delta: float) -> void:
	if not active or current_phase >= phases.size():
		return
	var cfg: Dictionary = phases[current_phase]
	timer -= delta
	if not is_shrinking:
		if timer <= 0.0:
			is_shrinking = true
			timer = float(cfg["shrink"])
	else:
		var shrink_dur := maxf(0.1, float(cfg["shrink"]))
		var t := clampf(1.0 - (timer / shrink_dur), 0.0, 1.0)
		current_radius = lerpf(start_radius, target_radius, t)
		zone_center = zone_center.lerp(next_center, delta / shrink_dur)
		if timer <= 0.0:
			current_radius = target_radius
			zone_center = next_center
			current_phase += 1
			var rng := RandomNumberGenerator.new()
			rng.seed = current_phase * 7919
			_prepare_phase(rng)

	var label := "SAFE ZONE SHRINKING" if is_shrinking else "NEXT ZONE IN"
	emit_signal("zone_updated", current_phase + 1, zone_center, current_radius, target_radius, label, maxf(0.0, timer))

func is_inside_zone(world_pos: Vector3) -> bool:
	var p := Vector2(world_pos.x, world_pos.z)
	return p.distance_to(zone_center) <= current_radius

func current_dps() -> float:
	var idx := mini(current_phase, phases.size() - 1)
	return float(phases[idx]["dps"])

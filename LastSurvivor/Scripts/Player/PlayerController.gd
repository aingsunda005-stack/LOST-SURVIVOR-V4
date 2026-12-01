extends CharacterBody3D
## 3rd-person Battle Royale Barebone CharacterBody3D controller with Android touch/desktop input,
## stance collider resizing, SpringArm3D wall collision, and Scope 1x-4x ADS sensitivity/zoom.

enum Stance { STAND, CROUCH, PRONE }

@export var walk_speed: float = 4.6
@export var sprint_speed: float = 7.4
@export var crouch_speed: float = 2.8
@export var prone_speed: float = 1.6
@export var jump_velocity: float = 6.2
@export var gravity: float = 16.5
@export var camera_sensitivity: float = 0.0045
@export var aim_sensitivity: float = 0.0028

@onready var camera_pivot: Node3D = $CameraPivot
@onready var spring_arm: SpringArm3D = $CameraPivot/SpringArm3D
@onready var camera_3d: Camera3D = $CameraPivot/SpringArm3D/Camera3D
@onready var body_collider: CollisionShape3D = $CollisionShape3D
@onready var barebone_anim: AnimationPlayer = $BareboneRig/AnimationPlayer

var stance: int = Stance.STAND
var is_aiming: bool = false
var active_scope_zoom: float = 1.0
var active_scope_sens_scale: float = 1.0
var is_equipping: bool = false
var is_reloading: bool = false
var health: float = 100.0
var max_health: float = 100.0
var armor: float = 0.0
var helmet: float = 0.0
var move_input: Vector2 = Vector2.ZERO
var sprint_input: bool = false
var yaw: float = 0.0
var pitch: float = -0.18

func set_touch_move(dir: Vector2, auto_sprint: bool) -> void:
	move_input = dir
	sprint_input = auto_sprint

func set_scope_optics(zoom_mult: float, sens_scale: float) -> void:
	active_scope_zoom = maxf(1.0, zoom_mult)
	active_scope_sens_scale = clampf(sens_scale, 0.25, 1.0)

func add_look_delta(delta_px: Vector2) -> void:
	var sens := (aim_sensitivity * active_scope_sens_scale) if is_aiming else camera_sensitivity
	yaw -= delta_px.x * sens
	pitch = clampf(pitch - delta_px.y * sens, -0.75, 0.55)
	rotation.y = yaw
	if camera_pivot:
		camera_pivot.rotation.x = pitch

func toggle_crouch() -> void:
	stance = Stance.STAND if stance == Stance.CROUCH else Stance.CROUCH
	_update_stance_collider()

func toggle_prone() -> void:
	stance = Stance.STAND if stance == Stance.PRONE else Stance.PRONE
	_update_stance_collider()

func trigger_jump() -> void:
	if stance != Stance.STAND:
		stance = Stance.STAND
		_update_stance_collider()
		return
	if is_on_floor():
		velocity.y = jump_velocity

func _update_stance_collider() -> void:
	if body_collider and body_collider.shape is CapsuleShape3D:
		var cap := body_collider.shape as CapsuleShape3D
		if stance == Stance.PRONE:
			cap.height = 0.65
			body_collider.position.y = 0.35
		elif stance == Stance.CROUCH:
			cap.height = 1.25
			body_collider.position.y = 0.65
		else:
			cap.height = 1.78
			body_collider.position.y = 0.90

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta

	var input_vec := move_input
	if input_vec.length() < 0.05:
		input_vec = Input.get_vector("move_left", "move_right", "move_forward", "move_back")

	var speed := walk_speed
	if stance == Stance.CROUCH:
		speed = crouch_speed
	elif stance == Stance.PRONE:
		speed = prone_speed
	elif sprint_input or input_vec.length() > 0.82:
		speed = sprint_speed

	var forward := -global_transform.basis.z
	var right := global_transform.basis.x
	var move_dir := (right * input_vec.x + forward * (-input_vec.y)).normalized()

	if move_dir.length() > 0.01:
		velocity.x = move_dir.x * speed
		velocity.z = move_dir.z * speed
	else:
		velocity.x = move_toward(velocity.x, 0.0, speed * 8.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, speed * 8.0 * delta)

	move_and_slide()

	if barebone_anim:
		var target_anim := "idle"
		if is_reloading:
			target_anim = "reload"
		elif is_equipping:
			target_anim = "equip"
		elif not is_on_floor():
			target_anim = "jump"
		elif stance == Stance.PRONE:
			target_anim = "prone"
		elif stance == Stance.CROUCH:
			target_anim = "crouch"
		elif move_dir.length() > 0.01:
			target_anim = "run" if speed >= sprint_speed - 0.5 else "walk"
		if barebone_anim.current_animation != target_anim and barebone_anim.has_animation(target_anim):
			barebone_anim.play(target_anim, 0.14)

	if spring_arm:
		spring_arm.spring_length = 2.4 if is_aiming else 4.6
		spring_arm.collision_mask = 1 # Collides with Bermuda terrain, buildings, & containers

	if camera_3d:
		var base_fov := 62.0
		var target_fov := (base_fov / active_scope_zoom) if is_aiming else base_fov
		camera_3d.fov = lerpf(camera_3d.fov, target_fov, clampf(delta * 12.0, 0.0, 1.0))

func apply_damage(raw_amount: float, headshot: bool = false) -> void:
	var mitigation := 0.0
	if headshot and helmet > 0.0:
		mitigation = minf(0.45, helmet * 0.005)
		helmet = maxf(0.0, helmet - raw_amount * 0.4)
	elif armor > 0.0:
		mitigation = minf(0.45, armor * 0.0045)
		armor = maxf(0.0, armor - raw_amount * 0.5)
	health = maxf(0.0, health - raw_amount * (1.0 - mitigation))


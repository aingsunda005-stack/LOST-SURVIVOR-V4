extends CanvasLayer
## Multi-touch Android HUD controller supporting large left joystick, drag-while-firing right fire button, and customizable layout.

signal joystick_moved(vector: Vector2, auto_sprint: bool)
signal look_dragged(delta: Vector2)
signal fire_pressed(active: bool)
signal action_triggered(action_name: String)

@export var joystick_radius: float = 84.0
@export var auto_sprint_threshold: float = 0.85

var joystick_touch_id: int = -1
var look_touch_id: int = -1
var fire_touch_id: int = -1
var joystick_origin: Vector2 = Vector2(180, 520)

var hud_config_path: String = "user://touch_hud_layout.json"

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		var viewport_size := get_viewport().get_visible_rect().size
		if touch.pressed:
			if touch.position.x < viewport_size.x * 0.42 and joystick_touch_id == -1:
				joystick_touch_id = touch.index
				joystick_origin = touch.position
			elif look_touch_id == -1:
				look_touch_id = touch.index
		else:
			if touch.index == joystick_touch_id:
				joystick_touch_id = -1
				emit_signal("joystick_moved", Vector2.ZERO, false)
			if touch.index == fire_touch_id:
				fire_touch_id = -1
				emit_signal("fire_pressed", false)
			if touch.index == look_touch_id:
				look_touch_id = -1

	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		if drag.index == joystick_touch_id:
			var offset := drag.position - joystick_origin
			var clamped := offset.limit_length(joystick_radius) / joystick_radius
			var auto_sprint := clamped.length() >= auto_sprint_threshold and clamped.y < -0.25
			emit_signal("joystick_moved", clamped, auto_sprint)
		elif drag.index == look_touch_id or drag.index == fire_touch_id:
			emit_signal("look_dragged", drag.relative)

func save_custom_layout(layout_data: Dictionary) -> void:
	var file := FileAccess.open(hud_config_path, FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(layout_data))
		file.close()

func load_custom_layout() -> Dictionary:
	if not FileAccess.file_exists(hud_config_path):
		return {}
	var file := FileAccess.open(hud_config_path, FileAccess.READ)
	if not file:
		return {}
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	return parsed if parsed is Dictionary else {}

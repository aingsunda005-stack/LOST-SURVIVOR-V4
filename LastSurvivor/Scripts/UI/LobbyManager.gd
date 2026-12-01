extends Node3D
## 3D Main Lobby controller supporting horizontal turntable character rotation, mode selection, and party launch.

@export var character_turntable: Node3D
@export var rotation_sensitivity: float = 0.01

var dragging_character: bool = false

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		dragging_character = (event as InputEventScreenTouch).pressed
	elif event is InputEventScreenDrag and dragging_character and character_turntable:
		character_turntable.rotate_y((event as InputEventScreenDrag).relative.x * rotation_sensitivity)

func start_match() -> void:
	GameManager.set_state("match_loading")
	MultiplayerManager.send_packet("match:find", {
		"mode": GameManager.selected_mode,
		"characterId": GameManager.selected_character_id
	})

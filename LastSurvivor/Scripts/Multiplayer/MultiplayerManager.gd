extends Node
## WebSocket authoritative server client for separate mode/team queues, flightPath sync, reconnect, ping, and transform sync.

signal connected_changed(is_connected: bool)
signal party_updated(party_data: Dictionary)
signal match_assigned(match_info: Dictionary)
signal ping_updated(ping_ms: int)

@export var server_ws_url: String = "ws://127.0.0.1:3000/ws"

var socket: WebSocketPeer = WebSocketPeer.new()
var is_connected_to_server: bool = false
var last_ping_sent_msec: int = 0
var ping_timer: float = 0.0
var reconnect_timer: float = 0.0

func connect_to_server(url: String = "") -> void:
	if url != "":
		server_ws_url = url
	socket = WebSocketPeer.new()
	socket.connect_to_url(server_ws_url)

func send_packet(packet_type: String, payload: Dictionary = {}) -> void:
	if socket.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return
	var msg := {"type": packet_type, "payload": payload}
	socket.send_text(JSON.stringify(msg))

func find_match(mode: String, team_size: String) -> void:
	send_packet("match:find", {"mode": mode, "teamSize": team_size})

func cancel_matchmaking() -> void:
	send_packet("match:cancel", {})

func set_party_mode(mode: String, team_size: String) -> void:
	send_packet("party:mode", {"mode": mode, "teamSize": team_size})

func _process(delta: float) -> void:
	socket.poll()
	var state := socket.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		if not is_connected_to_server:
			is_connected_to_server = true
			emit_signal("connected_changed", true)
		while socket.get_available_packet_count() > 0:
			var raw := socket.get_packet().get_string_from_utf8()
			var parsed: Variant = JSON.parse_string(raw)
			if parsed is Dictionary:
				_handle_packet(parsed)
		ping_timer += delta
		if ping_timer >= 3.0:
			ping_timer = 0.0
			last_ping_sent_msec = Time.get_ticks_msec()
			send_packet("ping", {"ts": last_ping_sent_msec})
	elif state == WebSocketPeer.STATE_CLOSED:
		if is_connected_to_server:
			is_connected_to_server = false
			emit_signal("connected_changed", false)
		reconnect_timer += delta
		if reconnect_timer >= 3.0:
			reconnect_timer = 0.0
			connect_to_server()

func _handle_packet(pkt: Dictionary) -> void:
	var ptype := str(pkt.get("type", ""))
	var payload: Variant = pkt.get("payload", {})
	match ptype:
		"pong":
			var rtt := Time.get_ticks_msec() - int(last_ping_sent_msec)
			emit_signal("ping_updated", maxi(1, rtt))
		"party:state":
			if payload is Dictionary:
				emit_signal("party_updated", payload)
		"match:assigned":
			if payload is Dictionary:
				emit_signal("match_assigned", payload)

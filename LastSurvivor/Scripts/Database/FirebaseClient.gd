extends Node
## Firebase REST client wrapper for Guest, Google, Facebook OAuth, Account Upgrade, and Firestore sync in Godot 4.

signal auth_completed(success: bool, uid: String, provider: String)
signal profile_loaded(profile: Dictionary)

var config: Dictionary = {}
var id_token: String = ""
var local_uid: String = ""
var auth_provider: String = "guest"

func _ready() -> void:
	load_runtime_config()

func load_runtime_config() -> void:
	var path := "res://Config/firebase_config.json"
	if not FileAccess.file_exists(path):
		return
	var file := FileAccess.open(path, FileAccess.READ)
	if file:
		var parsed: Variant = JSON.parse_string(file.get_as_text())
		file.close()
		if parsed is Dictionary:
			config = parsed

func sign_in_guest() -> void:
	var api_key := str(config.get("apiKey", ""))
	if api_key == "":
		emit_signal("auth_completed", false, "", "guest")
		return
	var http := HTTPRequest.new()
	add_child(http)
	var url := "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=%s" % api_key
	var body := JSON.stringify({"returnSecureToken": true})
	http.request_completed.connect(func(_res: int, code: int, _hdrs: PackedStringArray, bytes: PackedByteArray) -> void:
		http.queue_free()
		if code == 200:
			var parsed: Variant = JSON.parse_string(bytes.get_string_from_utf8())
			if parsed is Dictionary:
				id_token = str(parsed.get("idToken", ""))
				local_uid = str(parsed.get("localId", ""))
				auth_provider = "guest"
				emit_signal("auth_completed", true, local_uid, "guest")
				return
		emit_signal("auth_completed", false, "", "guest")
	)
	http.request(url, ["Content-Type: application/json"], HTTPClient.METHOD_POST, body)

func sign_in_with_idp(provider_id: String, oauth_token: String, link_existing: bool = false) -> void:
	# provider_id: "google.com" or "facebook.com"
	var api_key := str(config.get("apiKey", ""))
	if api_key == "" or oauth_token == "":
		emit_signal("auth_completed", false, "", provider_id)
		return
	var http := HTTPRequest.new()
	add_child(http)
	var url := "https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=%s" % api_key
	var payload := {
		"postBody": "access_token=%s&providerId=%s" % [oauth_token, provider_id],
		"requestUri": str(config.get("authDomain", "https://localhost")),
		"returnIdpCredential": true,
		"returnSecureToken": true
	}
	if link_existing and id_token != "":
		payload["idToken"] = id_token
	http.request_completed.connect(func(_res: int, code: int, _hdrs: PackedStringArray, bytes: PackedByteArray) -> void:
		http.queue_free()
		if code == 200:
			var parsed: Variant = JSON.parse_string(bytes.get_string_from_utf8())
			if parsed is Dictionary:
				id_token = str(parsed.get("idToken", ""))
				local_uid = str(parsed.get("localId", ""))
				auth_provider = "facebook" if provider_id == "facebook.com" else "google"
				emit_signal("auth_completed", true, local_uid, auth_provider)
				return
		emit_signal("auth_completed", false, "", provider_id)
	)
	http.request(url, ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(payload))

func sign_out() -> void:
	id_token = ""
	local_uid = ""
	auth_provider = "guest"

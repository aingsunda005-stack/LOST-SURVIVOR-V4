class_name ChecksumValidator
extends RefCounted

## Streaming SHA-256 and LSPAK1 header validator for downloaded Android resource files.

const LSPAK_MAGIC := "LSPAK1"
const CHUNK_SIZE := 65536

static func validate_file(file_path: String, expected_size: int, expected_sha256_hex: String) -> Dictionary:
	if not FileAccess.file_exists(file_path):
		return {"ok": false, "reason": "File paket tidak ditemukan di penyimpanan."}

	var f := FileAccess.open(file_path, FileAccess.READ)
	if f == null:
		return {"ok": false, "reason": "Gagal membuka file untuk verifikasi."}

	var actual_size := f.get_length()
	if actual_size != expected_size:
		f.close()
		return {"ok": false, "reason": "Ukuran file tidak sesuai (%d / %d bytes)." % [actual_size, expected_size]}

	var magic_bytes := f.get_buffer(LSPAK_MAGIC.length())
	if magic_bytes.get_string_from_ascii() != LSPAK_MAGIC:
		f.close()
		return {"ok": false, "reason": "Format file LSPAK1 tidak valid atau rusak."}

	f.seek(0)
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	while f.get_position() < actual_size:
		var chunk := f.get_buffer(CHUNK_SIZE)
		if chunk.is_empty():
			break
		ctx.update(chunk)
	f.close()

	var digest_hex := ctx.finish().hex_encode().to_lower()
	if digest_hex != expected_sha256_hex.to_lower():
		return {
			"ok": false,
			"reason": "Checksum SHA-256 tidak cocok (diharapkan %s, diterima %s)." % [
				expected_sha256_hex.substr(0, 12),
				digest_hex.substr(0, 12),
			],
		}
	return {"ok": true, "sha256": digest_hex}

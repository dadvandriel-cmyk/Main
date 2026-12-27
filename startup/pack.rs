// Build one independent record per Hermes version. The phone inflates only its record.
// The release signature covers the manifest, which binds each payload to its name.
use std::{env, fs, path::Path};
const MAGIC: u64 = 0x1F1903C103BC1FC6;
fn record(version: u32, manifest: &[u8], signature: &[u8], data: &[u8]) -> Vec<u8> {
    assert!(!data.is_empty() && data.len() <= 64 * 1024 * 1024);
    let is_hbc = data.starts_with(&MAGIC.to_le_bytes());
    assert_eq!(is_hbc, version != 0);
    if is_hbc {
        assert_eq!(data.get(8..12), Some(version.to_le_bytes().as_slice()));
    }
    let mut out = b"ECS1".to_vec();
    for field in [manifest, signature] {
        assert!(!field.is_empty() && field.len() <= 1024 * 1024);
        out.extend_from_slice(&(field.len() as u32).to_be_bytes());
        out.extend_from_slice(field);
    }
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(data);
    out
}
fn main() {
    let args: Vec<_> = env::args_os().collect();
    let src = Path::new(&args[1]);
    let dst = Path::new(&args[2]);
    fs::create_dir_all(dst).unwrap();
    let read = |name: &str| fs::read(src.join(name)).unwrap();
    let manifest = read("endcord-release.json");
    let sig = read("endcord-release.sig");
    for (v, name) in [
        (0, "endcord.min.js"),
        (98, "endcord.v98.hbc"),
        (99, "endcord.v99.hbc"),
    ] {
        fs::write(
            dst.join(format!("{name}.pack")),
            record(v, &manifest, &sig, &read(name)),
        )
        .unwrap();
    }
}
#[test]
fn layout() {
    assert_eq!(
        record(0, b"m", b"s", b"js"),
        b"ECS1\0\0\0\x01m\0\0\0\x01s\0\0\0\x02js"
    );
}
#[test]
#[should_panic]
fn rejects_mislabeled_bytecode() {
    record(
        99,
        b"m",
        b"s",
        &[MAGIC.to_le_bytes().as_slice(), &98u32.to_le_bytes()].concat(),
    );
}
#[test]
#[should_panic]
fn rejects_empty() {
    record(0, b"m", b"s", b"");
}

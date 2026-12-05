#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::fs;
use std::path::{Path, PathBuf};

fn decode(data_b64: &str) -> Result<Vec<u8>, String> {
    STANDARD
        .decode(data_b64.as_bytes())
        .map_err(|e| format!("图片数据解码失败：{e}"))
}

fn ensure_ext(name: &str, ext: &str) -> String {
    let lower = name.to_lowercase();
    if lower.ends_with(&format!(".{ext}")) {
        name.to_string()
    } else {
        format!("{name}.{ext}")
    }
}

#[tauri::command]
fn save_image(data_b64: String, suggested: String, format: String) -> Result<Option<String>, String> {
    let bytes = decode(&data_b64)?;
    let ext = if format == "jpg" || format == "jpeg" { "jpg" } else { "png" };
    let name = ensure_ext(&suggested, ext);

    let dialog = rfd::FileDialog::new().set_file_name(&name);
    let dialog = if ext == "jpg" {
        dialog.add_filter("JPEG 图片", &["jpg", "jpeg"])
    } else {
        dialog.add_filter("PNG 图片", &["png"])
    };

    let Some(path) = dialog.save_file() else {
        return Ok(None);
    };
    fs::write(&path, bytes).map_err(|e| format!("写入失败：{e}"))?;
    Ok(Some(path.to_string_lossy().to_string()))
}

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("选择导出文件夹")
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn save_to_folder(folder: String, name: String, data_b64: String) -> Result<String, String> {
    let dir = PathBuf::from(&folder);
    if !dir.is_dir() {
        return Err("目标文件夹不存在".into());
    }
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建文件夹：{e}"))?;

    let mut target = dir.join(&name);
    let mut n = 2;
    while target.exists() {
        let p = Path::new(&name);
        let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("诗笺");
        let ext = p.extension().and_then(|s| s.to_str()).unwrap_or("png");
        target = dir.join(format!("{stem}-{n}.{ext}"));
        n += 1;
    }

    let bytes = decode(&data_b64)?;
    fs::write(&target, bytes).map_err(|e| format!("写入失败：{e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.exists() {
        return Err("文件不存在".into());
    }
    std::process::Command::new("explorer")
        .arg(format!("/select,{}", p.to_string_lossy()))
        .spawn()
        .map_err(|e| format!("无法打开资源管理器：{e}"))?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            save_image,
            pick_folder,
            save_to_folder,
            reveal_in_explorer
        ])
        .run(tauri::generate_context!())
        .expect("墨笺启动失败");
}

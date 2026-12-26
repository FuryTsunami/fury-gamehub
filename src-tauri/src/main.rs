#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde_json::{json, Value};
use std::{fs, path::PathBuf};

async fn get(url: &str, query: &[(&str, &str)]) -> Result<Value, String> {
    // without_url() keeps the API key out of error messages
    let r = reqwest::Client::new().get(url).query(query).send().await
        .map_err(|e| e.without_url().to_string())?;
    if !r.status().is_success() { return Err(format!("Steam returned {}", r.status())); }
    r.json().await.map_err(|e| e.without_url().to_string())
}

#[tauri::command]
async fn steam_owned(key: String, id: String) -> Result<Value, String> {
    get("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/",
        &[("key", &key), ("steamid", &id), ("include_appinfo", "1"), ("include_played_free_games", "1")]).await
}

#[tauri::command]
async fn steam_search(term: String) -> Result<Value, String> {
    get("https://store.steampowered.com/api/storesearch/", &[("term", &term), ("cc", "IN"), ("l", "english")]).await
}

fn steam_installed() -> Vec<String> {
    let root = PathBuf::from(r"C:\Program Files (x86)\Steam");
    let mut libs = vec![root.clone()];
    if let Ok(text) = fs::read_to_string(root.join(r"steamapps\libraryfolders.vdf")) {
        for line in text.lines() {
            let p: Vec<&str> = line.split('"').collect();
            if p.len() > 3 && p[1] == "path" { libs.push(PathBuf::from(p[3].replace(r"\\", r"\"))); }
        }
    }
    libs.iter().filter_map(|l| fs::read_dir(l.join("steamapps")).ok()).flatten().flatten()
        .filter_map(|f| f.file_name().to_str()?.strip_prefix("appmanifest_")?.strip_suffix(".acf").map(String::from))
        .collect()
}

fn epic_installed() -> Vec<Value> {
    let base = std::env::var("PROGRAMDATA").unwrap_or_default();
    let Ok(dir) = fs::read_dir(PathBuf::from(base).join(r"Epic\EpicGamesLauncher\Data\Manifests")) else { return vec![] };
    dir.flatten().filter_map(|f| serde_json::from_str::<Value>(&fs::read_to_string(f.path()).ok()?).ok())
        .filter(|m| m["AppCategories"].as_array().is_some_and(|a| a.iter().any(|c| c == "games")))
        .map(|m| json!({"name": m["DisplayName"], "uri": format!("com.epicgames.launcher://apps/{}%3A{}%3A{}?action=launch&silent=true",
            m["CatalogNamespace"].as_str().unwrap_or(""), m["CatalogItemId"].as_str().unwrap_or(""), m["AppName"].as_str().unwrap_or(""))}))
        .collect()
}

#[tauri::command]
fn installed() -> Value { json!({"steam": steam_installed(), "epic": epic_installed()}) }

#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    let ok = ["steam://", "com.epicgames.launcher://", "https://store.steampowered.com/"];
    if !ok.iter().any(|p| url.starts_with(p)) { return Err("Blocked link".into()); }
    open::that(url).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![steam_owned, steam_search, installed, open_link])
        .run(tauri::generate_context!())
        .expect("failed to start Fury GameHub");
}

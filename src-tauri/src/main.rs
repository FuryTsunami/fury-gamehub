#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde_json::{json, Value};
use std::{fs, io::{BufRead, BufReader, Write}, net::TcpListener, path::PathBuf, time::{Duration, Instant}};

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
async fn store_page(term: String, start: u32) -> Result<Value, String> {
    let start = start.to_string();
    get("https://store.steampowered.com/search/results/", &[("term", &term), ("start", &start), ("count", "48"), ("category1", "998"), ("json", "1"), ("cc", "IN")]).await
}

#[tauri::command]
async fn prices(ids: String) -> Result<Value, String> {
    get("https://store.steampowered.com/api/appdetails", &[("appids", &ids), ("filters", "price_overview"), ("cc", "IN")]).await
}

fn wait_for_steam() -> Result<Vec<(String, String)>, String> {
    let server = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let back = format!("http://127.0.0.1:{}/", server.local_addr().map_err(|e| e.to_string())?.port());
    let url = reqwest::Url::parse_with_params("https://steamcommunity.com/openid/login", [
        ("openid.ns", "http://specs.openid.net/auth/2.0"), ("openid.mode", "checkid_setup"),
        ("openid.return_to", back.as_str()), ("openid.realm", back.as_str()),
        ("openid.identity", "http://specs.openid.net/auth/2.0/identifier_select"),
        ("openid.claimed_id", "http://specs.openid.net/auth/2.0/identifier_select")]).map_err(|e| e.to_string())?;
    open::that(url.as_str()).map_err(|e| e.to_string())?;
    server.set_nonblocking(true).map_err(|e| e.to_string())?;
    let end = Instant::now() + Duration::from_secs(180);
    while Instant::now() < end {
        let Ok((mut c, _)) = server.accept() else { std::thread::sleep(Duration::from_millis(200)); continue };
        let _ = c.set_nonblocking(false);
        let _ = c.set_read_timeout(Some(Duration::from_secs(5)));
        let mut line = String::new();
        if BufReader::new(&c).read_line(&mut line).is_err() { continue }
        let path = line.split_whitespace().nth(1).unwrap_or("/");
        let Ok(u) = reqwest::Url::parse(&format!("http://127.0.0.1{path}")) else { continue };
        let q: Vec<(String, String)> = u.query_pairs().into_owned().collect();
        if !q.iter().any(|(k, v)| k == "openid.return_to" && v == &back) { continue }
        let _ = c.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nDone. Return to Fury GameHub.");
        return Ok(q);
    }
    Err("Steam login timed out".into())
}

#[tauri::command]
async fn steam_login() -> Result<String, String> {
    let mut q = tauri::async_runtime::spawn_blocking(wait_for_steam).await.map_err(|e| e.to_string())??;
    for p in q.iter_mut() { if p.0 == "openid.mode" { p.1 = "check_authentication".into(); } }
    let reply = reqwest::Client::new().post("https://steamcommunity.com/openid/login").form(&q).send().await
        .map_err(|e| e.to_string())?.text().await.map_err(|e| e.to_string())?;
    if !reply.contains("is_valid:true") { return Err("Steam could not verify the login".into()); }
    q.iter().find(|p| p.0 == "openid.claimed_id")
        .and_then(|p| p.1.strip_prefix("https://steamcommunity.com/openid/id/")).map(String::from)
        .ok_or("No Steam ID returned".into())
}

// Unofficial: uses the Epic launcher's public client, as community launchers do. The token is never saved.
#[tauri::command]
async fn epic_library(code: String) -> Result<Vec<Value>, String> {
    let err = |e: reqwest::Error| e.without_url().to_string();
    let http = reqwest::Client::new();
    let auth: Value = http.post("https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token")
        .basic_auth("34a02cf8f4414e29b15921876da36f9a", Some("daafbccc737745039dffe53d94fc76cf"))
        .form(&[("grant_type", "authorization_code"), ("code", code.as_str()), ("token_type", "eg1")])
        .send().await.map_err(err)?.json().await.map_err(err)?;
    let token = auth["access_token"].as_str().ok_or("Epic rejected the code. Get a new one and try again.")?;
    let (mut games, mut cursor) = (Vec::new(), String::new());
    loop {
        let mut req = http.get("https://library-service.live.use1a.on.epicgames.com/library/api/public/items")
            .bearer_auth(token).query(&[("includeMetadata", "true")]);
        if !cursor.is_empty() { req = req.query(&[("cursor", &cursor)]); }
        let page: Value = req.send().await.map_err(err)?.error_for_status().map_err(err)?.json().await.map_err(err)?;
        for r in page["records"].as_array().into_iter().flatten() {
            let (Some(ns), Some(item), Some(app)) = (r["namespace"].as_str(), r["catalogItemId"].as_str(), r["appName"].as_str()) else { continue };
            if ns == "ue" { continue }
            let url = format!("https://catalog-public-service-prod06.ol.epicgames.com/catalog/api/shared/namespace/{ns}/bulk/items");
            let Ok(res) = http.get(url).bearer_auth(token).query(&[("id", item), ("country", "IN"), ("locale", "en-US")]).send().await else { continue };
            let Ok(info) = res.json::<Value>().await else { continue };
            let g = &info[item];
            if !g["categories"].as_array().is_some_and(|a| a.iter().any(|c| c["path"] == "games")) { continue }
            let img = g["keyImages"].as_array().and_then(|a| a.iter().find(|i| i["type"] == "DieselGameBox")).map(|i| i["url"].clone());
            games.push(json!({"name": g["title"], "img": img, "app": app, "id": format!("{ns}%3A{item}%3A{app}")}));
        }
        match page["responseMetadata"]["nextCursor"].as_str() { Some(c) => cursor = c.into(), None => break }
    }
    Ok(games)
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
        .map(|m| json!({"name": m["DisplayName"], "app": m["AppName"], "uri": format!("com.epicgames.launcher://apps/{}%3A{}%3A{}?action=launch&silent=true",
            m["CatalogNamespace"].as_str().unwrap_or(""), m["CatalogItemId"].as_str().unwrap_or(""), m["AppName"].as_str().unwrap_or(""))}))
        .collect()
}

#[tauri::command]
fn installed() -> Value { json!({"steam": steam_installed(), "epic": epic_installed()}) }

#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    let ok = ["steam://", "com.epicgames.launcher://", "https://store.steampowered.com/", "https://steamcommunity.com/dev/", "https://www.epicgames.com/id/"];
    if !ok.iter().any(|p| url.starts_with(p)) { return Err("Blocked link".into()); }
    open::that(url).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![steam_owned, store_page, prices, steam_login, epic_library, installed, open_link])
        .run(tauri::generate_context!())
        .expect("failed to start Fury GameHub");
}

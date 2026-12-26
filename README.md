# Fury GameHub

Your Steam and Epic games in one place, on Windows.

**Made by FuryTsunami**

## Features
- One library for your Steam games and installed Epic games
- Search your library
- Play Steam and installed Epic games; install owned Steam games
- Browse the Steam store with INR prices
- Desktop shortcut created by the installer

## Install
1. Download the setup `.exe` from this repository's **Releases** page.
2. Run it. The app is not code-signed, so Windows may show a warning. If you trust this download, choose **More info**, then **Run anyway**.

## Connect Steam
1. Get your own key at https://steamcommunity.com/dev/apikey
2. Find your 17-digit SteamID64 (Steam, then your account details).
3. In your Steam profile privacy settings, make **Game details** public.
4. Enter the key and ID in **Settings**, then select **Save and load library**.

Your key is stored unencrypted on your PC. Never share it or commit it to GitHub.

## Epic Games
Installed Epic games appear automatically. Seeing all owned Epic games is not supported yet.

## Build from source
Every push runs the **Build installer** workflow in the **Actions** tab. Download `FuryGameHub-Setup` from the finished run.

To run locally, install Node.js, Rust and the Microsoft C++ Build Tools:

```
npm install
npx tauri icon logo.svg
npm run dev
```

## Roadmap
- Optional Epic login (beta) with a clear warning
- Game detail pages
- Custom collections and themes

Fury GameHub is an independent project, not affiliated with Valve or Epic Games.

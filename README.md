<div align="center">

<img src="logo.svg" width="140" alt="Fury GameHub logo">

# Fury GameHub

**Your games. Your world. One launcher.**

A Steam and Epic Games launcher for Windows, made by **FuryTsunami**

</div>

---

## ✨ Features

| Feature | What you get |
|---|---|
| 📚 One library | Steam and Epic games together |
| 🛒 Steam store | Search and browse Steam games |
| 🔑 Sign in your way | Steam, Epic (beta) or guest |
| ⭐ Organise | Favourites, filters and sorting |
| 🎲 Surprise me | Picks a game for you |
| 🎨 Personalise | Image or video background, accent colour and card size |

## 📥 Installation

1. Open this repository's **Releases** page.
2. Download the setup `.exe`.
3. Run it and follow the steps.
4. Open **Fury GameHub** from your desktop shortcut.

> The app is not code-signed, so Windows may show a warning. If you trust this download, choose **More info**, then **Run anyway**.

## 🚀 Getting started

Choose **Log in with Steam**, **Connect Epic Games** or **Continue as guest**.

### Steam

1. Open **Settings** and select **Log in with Steam**.
2. Finish signing in in your browser.
3. Select **Get my API key**, create a key and paste it into the app.
4. Select **Save and load library**.

Your Steam **Game details** privacy setting must be **Public**.

### Epic Games (beta)

> ⚠️ This login is unofficial. It may stop working, may break Epic's terms and could put your account at risk.

1. In **Settings**, select **Open Epic login** and sign in.
2. Copy the `authorizationCode` value.
3. Paste it into the app and select **Load my Epic games**.

## 🎮 How to use

- **Library:** search, filter, sort and mark favourites. Play or install your games.
- **Steam store:** search, or select **Load more games**. Purchases happen on Steam.
- **Appearance:** add a background, then adjust panel darkness, card size and accent colour.
- **Log out:** clears your saved key, ID, Epic list and favourites.

## 🔒 Your data

Your Steam API key is stored unencrypted on your PC. Keep your key and Epic code private, and never share them.

## 🛠️ Build from source

Install Node.js, Rust and the Microsoft C++ Build Tools, then run:

```bash
npm install
npx tauri icon logo.svg
npm run dev
```

To create the installer, run `npm run build`.

---

<div align="center">

**Made by FuryTsunami**

Fury GameHub is not affiliated with Valve or Epic Games.

</div>

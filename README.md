<div align="center">

<img src="docs/banner.jpg" alt="NoName HUD — free customizable FiveM HUD" width="100%">

# NoName HUD — free customizable FiveM HUD

**A modern player HUD that every player can customize in game with the HUD Studio (`/hud`).**<br>
9 styles · live studio · share codes · ESX, QBCore & Standalone

![FiveM](https://img.shields.io/badge/FiveM-ready-65a1ff?style=flat-square)
![ESX](https://img.shields.io/badge/ESX-compatible-65a1ff?style=flat-square)
![QBCore](https://img.shields.io/badge/QBCore-compatible-65a1ff?style=flat-square)
![Standalone](https://img.shields.io/badge/Standalone-yes-65a1ff?style=flat-square)
![Price](https://img.shields.io/badge/price-free-2ea043?style=flat-square)

[🛒 More scripts](https://nonamescripts.com) · [💬 Discord](https://discord.gg/STDkcZeuqT)

</div>

---

## ✨ Features

- 🎨 **9 HUD styles** — compact **Line** (default, sits on the minimap), **Chips**, **Micro**, **Orbit** (glowing rings), **Prism** (liquid hexagons), **Pulse** (live heartbeat), **Blade** (tactical gauges), **Capsule** (minimal pills), **Frame** (built around the minimap)
- 🛠️ **HUD Studio (`/hud`)** — each player picks their style, colors, size, spacing, opacity and glow, live
- 📊 **8 stats** — health, armour, hunger, thirst, stamina, stress, oxygen (underwater only), voice (pma-voice range + radio)
- 🖱️ **Drag & drop** anywhere on screen, snaps to the center
- 🔗 **Share codes** (`NNHUD1-...`) and ready-made presets
- 👀 **Smart hide** — stats only show up when they matter
- 💥 **Effects** — damage glitch, red critical vignette, live animations
- 🗺️ **Minimap** — vehicle only (default), always or never; hides the GTA health/armour bars
- 💾 **Saved per player** on their own PC (KVP) — no SQL needed
- 🌐 **English & French** included
- ⚡ **ESX** (esx_status), **QBCore** (metadata + `hud:client:UpdateNeeds` / `hud:client:UpdateStress`) or **Standalone** — auto-detected

## 📦 Installation

1. Download **`noname_hud.zip`** from the [latest release](https://github.com/NoNameScriptsFiveM/noname-hud/releases/latest) — the folder already has the right name. (Using **Code → Download ZIP** instead? Rename the folder to `noname_hud`.)
2. Put it in your `resources` folder.
3. Remove or stop any other HUD that shows the same stats.
4. Add this line to your `server.cfg`, **after** your framework:
   ```cfg
   ensure noname_hud
   ```
5. Edit `config.lua` if you want: language, commands, the default HUD for new players, presets.

## ⌨️ Commands

| Command | Action |
|---|---|
| `/hud` | Open the HUD Studio |
| `/togglehud` | Show / hide the HUD |

## 🔌 For other scripts

```lua
exports.noname_hud:SetVisible(false)            -- hide the HUD (cutscenes, menus...)
exports.noname_hud:IsVisible()
exports.noname_hud:OpenStudio()
exports.noname_hud:SetStatus('stress', 40)      -- or TriggerEvent('noname_hud:setStatus', 'stress', 40)
LocalPlayer.state:set('nnHideHud', true, false) -- also hides the HUD
```

🚗 Pair it with our free vehicle HUD: [**NoName Car HUD**](https://github.com/NoNameScriptsFiveM/noname-vehiclehud) — speedometer, seatbelt, speed limiter and compass.

---

<div align="center">

### Like it? Check out our premium scripts

[**WeaponCraft**](https://nonamescripts.com/scripts/weaponcraft) · [**Gear**](https://nonamescripts.com/scripts/gear) · [**Posters**](https://nonamescripts.com/scripts/posters) · [**Phone**](https://nonamescripts.com/scripts/phone) · [**Multichar**](https://nonamescripts.com/scripts/multichar) · [**Clothing**](https://nonamescripts.com/scripts/clothing) · [**Pause Menu**](https://nonamescripts.com/scripts/pausemenu) · [**Rewind**](https://nonamescripts.com/scripts/rewind)

Free too: [**NoName Car HUD**](https://github.com/NoNameScriptsFiveM/noname-vehiclehud) · [**NoName Loading Screen**](https://github.com/NoNameScriptsFiveM/noname-loadscreen) · [**NoName Dev Menu**](https://github.com/NoNameScriptsFiveM/noname-dev) · [**NoName Doorlock**](https://github.com/NoNameScriptsFiveM/noname-doorlock) · [**NoName Driving School**](https://github.com/NoNameScriptsFiveM/noname-drivingschool) · [**NoName Inventory**](https://github.com/NoNameScriptsFiveM/noname-inventory-theme)

⭐ If this helped your server, leave a star — it really helps!

Made by [**NoName Scripts**](https://nonamescripts.com)

</div>

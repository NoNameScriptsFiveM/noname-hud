Config = {}

-- 'en' or 'fr' (UI texts are in html/locales.js)
Config.Locale = 'en'

-- 'auto' detects es_extended / qb-core, or force 'esx', 'qb', 'none'
Config.Framework = 'auto'

-- Command that opens the HUD Studio (each player customizes their own HUD)
Config.Command = 'hud'
-- Command that simply shows / hides the HUD
Config.ToggleCommand = 'togglehud'
-- false = players can't open the studio, /hud only toggles the HUD
Config.AllowCustomize = true

Config.UpdateMs = 200          -- status refresh rate
Config.Critical = 20           -- health / hunger / thirst / oxygen at or below = critical
Config.StressCritical = 80     -- stress at or above = critical
Config.HideWhenLoggedOut = true
Config.HideInPause = true
Config.HideEsxStatus = true    -- hide the default esx_status bars
Config.MaxOxygenSeconds = 10.0 -- underwater time that equals 100 %

-- Default HUD for every player who never opened the studio.
-- Everything here can then be changed by each player with /hud.
Config.Default = {
    style = 'line',         -- line | chips | micro | orbit | prism | pulse | blade | capsule | frame
    layout = 'row',         -- row | column | grid
    accent = '#65a1ff',
    multicolor = true,      -- each stat has its own color (false = everything uses the accent)
    colors = {
        health = '#ff4d6d', armour = '#65a1ff', hunger = '#ffb347', thirst = '#4dd6ff',
        stamina = '#ffe066', stress = '#c77dff', oxygen = '#7af0ff', voice = '#2ef2a4',
    },
    scale = 100,            -- %
    gap = 100,              -- %
    opacity = 100,          -- %
    glow = 60,              -- 0-100
    plate = true,           -- glass plate behind the stats
    values = true,          -- show numbers
    stats = {
        health = true, armour = true, hunger = true, thirst = true,
        stamina = true, stress = true, oxygen = true, voice = true,
    },
    smart = false,          -- smart hide: stats only show up when they matter
    smartAt = 95,
    minimap = 'vehicle',    -- always | vehicle | never (vehicle = minimap only in a vehicle)
    hideNative = true,      -- hide GTA health/armour bars under the minimap
    fx = { glitch = true, vignette = true, anim = true },
}

-- Ready-made looks shown in the studio "Share" tab (players can also paste codes)
Config.Presets = {
    { name = 'NoName',     patch = { style = 'line',    accent = '#65a1ff', multicolor = true,  glow = 60 } },
    { name = 'Minimal',    patch = { style = 'chips',   accent = '#e8edf7', multicolor = false, glow = 0, smart = true } },
    { name = 'Rings',      patch = { style = 'micro',   accent = '#65a1ff', multicolor = true,  glow = 50 } },
    { name = 'Orbit',      patch = { style = 'orbit',   accent = '#65a1ff', multicolor = true,  glow = 60 } },
    { name = 'Liquid',     patch = { style = 'prism',   accent = '#65a1ff', multicolor = true,  glow = 70 } },
    { name = 'Stealth',    patch = { style = 'capsule', accent = '#e8edf7', multicolor = false, glow = 0, plate = false, smart = true } },
    { name = 'Neon Night', patch = { style = 'blade',   accent = '#ff3df2', multicolor = false, glow = 100, layout = 'column' } },
    { name = 'Tactical',   patch = { style = 'frame',   accent = '#2ef2a4', multicolor = false, glow = 40 } },
    { name = 'Classic',    patch = { style = 'pulse',   accent = '#65a1ff', multicolor = true,  glow = 30, layout = 'column' } },
}

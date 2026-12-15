-- =====================================================================
-- noname_hud 2.0 - client
-- Le profil de chaque joueur est gardé localement (KVP), aucune SQL.
-- =====================================================================
local KVP_KEY = 'noname_hud:profile'

-- Sous-ensemble du profil dont le Lua a besoin (le reste vit en NUI)
local P = {
    minimap = Config.Default.minimap,
    hideNative = Config.Default.hideNative,
    visible = true,
}

local studio = false
local nuiReady = false
local scriptHidden = false   -- export SetVisible(false)
local hudShown = false
local lastPayload, lastLayout
local readyAt = GetGameTimer() + 2500
local lastPed = 0
local esxHidden = false
local radarWanted = nil

-- GTA laisse parfois la minimap vide (juste le fond gris) quand elle réapparaît
-- ou si un ancien HUD a déplacé ses couches : on remet les positions par défaut
-- et on force un redessin (aller-retour grande carte).
local refreshing = false
local function refreshRadar()
    if refreshing then return end
    refreshing = true
    CreateThread(function()
        SetMinimapComponentPosition('minimap', 'L', 'B', -0.0045, 0.002, 0.150, 0.188888)
        SetMinimapComponentPosition('minimap_mask', 'L', 'B', 0.020, 0.032, 0.111, 0.159)
        SetMinimapComponentPosition('minimap_blur', 'L', 'B', -0.030, 0.002, 0.266, 0.237)
        SetRadarBigmapEnabled(true, false)
        Wait(0)
        SetRadarBigmapEnabled(false, false)
        refreshing = false
    end)
end
RegisterCommand('hudmapfix', function() refreshRadar() end, false)

-- Diagnostic minimap : /hudmap puis regarder la console F8
RegisterCommand('hudmap', function()
    local ped = PlayerPedId()
    print(('[noname_hud] minimap=%s | inVehicle=%s | loaded=%s | screenFadedIn=%s | radarWanted=%s | IsRadarHidden=%s | radarSetting=%s | nnHideHud=%s'):format(
        tostring(P.minimap), tostring(IsPedInAnyVehicle(ped, false)), tostring(Bridge.IsLoaded()),
        tostring(IsScreenFadedIn()), tostring(radarWanted), tostring(IsRadarHidden()),
        tostring(IsRadarPreferenceSwitchedOn()), tostring(LocalPlayer.state.nnHideHud)))
end, false)
RegisterNetEvent('esx:playerLoaded', function() esxHidden = false end)

local function applyProfile(prof)
    if type(prof) ~= 'table' then return end
    for k in pairs(P) do
        if prof[k] ~= nil then P[k] = prof[k] end
    end
end

local function loadProfile()
    local raw = GetResourceKvpString(KVP_KEY)
    if raw and raw ~= '' then
        local ok, data = pcall(json.decode, raw)
        -- v2 = profils compacts (les profils plus vieux sont ignorés, comme côté NUI)
        if ok and type(data) == 'table' and data.v == 2 then applyProfile(data) end
    end
    return raw
end
loadProfile()

local function clamp(n) return math.max(0, math.min(100, math.floor(n + 0.5))) end

-------------------------------------------------------------------------------
-- Position de la minimap (fractions d'écran) pour ancrer le HUD à côté
-------------------------------------------------------------------------------
local function minimapRect()
    local safe = GetSafeZoneSize()
    local aspect = GetAspectRatio(false)
    local rx, ry = GetActiveScreenResolution()
    local xs, ys = 1.0 / rx, 1.0 / ry
    local width = xs * (rx / (4 * aspect))
    local height = ys * (ry / 5.674)
    local pad = math.abs(safe - 1.0) * 10
    local left = xs * (rx * (1.0 / 20.0 * pad))
    local bottom = 1.0 - ys * (ry * (1.0 / 20.0 * pad))
    -- écrans plus larges que 16:9 : GTA garde la carte dans une zone 16:9
    if aspect > 1.78 then
        left = left + (1.0 - (16 / 9) / aspect) / 2
    end
    return { left = left, top = bottom - height, width = width, height = height, bottom = bottom }
end

local function sendLayout(force)
    local rx, ry = GetActiveScreenResolution()
    local key = ('%d:%d:%.4f:%.4f'):format(rx, ry, GetSafeZoneSize(), GetAspectRatio(false))
    if key == lastLayout and not force then return end
    lastLayout = key
    SendNUIMessage({ action = 'layout', map = minimapRect() })
end

-------------------------------------------------------------------------------
-- NUI
-------------------------------------------------------------------------------
local function boot()
    SendNUIMessage({
        action = 'boot',
        locale = Config.Locale,
        defaults = Config.Default,
        presets = Config.Presets,
        profile = GetResourceKvpString(KVP_KEY),
        critical = Config.Critical,
        stressCritical = Config.StressCritical,
        allowCustomize = Config.AllowCustomize,
    })
    lastPayload = nil
    sendLayout(true)
end

RegisterNUICallback('ready', function(_, cb)
    nuiReady = true
    boot()
    cb({ ok = true })
end)

-- Aperçu en direct depuis le studio (non sauvegardé)
RegisterNUICallback('preview', function(data, cb)
    applyProfile(data)
    cb({ ok = true })
end)

RegisterNUICallback('close', function(data, cb)
    studio = false
    SetNuiFocus(false, false)
    if type(data) == 'table' and type(data.profile) == 'table' then
        SetResourceKvp(KVP_KEY, json.encode(data.profile))
        applyProfile(data.profile)
    else
        -- annulé : on revient au profil sauvegardé
        applyProfile(Config.Default)
        loadProfile()
    end
    lastPayload = nil
    cb({ ok = true })
end)

local function openStudio()
    if not Config.AllowCustomize then
        P.visible = not P.visible
        lastPayload = nil
        return
    end
    if studio then return end
    studio = true
    sendLayout(true)
    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'studio' })
end

RegisterCommand(Config.Command, openStudio, false)
RegisterCommand(Config.ToggleCommand, function()
    P.visible = not P.visible
    lastPayload = nil
    SendNUIMessage({ action = 'setVisible', visible = P.visible })
end, false)

exports('OpenStudio', openStudio)
exports('SetVisible', function(state) scriptHidden = not state; lastPayload = nil end)
exports('IsVisible', function() return hudShown end)

-------------------------------------------------------------------------------
-- Voix (pma-voice si présent, sinon simple détection du micro)
-------------------------------------------------------------------------------
local function voiceInfo()
    local prox = LocalPlayer.state.proximity
    local mode, dist = 2, nil
    if type(prox) == 'table' then
        mode = tonumber(prox.index) or 2
        dist = tonumber(prox.distance)
    end
    local radio = tonumber(LocalPlayer.state.radioChannel) or 0
    return mode, dist, radio
end

-------------------------------------------------------------------------------
-- Boucle principale : statuts
-------------------------------------------------------------------------------
local function isActive()
    local spawned = NetworkIsSessionStarted() and DoesEntityExist(PlayerPedId()) and IsScreenFadedIn() and not IsPlayerSwitchInProgress()
    return spawned and GetGameTimer() >= readyAt and (Bridge.IsLoaded() or not Config.HideWhenLoggedOut)
end

CreateThread(function()
    while true do
        local ped = PlayerPedId()
        if ped ~= lastPed then lastPed = ped; readyAt = GetGameTimer() + 2000 end

        local active = isActive()
        local visible = studio or (active and P.visible and not scriptHidden
            and not (Config.HideInPause and IsPauseMenuActive())
            and not IsCinematicCamRendering()
            and not LocalPlayer.state.nnHideHud)
        hudShown = visible

        if nuiReady then
            if active or studio then sendLayout(false) end

            local pid = PlayerId()
            local dead = IsEntityDead(ped)
            local maxHealth = GetEntityMaxHealth(ped)
            local health = dead and 0 or clamp((GetEntityHealth(ped) - 100) / math.max(1, maxHealth - 100) * 100)
            local armour = clamp(GetPedArmour(ped))
            local stamina = clamp(100 - GetPlayerSprintStaminaRemaining(pid))
            local underwater = IsPedSwimmingUnderWater(ped)
            local oxygen = underwater and clamp(GetPlayerUnderwaterTimeRemaining(pid) / Config.MaxOxygenSeconds * 100) or 100
            local talking = NetworkIsPlayerTalking(pid)
            local vMode, vDist, radio = voiceInfo()
            local veh = GetVehiclePedIsIn(ped, false) ~= 0
            local n = Bridge.Needs

            local payload = {
                action = 'update', visible = visible, dead = dead, vehicle = veh,
                health = health, armour = armour, stamina = stamina,
                hunger = n.hunger or -1, thirst = n.thirst or -1, stress = n.stress or -1,
                oxygen = oxygen, underwater = underwater,
                talking = talking, voiceMode = vMode, voiceDist = vDist, radio = radio,
            }
            local key = table.concat({ tostring(visible), tostring(dead), tostring(veh), health, armour, stamina,
                payload.hunger, payload.thirst, payload.stress, oxygen, tostring(underwater),
                tostring(talking), vMode, tostring(vDist), radio }, ':')
            if key ~= lastPayload then
                lastPayload = key
                SendNUIMessage(payload)
            end
        end

        -- Minimap
        if active or studio then
            local inVeh = IsPedInAnyVehicle(ped, false) or GetVehiclePedIsIn(ped, false) ~= 0
            local show = P.minimap == 'always' or (P.minimap == 'vehicle' and inVeh)
            show = show and not (Config.HideInPause and IsPauseMenuActive())
            DisplayRadar(show)
            if show and radarWanted ~= true then refreshRadar() end
            radarWanted = show
            if Config.HideEsxStatus and Bridge.Framework == 'esx' and not esxHidden then
                TriggerEvent('esx_status:setDisplay', 0.0)
                esxHidden = true
            end
        end

        Wait(Config.UpdateMs)
    end
end)

-- NUI parfois rechargée : on renvoie tout régulièrement si on n'a pas eu "ready"
CreateThread(function()
    Wait(3000)
    while not nuiReady do
        boot()
        Wait(3000)
    end
end)

-------------------------------------------------------------------------------
-- Barres natives vie/armure sous la minimap
-------------------------------------------------------------------------------
CreateThread(function()
    local sf = RequestScaleformMovie('minimap')
    while not HasScaleformMovieLoaded(sf) do Wait(100) end
    local hidden = false
    while true do
        if P.hideNative and hudShown then
            BeginScaleformMovieMethod(sf, 'SETUP_HEALTH_ARMOUR')
            ScaleformMovieMethodAddParamInt(3)
            EndScaleformMovieMethod()
            hidden = true
            Wait(0)
        else
            if hidden then
                BeginScaleformMovieMethod(sf, 'SETUP_HEALTH_ARMOUR')
                ScaleformMovieMethodAddParamInt(0)
                EndScaleformMovieMethod()
                hidden = false
            end
            Wait(300)
        end
    end
end)

AddEventHandler('onClientResourceStop', function(name)
    if name ~= GetCurrentResourceName() then return end
    if studio then SetNuiFocus(false, false) end
    DisplayRadar(true)
    if Config.HideEsxStatus and Bridge.Framework == 'esx' then
        TriggerEvent('esx_status:setDisplay', 1.0)
    end
end)

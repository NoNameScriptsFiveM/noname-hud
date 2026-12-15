-- =====================================================================
-- noname_hud - framework bridge (ESX / QBCore / standalone)
-- Fournit : Bridge.IsLoaded(), Bridge.Needs = { hunger, thirst, stress }
-- =====================================================================
Bridge = { Needs = {} }

local function detect()
    local f = Config.Framework
    if f == 'esx' or f == 'qb' or f == 'none' then return f end
    if GetResourceState('es_extended') ~= 'missing' then return 'esx' end
    if GetResourceState('qb-core') ~= 'missing' then return 'qb' end
    return 'none'
end

Bridge.Framework = detect()
local loaded = Bridge.Framework == 'none'

local function clamp(n)
    n = tonumber(n)
    if not n or n ~= n then return nil end
    return math.max(0, math.min(100, math.floor(n + 0.5)))
end

function Bridge.SetNeed(name, value)
    if name == 'hunger' or name == 'thirst' or name == 'stress' then
        Bridge.Needs[name] = clamp(value)
    end
end

-- Pour les autres scripts : TriggerEvent('noname_hud:setStatus', 'stress', 42)
AddEventHandler('noname_hud:setStatus', Bridge.SetNeed)
exports('SetStatus', Bridge.SetNeed)

-------------------------------------------------------------------------------
-- ESX
-------------------------------------------------------------------------------
if Bridge.Framework == 'esx' then
    local ESX
    pcall(function() ESX = exports['es_extended']:getSharedObject() end)
    local StatusMax = 1000000

    local function readStatus(name, status)
        if type(status) ~= 'table' then return end
        local n = tonumber(status.percent)
        if not n and type(status.getPercent) == 'function' then
            local ok, value = pcall(status.getPercent)
            if ok then n = tonumber(value) end
        end
        if not n and tonumber(status.val) then n = tonumber(status.val) / StatusMax * 100 end
        if n then Bridge.SetNeed(name or status.name, n) end
    end

    AddEventHandler('esx_status:onTick', function(data)
        if type(data) ~= 'table' then return end
        for _, s in pairs(data) do
            if type(s) == 'table' then readStatus(s.name, s) end
        end
    end)

    CreateThread(function()
        while true do
            if loaded and GetResourceState('esx_status') == 'started' then
                for _, name in ipairs({ 'hunger', 'thirst', 'stress' }) do
                    TriggerEvent('esx_status:getStatus', name, function(s) readStatus(name, s) end)
                end
            end
            Wait(1500)
        end
    end)

    local function isLoaded()
        if not ESX then return false end
        if type(ESX.IsPlayerLoaded) == 'function' then
            local ok, v = pcall(ESX.IsPlayerLoaded)
            if ok and v then return true end
        end
        return ESX.PlayerLoaded == true
    end

    RegisterNetEvent('esx:playerLoaded', function() loaded = true end)
    RegisterNetEvent('esx:onPlayerLogout', function()
        loaded = false
        Bridge.Needs = {}
    end)

    CreateThread(function()
        while true do
            if not loaded and isLoaded() then loaded = true end
            Wait(1000)
        end
    end)

-------------------------------------------------------------------------------
-- QBCore
-------------------------------------------------------------------------------
elseif Bridge.Framework == 'qb' then
    local QB
    pcall(function() QB = exports['qb-core']:GetCoreObject() end)

    local function fromMeta(meta)
        if type(meta) ~= 'table' then return end
        if meta.hunger ~= nil then Bridge.SetNeed('hunger', meta.hunger) end
        if meta.thirst ~= nil then Bridge.SetNeed('thirst', meta.thirst) end
        if meta.stress ~= nil then Bridge.SetNeed('stress', meta.stress) end
    end

    local function pull()
        if not QB then return end
        local ok, pd = pcall(QB.Functions.GetPlayerData)
        if ok and type(pd) == 'table' then fromMeta(pd.metadata) end
    end

    RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function() loaded = true; pull() end)
    RegisterNetEvent('QBCore:Client:OnPlayerUnload', function()
        loaded = false
        Bridge.Needs = {}
    end)
    RegisterNetEvent('QBCore:Player:SetPlayerData', function(pd)
        if type(pd) == 'table' then fromMeta(pd.metadata) end
    end)
    RegisterNetEvent('hud:client:UpdateNeeds', function(hunger, thirst)
        Bridge.SetNeed('hunger', hunger)
        Bridge.SetNeed('thirst', thirst)
    end)
    RegisterNetEvent('hud:client:UpdateStress', function(stress)
        Bridge.SetNeed('stress', stress)
    end)

    CreateThread(function()
        while true do
            if not loaded and LocalPlayer.state.isLoggedIn then loaded = true; pull() end
            Wait(1000)
        end
    end)
end

function Bridge.IsLoaded()
    return loaded
end

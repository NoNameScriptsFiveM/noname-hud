fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'noname_hud'
author 'NoName Scripts'
description 'NoName HUD - fully customizable player HUD with the in-game HUD Studio (/hud) - ESX / QBCore / standalone'
version '2.0.0'

shared_scripts {
    'config.lua',
}

client_scripts {
    'client/bridge.lua',
    'client/main.lua',
}

ui_page 'html/index.html'

files {
    'html/index.html',
    'html/style.css',
    'html/locales.js',
    'html/app.js',
}

-- Standard version (Cfx Asset Escrow): these files stay readable and editable
escrow_ignore {
    'config.lua',
}

// CooldudeClient.js — vrfrida plugin for Stay Quiet
// game: com.nozzles.stayquiet
// Place in /sdcard/vrfrida/plugins/ on Quest
// Requires vrfrida (root or no-root patched APK)

// FILL: confirm actual package name via `adb shell pm list packages | grep -i quiet`
// and replace the game: line above if different.

const PLUGIN_NAME = "Cooldude Client";
const GAME_PKG = "com.nozzles.stayquiet";

// ---- state ----
let menuOpen = false;
let activeTab = 0; // 0 = Main, 1 = Movement

const toggles = {
    godMode: false,
    speedBoost: false,
    longArms: false,
    platforms: false,
};

// ---- UI handles (populated on inject) ----
let menuRoot = null;
let cursor = null;
let tabs = {};
let rows = {};

// ---- vrfrida UniversalMenu integration ----
// vrfrida exposes a global `UniversalMenu` object after injection.
// If unavailable, the plugin falls back to a minimal world-space canvas.

function initMenu() {
    if (typeof UniversalMenu !== "undefined" && UniversalMenu.createPanel) {
        // Use vrfrida's native menu system: inherits VR raycast layer,
        // hand-pointer cursor, and trigger-click dispatch automatically.
        menuRoot = UniversalMenu.createPanel({
            title: PLUGIN_NAME,
            size: "normal",        // vrfrida "normal" = ~0.6m world-space
            openKey: "X",          // left controller X
            openHand: "left",
            cursor: "hand-ray",    // follows hand pointing direction
            clickAction: "trigger",
            onOpen: () => { menuOpen = true; refreshVisibility(); },
            onClose: () => { menuOpen = false; refreshVisibility(); },
        });

        // Tab buttons
        tabs.main = UniversalMenu.addTab(menuRoot, "Main", {
            onSelect: () => { activeTab = 0; refreshVisibility(); }
        });
        tabs.movement = UniversalMenu.addTab(menuRoot, "Movement", {
            onSelect: () => { activeTab = 1; refreshVisibility(); }
        });

        // Main tab rows
        rows.godMode = UniversalMenu.addToggle(tabs.main, "God Mode", {
            initial: toggles.godMode,
            onChange: (v) => { toggles.godMode = v; applyGodMode(v); },
        });

        // Movement tab rows
        rows.speedBoost = UniversalMenu.addToggle(tabs.movement, "Speed Boost", {
            initial: toggles.speedBoost,
            onChange: (v) => { toggles.speedBoost = v; applySpeedBoost(v); },
        });
        rows.longArms = UniversalMenu.addToggle(tabs.movement, "Long Arms", {
            initial: toggles.longArms,
            onChange: (v) => { toggles.longArms = v; applyLongArms(v); },
        });
        rows.platforms = UniversalMenu.addToggle(tabs.movement, "Platforms", {
            initial: toggles.platforms,
            onChange: (v) => { toggles.platforms = v; applyPlatforms(v); },
        });

        refreshVisibility();
    } else {
        // Fallback: vrfrida version lacks UniversalMenu.createPanel.
        // FILL: update vrfrida to latest release (idiotthemodder/vrfrida-quest).
        console.error("[Cooldude] UniversalMenu API unavailable. Update vrfrida.");
    }
}

function refreshVisibility() {
    // Only the active tab's rows are visible when menu is open.
    if (!menuRoot) return;
    const show = menuOpen;
    if (tabs.main) tabs.main.setVisible(show && activeTab === 0);
    if (tabs.movement) tabs.movement.setVisible(show && activeTab === 1);
    // Row visibility follows their parent tab.
    if (rows.godMode) rows.godMode.setVisible(show && activeTab === 0);
    if (rows.speedBoost) rows.speedBoost.setVisible(show && activeTab === 1);
    if (rows.longArms) rows.longArms.setVisible(show && activeTab === 1);
    if (rows.platforms) rows.platforms.setVisible(show && activeTab === 1);
}

// ---- feature stubs ----
// Each function below is the hook point. Replace the body with the actual
// IL2CPP method patch once offsets are dumped from the game's libil2cpp.so.
// FILL: run Il2CppDumper on the Stay Quiet APK, locate:
//   - Player health / damage receiver class (for God Mode)
//   - Player locomotion / character controller (for Speed Boost, Long Arms)
//   - Hand / interaction controller (for Platform spawning)

function applyGodMode(on) {
    // FILL: hook the damage-taken method and return early when `on`.
    // Typical pattern: patch PlayerHealth.TakeDamage(float) to no-op.
    console.log("[Cooldude] God Mode:", on);
}

function applySpeedBoost(on) {
    // FILL: multiply the player's movement speed scalar.
    // Locate the locomotion component's moveSpeed field via Il2CppDumper.
    console.log("[Cooldude] Speed Boost:", on);
}

function applyLongArms(on) {
    // FILL: scale the hand/arm transform's localPosition or reach distance.
    // Often a multiplier on the hand tracking offset.
    console.log("[Cooldude] Long Arms:", on);
}

function applyPlatforms(on) {
    // FILL: spawn a cube primitive under the right hand each frame when on,
    // parented to a pooled object. Destroy pool on toggle-off.
    console.log("[Cooldude] Platforms:", on);
}

// ---- lifecycle ----
// vrfrida calls plugin.onInject() after the game process is attached.
if (typeof plugin !== "undefined") {
    plugin.onInject = function () {
        console.log("[Cooldude] injected into", GAME_PKG);
        initMenu();
    };
    plugin.onUnload = function () {
        if (menuRoot) UniversalMenu.destroyPanel(menuRoot);
        menuRoot = null;
        menuOpen = false;
    };
}
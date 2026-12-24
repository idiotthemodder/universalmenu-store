// gorilla_tag.js - Gorilla Tag plugin for the universal menu (v3.4).
// game: com.AnotherAxiom.GorillaTag, com.tacticalV28
// Ported from the J0ker Client source plus the il2cpp dump. v3.2 adds mods ported from the
// Seralyth Menu and hamburbur sources (self-only movement, rig poses, ESP styles, visuals). Drop it in Mods/imgui_plugins,
// turn the plugin on in the Plugins tab, tick what you want. The Status block at the bottom
// of the page shows whether setup worked and the first error of each feature.
//
// Inputs: [G] = right grip, [G + T] = aim with right grip and fire with right trigger.
// Mods that need their own button have a button picker next to them.
// Left out on purpose: lag, kick, destroy, tag all, vibrate/slow all, big lobbies, anti report /
// anti staff / auto mod bypass, report all, fling/freeze/grab all, spam mods, master-only chaos,
// currency / badge / level spoofing.

var input = ui.input;
var X = ui.read3;

var PROJ = {
    "Slingshot": { k: "sling", n: "SlingshotProjectile", c: [1, 1, 1, 1] },
    "Cloud": { k: "sling", n: "CloudSlingshot_Projectile", c: [1, 1, 1, 1] },
    "Horns": { k: "sling", n: "HornsSlingshotProjectile_PrefabV", c: [0, 1, 0, 1] },
    "Cupid Arrow": { k: "sling", n: "CupidArrow_Projectile", c: [1, 1, 1, 1] },
    "Ice": { k: "sling", n: "IceSlingshotProjectile_PrefabV Variant", c: [1, 1, 1, 1] },
    "Elf Bow": { k: "sling", n: "ElfBow_Projectile", c: [0, 1, 0, 1] },
    "Spider Bow": { k: "sling", n: "SpiderBowProjectile Variant", c: [1, 1, 1, 1] },
    "Devil Bow": { k: "sling", n: "DevilBowProjectile Variant", c: [1, 1, 1, 1] },
    "Yumi Bow": { k: "sling", n: "YumiBow_Projectile Variant", c: [1, 1, 1, 1] },
    "Dragon": { k: "sling", n: "DragonSlingshotProjectile_PrefabV Variant", c: [1, 1, 1, 1] },
    "Molten Rock": { k: "sling", n: "MoltenRockSlingshot_Projectile", c: [1, 1, 1, 1] },
    "Pillow": { k: "sling", n: "PillowProjectile_Projectile", c: [1, 1, 1, 1] },
    "Gnome": { k: "sling", n: "CrossbowGnome_Projectile", c: [1, 1, 1, 1] },
    "Spore": { k: "sling", n: "SporeSling_Projectile", c: [1, 1, 1, 1] },
    "Paper Plane": { k: "plane", n: "PaperAirplane_Projectile" },
    "Paper Plane Square": { k: "plane", n: "PaperAirplaneSquare_Projectile" },
    "Heart": { k: "plane", n: "ThrowableHeart_Projectile Variant" },
    "Rotten Pumpkin": { k: "plane", n: "RottenPumpkin_Projectile" },
    "Playing Card": { k: "plane", n: "PlayingCard_Projectile Variant" },
    "Cyber Ninja Star": { k: "plane", n: "CyberNinjaStar_Projectile Variant" },
    "Fireball": { k: "plane", n: "Fireball_Projectile" },
    "CreatorFest Fireball": { k: "plane", n: "CreatorFest2026Fireball_Projectile" },
    "Leaf Ninja Star": { k: "plane", n: "LeafNinjaStar_Projectile" },
    "Leaf Ninja Star 1": { k: "plane", n: "LeafNinjaStarColor1_Projectile Variant" },
    "Leaf Ninja Star 2": { k: "plane", n: "LeafNinjaStarColor2_Projectile Variant" },
    "Fire Cracker": { k: "crack", n: "FireCrackers_Projectile" },
    "Pomegranate": { k: "crack", n: "PomegranateEdible_Projectile" },
    "Cupcake": { k: "crack", n: "BirthdayCupcake5_Projectile" },
    "Pine Cone Grenade": { k: "crack", n: "GrenadePineCone_Projectile_NoPin" },
    "Smoke Bomb": { k: "crack", n: "SmokeBomb_Projectile" },
    "Thorn": { k: "sticky", n: "Thorn_StickyProjectile" },
    "Dino Spit": { k: "sticky", n: "DinoSpit_StickyProjectile" },
    "Marshmallow": { k: "sticky", n: "MarshmallowShooter_StickyProjectile" },
};
var COMP_COLORS = { "White": "#ffffff", "Purple": "#b36bff", "Green": "#4dff88", "Cyan": "#4dd9ff", "Pink": "#ff7ac8", "Red": "#ff5a5a", "Yellow": "#ffe45c" };
var COMP_COLOR_NAMES = Object.keys(COMP_COLORS);
var ESP_PAL = { "Cyan": [0.35, 0.8, 0.95], "Green": [0.4, 0.9, 0.5], "Pink": [1, 0.5, 0.75], "Purple": [0.7, 0.5, 1], "White": [0.95, 0.95, 0.95], "Orange": [1, 0.65, 0.3], "Yellow": [0.95, 0.9, 0.4], "Soft Red": [0.95, 0.4, 0.42], "Rainbow": null };
var ESP_PAL_NAMES = Object.keys(ESP_PAL);
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y"];
// drawn with the menu's keybind widget. add new names at the end: settings save the position
var BINDS = ["Right Trigger", "B", "A", "Right Grip", "Left Trigger", "X", "Y", "Left Grip", "Right Stick", "Left Stick", "Off"];
var TAG_SOUNDS = ["Badop", "Tag", "Whoosh", "Bonk", "Bloop", "Timer", "Start", "Ice Pop", "Ice Crack", "Ice Break", "Ice Tagged", "Ice Break Loop"];
var GR_ITEMS = { "Orb": -298662477, "ID Card": 931983585, "Flower": -20887423, "Crate": 373410214, "Barrel": -1724683316, "Super Core": -398809473, "Ranged Projectile": 168735332, "Ice Projectile": -1727388710, "Random Tool": 0 };
var SI_ITEMS = { "Vibrating Spring": 1618940484, "Strange Wood": -894667703, "Monke Idol": 1880272606, "Stilt": 1447779317, "YoYo": 1799386883, "Bouncy Sand": -1111610567, "Floppy Metal": -1409076879, "Weird Gear": 1573124711, "Stilt Extendo": 683567723, "Stilt Long": -1906115882, "Stilt Short": -827046453, "Stilt Motorized 2": 1428761418, "Stilt Motorized 3": 1996041101, "Stilt Turkey": 686793174, "Tentacle Arm": 621310034 };
var THROW = [
    { l: "Big Snowball", n: "LMAVR. RIGHT.", g: 1 }, { l: "Snowball", n: "LMACF. RIGHT." },
    { l: "Water Balloon", n: "LMAEY. RIGHT." }, { l: "Halloween Candy", n: "LMAMO. RIGHT." },
    { l: "Apple", n: "LMAMV." }, { l: "Mento", n: "LMAIF. RIGHT." }, { l: "Gift", n: "LMAHR. RIGHT." },
    { l: "Vote Rock", n: "LMAMT. RIGHT." }, { l: "Fish Food", n: "LMAIP. RIGHT." }, { l: "Lava Rock", n: "LMAGE. RIGHT." },
    { l: "Book", n: "LMAQA. RIGHT." }, { l: "Coin", n: "LMAQC." }, { l: "Egg", n: "LMAPS. RIGHT." },
    { l: "Ice Cream", n: "LMARA. LEFT." }, { l: "Hot Dog", n: "LMARC." }, { l: "Fireworks", n: "LMAQU. LEFT." },
    { l: "Chips", n: "LMAUC. RIGHT." }, { l: "Salsa", n: "LMAUD. RIGHT." }, { l: "Apple Pie", n: "LMAUJ. RIGHT." },
    { l: "Mashed Potato", n: "LMAUH. RIGHT.", g: 1 }, { l: "Berry Pie", n: "LMAUL. RIGHT." }, { l: "Layer Dip", n: "LMAUF. RIGHT." },
    { l: "Pumpkin Pie", n: "LMAUN." }, { l: "Stuffing", n: "LMAUP. RIGHT.", g: 1 }, { l: "Corn", n: "LMAUT. RIGHT." },
    { l: "Turkey Leg", n: "LMAUR. RIGHT." }, { l: "Football", n: "LMATL." }, { l: "Popcorn Ball", n: "LMATP." },
    { l: "Cracked Plate", n: "LMAUA." }, { l: "Bonfire Sticks", n: "LMATY." }, { l: "Walnut", n: "LMAVT." },
    { l: "Hot Cocoa", n: "LMAWE." }, { l: "Papers", n: "LMASG. RIGHT." }, { l: "Balloon Animal", n: "LMAXI. RIGHT." },
    { l: "Cake", n: "LMAXG. RIGHT." }, { l: "Pillow", n: "LMAWB. RIGHT." }, { l: "Wafer", n: "LMAYC." },
    { l: "Pinecone", n: "LMAZJ." }, { l: "Baseball", n: "LMBBD." },
];
var SOUNDS = { "Hand Tap": 1, "Pop": 84, "Eat": 86, "Duck": 75, "Crystal": 20, "JMAN Okay": 336, "JMAN AHH": 337 };

var DEFS = [
    { type: "label", label: "Movement", section: true },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "hold the chosen button to fly where you look" },
    { type: "select", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "bool", key: "handFly", label: "Hand Fly", default: false, desc: "fly where your right hand points instead of where you look" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 40, default: 10, decimals: 1 },
    { type: "bool", key: "ironMonke", label: "Iron Monke [G]", default: false, desc: "grip pushes you off the side of that hand" },
    { type: "bool", key: "longArms", label: "Long Arms", default: false, desc: "scales the player" },
    { type: "float", key: "longArmSize", label: "Long Arm Size", min: 0.5, max: 20, default: 1.5, decimals: 1 },
    { type: "bool", key: "platforms", label: "Platforms", default: false, desc: "hold grip (or trigger) to drop a platform under that hand" },
    { type: "bool", key: "platTrigger", label: "Platforms Use Trigger", default: false },
    { type: "bool", key: "handNoclip", label: "Hand Noclip", default: false, desc: "your hands stop colliding with the map" },
    { type: "select", key: "platColor", label: "Platform Color", options: ["Black", "White", "Red", "Green", "Blue", "Yellow", "Magenta"], default: "Black" },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "hold the chosen button to turn the map colliders off" },
    { type: "select", key: "clipBtn", label: "No Clip Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "flipMe", label: "Whole Game Upside Down", default: false, desc: "you, your view and gravity all turn over, so you walk on ceilings" },
    { type: "select", key: "gravity", label: "Gravity", options: ["Normal", "Zero", "Low", "High", "Invert"], default: "Normal" },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", key: "maxJumpSpeed", label: "Max Jump Speed", min: 6.5, max: 20, default: 9, decimals: 1 },
    { type: "float", key: "jumpMult", label: "Jump Multiplier", min: 1.1, max: 20, default: 1.6, decimals: 1 },
    { type: "bool", key: "noVelLimit", label: "No Velocity Limit", default: false },
    { type: "bool", key: "wallWalk", label: "Wall Walk [G]", default: false, desc: "grip sticks you to whatever your hand last touched" },
    { type: "bool", key: "funnyRun", label: "Auto Funny Run", default: false, desc: "hold the chosen button" },
    { type: "select", key: "funnyBtn", label: "Funny Run Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "spamTaps", label: "Spam Hand Taps", default: false, desc: "removes the hand tap cooldown" },
    { type: "bool", key: "sizeOn", label: "Size Changer", default: false, desc: "uses the game's own scale multiplier" },
    { type: "float", key: "size", label: "Size", min: 0.2, max: 3, default: 1, decimals: 2 },
    { type: "select", key: "timeWarp", label: "Time Warp", options: ["Normal", "Slow", "Quick"], default: "Normal", desc: "slows down or speeds up your own physics" },
    { type: "bool", key: "upDown", label: "Up And Down [T / G]", default: false, desc: "right trigger goes up, right grip goes down, both together freeze you" },
    { type: "bool", key: "noTagFreeze", label: "No Tag Freeze", default: false },
    { type: "bool", key: "slideControl", label: "Slide Control", default: false, desc: "full control on ice" },
    { type: "bool", key: "dash", label: "Dash", default: false, desc: "the chosen button flings you forward" },
    { type: "select", key: "dashBtn", label: "Dash Button", options: BTNS, default: "A" },
    { type: "bool", key: "checkpoint", label: "Checkpoint [G]", default: false, desc: "hold right grip to place it, the chosen button teleports you back" },
    { type: "select", key: "cpBtn", label: "Checkpoint Button", options: BTNS, default: "A" },
    { type: "bool", key: "rewind", label: "Rewind", default: false, desc: "hold the chosen button to run back through where you've been" },
    { type: "select", key: "rewindBtn", label: "Rewind Button", options: BTNS, default: "Y" },
    { type: "label", label: "Movement+  (ported from Seralyth / hamburbur)" },
    { type: "select", key: "flyStyle", label: "Fly Style", options: ["Teleport", "Slingshot", "Zero-G Slingshot"], default: "Teleport", desc: "teleport is the classic fly. slingshot adds velocity instead, so it feels elastic. zero-g also cancels gravity while you hold the button" },
    { type: "bool", key: "joyFly", label: "Joystick Fly [J]", default: false, desc: "left stick moves you relative to where you look, no button needed" },
    { type: "bool", key: "barkFly", label: "Bark Fly [J]", default: false, desc: "left stick moves, right stick goes up and down, gravity is off. the fly from the Bark menu" },
    { type: "bool", key: "drive", label: "Drive [J]", default: false, desc: "left stick drives you along the ground like an invisible car" },
    { type: "float", key: "driveSpeed", label: "Drive Speed", min: 1, max: 30, default: 8, decimals: 1 },
    { type: "bool", key: "drStrange", label: "Dr Strange Fly [G + G]", default: false, desc: "hold both grips, you fly along the line from your left hand to your right hand" },
    { type: "bool", key: "grapple", label: "Grappling Hooks [G]", default: false, desc: "grip shoots a hook out of that hand and pulls you towards it" },
    { type: "bool", key: "enderPearl", label: "Ender Pearl [G]", default: false, desc: "hold grip to hold a pearl in that hand, let go to throw it, you teleport to where it lands" },
    { type: "bool", key: "reverseVel", label: "Reverse Velocity", default: false, desc: "the chosen button flips your velocity (half a second cooldown)" },
    { type: "select", key: "reverseBtn", label: "Reverse Velocity Button", options: BTNS, default: "A" },
    { type: "float", key: "dashPower", label: "Dash Power", min: 2, max: 40, default: 10, decimals: 0 },
    { type: "bool", key: "longJump", label: "Long Jump", default: false, desc: "hold the chosen button in the air to keep sliding forward, looks like a legit long jump" },
    { type: "select", key: "longJumpBtn", label: "Long Jump Button", options: BTNS, default: "A" },
    { type: "bool", key: "flickJump", label: "Flick Jump", default: false, desc: "the chosen button snaps your right hand 1.5m down for a huge push" },
    { type: "select", key: "flickBtn", label: "Flick Jump Button", options: BTNS, default: "A" },
    { type: "bool", key: "bunnyHop", label: "Bunny Hop", default: false, desc: "you jump again every time you touch the ground" },
    { type: "bool", key: "strafe", label: "Strafe", default: false, desc: "keeps you moving forward at max jump speed while you are in the air" },
    { type: "bool", key: "featherFall", label: "Feather Falling", default: false, desc: "you drift down slowly instead of dropping" },
    { type: "bool", key: "bouncy", label: "Bouncy", default: false, desc: "your body bounces off the ground" },
    { type: "bool", key: "gripSpeed", label: "Speed Boost: Right Grip Only", default: false, desc: "the speed boost above only applies while right grip is held" },
    { type: "bool", key: "alwaysMax", label: "Always Max Velocity", default: false, desc: "every touch sends you off at the velocity limit" },
    { type: "bool", key: "pullMod", label: "Pull Mod [G]", default: false, desc: "a small pull forward every time a gripped hand leaves the ground, speed without touching the speed values" },
    { type: "float", key: "pullPower", label: "Pull Power", min: 0.01, max: 0.5, default: 0.1, decimals: 2 },
    { type: "bool", key: "groundHelper", label: "Ground Helper [G]", default: false, desc: "right grip kills upward velocity so you stay on the ground while running" },
    { type: "bool", key: "wallAssist", label: "Wall Assist [G]", default: false, desc: "left grip pulls you into the last wall you touched" },
    { type: "float", key: "wallAssistPow", label: "Wall Assist Strength", min: 1, max: 10, default: 3, decimals: 1 },
    { type: "bool", key: "frozone", label: "Frozone [G]", default: false, desc: "grip leaves a trail of slippery ice platforms under that hand" },
    { type: "bool", key: "airSwim", label: "Air Swim", default: false, desc: "puts a water volume around you so you swim through the air (copies the cave water, load the beach side first)" },
    { type: "bool", key: "noBodyCol", label: "No Body Collider", default: false },
    { type: "bool", key: "noHeadCol", label: "No Head Collider", default: false },
    { type: "select", key: "autoClimb", label: "Auto Climb [G]", options: ["Off", "Pinch Climb", "Elevator Climb"], default: "Off", desc: "hold right grip and your hands do the climbing animation for you" },
    { type: "bool", key: "autoWalk", label: "Auto Walk [J]", default: false, desc: "push the left stick and your hands walk for you. click the stick to go faster" },
    { type: "bool", key: "leftRight", label: "Left And Right [T / G]", default: false, desc: "right trigger slides you left, right grip slides you right, gravity is off while held" },
    { type: "bool", key: "fwdBack", label: "Forwards And Backwards [T / G]", default: false, desc: "right trigger pushes you forward, right grip pulls you back, gravity is off while held" },
    { type: "select", key: "armStyle", label: "Arm Style", options: ["Normal", "Vertical", "Horizontal", "Velocity"], default: "Normal", desc: "other long arm flavours. vertical and horizontal use the Long Arm Size slider, velocity stretches your arms the faster you swing them" },
    { type: "float", key: "velArmPow", label: "Velocity Arm Power", min: 0.02, max: 0.5, default: 0.15, decimals: 2 },
    { type: "bool", key: "noclipFly", label: "Noclip Fly", default: false, desc: "hold the chosen button to fly where you look through everything, you keep the speed when you let go" },
    { type: "select", key: "noclipFlyBtn", label: "Noclip Fly Button", options: BTNS, default: "X" },
    { type: "bool", key: "safetyBubble", label: "Safety Bubble", default: false, desc: "teleports you 2m away from anyone who gets within 2m of you" },
    { type: "bool", key: "solidPlayers", label: "Solid Players", default: false, desc: "invisible colliders on every other player so you can stand on them (only on your side)" },
    { type: "bool", key: "throwCtrl", label: "Throw Controllers [X / A]", default: false, desc: "X throws your left hand, A throws your right hand, let go to get it back" },
    { type: "float", key: "gameSpeed", label: "Game Speed", min: 0.25, max: 2, default: 1, decimals: 2, desc: "your own time scale, 1 is normal. only you see it" },
    { type: "select", key: "teleGun", label: "Teleport Gun [G + T]", options: ["Off", "Teleport", "Airstrike", "Fly Towards"], default: "Off", desc: "hold right grip to aim (line + dot), right trigger teleports you there. airstrike drops you from 30m up, fly towards flies you at the dot while you hold the trigger" },
    { type: "button", label: "Teleport To Random Player", onClick: function () { run(function () { tpRandom(0); }); } },
    { type: "button", label: "Airstrike Random Player", onClick: function () { run(function () { tpRandom(30); }); } },
    { type: "bool", key: "punch", label: "Punch Mod", default: false, desc: "other players can punch you across the map" },
    { type: "float", key: "punchPower", label: "Punch Power", min: 2, max: 15, default: 5, decimals: 1 },
    { type: "select", key: "hitSound", label: "Hit Sound [G]", options: ["Off", "Hand Tap", "Pop", "Eat", "Duck", "Crystal", "JMAN Okay", "JMAN AHH", "Random"], default: "Off", desc: "plays a hand tap sound while you hold right grip" },
    { type: "bool", key: "hitNet", label: "Hit Sound: Networked", default: false, desc: "send it over the network so other players hear it too (slower rate so it doesn't trip the rpc limiter)" },
    { type: "float", key: "hitVol", label: "Hit Sound Volume", min: 0.05, max: 1, default: 0.5, decimals: 2 },
    { type: "bool", key: "splash", label: "Water Splash Hands [G]", default: false, desc: "networked splash effect at the hand whose grip you hold" },
    { type: "bool", key: "splashWalk", label: "Water Splash Walk", default: false, desc: "a splash every time a hand touches the ground" },
    { type: "select", key: "splashWhere", label: "Water Splash From", options: ["Hands", "Body", "Head (Vomit)", "Aura", "Ring", "Halo"], default: "Hands", desc: "where the splash above comes out of. aura sprays randomly around you, ring circles your body, halo circles over your head" },
    { type: "bool", key: "impactHands", label: "Impact Effect Hands [G]", default: false, desc: "the snowball-hit impact effect at the hand whose grip you hold, in your color" },

    { type: "label", label: "Rig", section: true },
    { type: "bool", key: "ghost", label: "Ghost [B]", default: false, desc: "B toggles your rig on/off for other players" },
    { type: "bool", key: "invisible", label: "Invisible [B]", default: false, desc: "B toggles, also parks your rig far away" },
    { type: "bool", key: "grabRig", label: "Grab Rig [G]", default: false, desc: "grip pulls your rig to that hand" },
    { type: "bool", key: "spaz", label: "Spaz Rig", default: false },
    { type: "select", key: "head", label: "Head", options: ["Normal", "Spin X", "Spin Y", "Spin Z", "Upside Down", "Broken Neck", "Backwards", "Sideways", "Head Bang"], default: "Normal" },
    { type: "float", key: "bangBpm", label: "Head Bang BPM", min: 40, max: 240, default: 120, decimals: 0 },
    { type: "select", key: "rigMode", label: "Rig Mode", options: ["Normal", "Freeze", "Upside Down", "T-Pose", "Helicopter", "Beyblade", "Still Beyblade", "Fan", "Dance", "Griddy", "Chicken", "Paralyze", "Minecraft", "Ghost Animations", "Bees"], default: "Normal", desc: "the chosen button toggles the mode on and off. minecraft: right trigger swings the arms, B points the right arm" },
    { type: "select", key: "rigBtn", label: "Rig Mode Button", options: BTNS, default: "Y" },
    { type: "select", style: "bind", key: "backflipBtn", label: "Backflip Button", options: BINDS, default: "Off", desc: "your body does a backflip, everyone sees it. your own view stays level" },
    { type: "select", style: "bind", key: "frontflipBtn", label: "Frontflip Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "cartLBtn", label: "Cartwheel Left Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "cartRBtn", label: "Cartwheel Right Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "spinBtn", label: "360 Spin Button", options: BINDS, default: "Off" },
    { type: "bool", key: "rigGun", label: "Rig Gun [G + T]", default: false, desc: "hold right grip to aim, hold right trigger to put your rig where the dot is" },
    { type: "select", key: "playerGun", label: "Player Gun [G + T]", options: ["Off", "Orbit", "Follow", "Piggyback", "Stare", "Copy", "Vomit"], default: "Off", desc: "hold right grip to aim at a player, right trigger locks on. orbit and follow move your rig around them, piggyback teleports you onto their head, stare turns your rig's head towards them, copy mirrors their rig, vomit stands your rig on them and sprays water from your head. keep the other guns off" },

    { type: "label", label: "Player" },
    { type: "select", key: "body", label: "Body", options: ["Default", "No Head", "Skeleton", "Invisible"], default: "Default" },
    { type: "bool", key: "matRandom", label: "Material Changer", default: false },
    { type: "bool", key: "rgbBody", label: "RGB Body", default: false, desc: "cycles your color, shown locally" },
    { type: "select", key: "tapVol", label: "Hand Tap Volume", options: ["Normal", "Loud", "Silent"], default: "Normal" },
    { type: "select", key: "colorFx", label: "Color Effect", options: ["Off", "Flash", "Strobe", "Rainbow", "Pulse", "Copy Nearest"], default: "Off", desc: "flash blinks black and white, strobe cycles random colors, rainbow fades through all of them, pulse breathes your own color, copy nearest wears the closest player's color. your real color comes back when you turn it off" },
    { type: "bool", key: "colorNet", label: "Color Effect: Networked", default: true, desc: "everyone sees the color effect. the game only accepts color changes in the stump, so anywhere else your rig is parked there while the effect is on: you keep playing where you are, others see and hear you in the stump. off = only you see it" },
    { type: "float", key: "colorNetRate", label: "Seconds Between Networked Colors", min: 0.2, max: 2, default: 0.3, decimals: 1 },
    { type: "bool", key: "flipHands", label: "Flip Hands", default: false, desc: "your left hand goes where your right one is and the other way round" },
    { type: "bool", key: "autoClick", label: "Auto Clicker [T]", default: false, desc: "hold a trigger to spam that trigger" },

    { type: "label", label: "Board" },
    { type: "button", label: "Spawn Hoverboard", onClick: function () { run(spawnHoverboard); } },
    { type: "select", key: "boardColor", label: "Board Color", options: ["Normal", "RGB", "Strobe"], default: "Normal" },
    { type: "select", key: "boardSpeed", label: "Board Speed", options: ["Normal", "Fast", "Slow"], default: "Normal" },

    { type: "label", label: "Toys (move only you)", section: true },
    { type: "bool", key: "portalGun", label: "Portal Gun [G]", default: false, desc: "hold right grip to aim, right trigger = blue portal, left trigger = orange. walk or fall into one and you fly out of the other at the same speed" },
    { type: "button", label: "Clear Portals", onClick: function () { run(portalsClear); } },
    { type: "bool", key: "rocketJump", label: "Rocket Jump", default: false, desc: "press the button to blast where your right hand points. aim at the ground or a wall close to you to get launched" },
    { type: "select", key: "rocketBtn", label: "Rocket Button", options: BTNS, default: "B" },
    { type: "float", key: "rocketPow", label: "Rocket Power", min: 5, max: 40, default: 16, decimals: 0 },
    { type: "bool", key: "wingsuit", label: "Wingsuit", default: false, desc: "spread your arms in the air and steer by looking. dive to pick up speed, look up to trade it for height" },
    { type: "bool", key: "spider", label: "Spider Swing [G + T]", default: false, desc: "grip shoots a web where that hand points and you swing on it, trigger on the same hand reels you in, let go to fly off. keep Grappling Hooks off, they use grip too" },
    { type: "float", key: "webRange", label: "Web Range", min: 10, max: 150, default: 60, decimals: 0 },
    { type: "float", key: "webReel", label: "Web Reel Speed", min: 2, max: 30, default: 10, decimals: 0 },
    { type: "bool", key: "slingSelf", label: "Slingshot Yourself", default: false, desc: "hold the button, pull your right hand back, let go" },
    { type: "select", key: "slingBtn", label: "Slingshot Button", options: BTNS, default: "A" },
    { type: "float", key: "slingPow", label: "Slingshot Power", min: 10, max: 80, default: 35, decimals: 0 },
    { type: "bool", key: "jetpack", label: "Jetpack", default: false, desc: "hold the button to thrust up and towards where you look" },
    { type: "select", key: "jetBtn", label: "Jetpack Button", options: BTNS, default: "Left Trigger" },
    { type: "float", key: "jetPow", label: "Jetpack Power", min: 10, max: 60, default: 20, decimals: 0 },
    { type: "select", key: "airJump", label: "Air Jump", options: ["Off", "Double", "Infinite"], default: "Off", desc: "press the button in the air to jump again. double = once until a hand touches something" },
    { type: "select", key: "airJumpBtn", label: "Air Jump Button", options: BTNS, default: "A" },
    { type: "float", key: "airJumpPow", label: "Air Jump Power", min: 4, max: 25, default: 9, decimals: 0 },

    { type: "label", label: "Waypoints", section: true },
    { type: "int", key: "wpSlot", label: "Waypoint Slot", min: 1, max: 5, default: 1 },
    { type: "button", label: "Save Waypoint", onClick: function () { run(function () { if (!init()) throw new Error("not ready"); wpDrop(p.wpSlot); toy.wp[p.wpSlot] = { at: bodyPos(), vis: null }; notify("Waypoint " + p.wpSlot + " saved"); }); }, desc: "kept until the game closes" },
    { type: "button", label: "Go To Waypoint", onClick: function () { run(function () { var w = toy.wp[p.wpSlot]; if (!w) { notify("Waypoint " + p.wpSlot + " is empty"); return; } teleportTo(w.at); }); } },
    { type: "button", label: "Clear Waypoint", onClick: function () { run(function () { wpDrop(p.wpSlot); delete toy.wp[p.wpSlot]; }); } },
    { type: "bool", key: "wpShow", label: "Show Waypoints", default: true, desc: "a coloured beam through every saved waypoint, only you see it" },

    { type: "label", label: "ESP (through walls)", section: true },
    { type: "bool", key: "radar", label: "Hand Radar", default: false, desc: "a little 3D radar floating over your left hand. dots are in their real direction and height, in your ESP colours. anyone out of range sits on the edge" },
    { type: "float", key: "radarRange", label: "Radar Range", min: 10, max: 150, default: 40, decimals: 0 },
    { type: "bool", key: "espBoxes", label: "Box ESP", default: false, desc: "infected color vs normal color (infection modes)" },
    { type: "select", key: "espRenderer", label: "ESP Renderer", options: ["Classic", "Text Shader"], default: "Classic", desc: "classic is the original look, text shader is the flat one" },
    { type: "select", key: "espColor", label: "ESP Color", options: ESP_PAL_NAMES, default: "Cyan" },
    { type: "select", key: "espInfColor", label: "ESP Infected Color", options: ESP_PAL_NAMES, default: "Orange", desc: "softer than pure red on purpose, change it if you like" },
    { type: "float", key: "espAlpha", label: "ESP Opacity", min: 0.05, max: 0.8, default: 0.25, decimals: 2, desc: "lower is easier on the eyes" },
    { type: "select", key: "espFilter", label: "ESP Who", options: ["Everyone", "Infected Only", "Not Infected Only", "Auto"], default: "Everyone", desc: "auto = the other team in infection modes, your target and whoever hunts you in hunt" },
    { type: "bool", key: "espModes", label: "Mode Colours", default: true, desc: "ESP, chams and name tags show the game mode: frozen = blue, guardian = gold, prop = pink, hunt target = gold / hunter = red, paintbrawl team colour + lives. off = only infected or not" },
    { type: "bool", key: "espHeads", label: "Head Dots", default: false, desc: "a small dot on every head" },
    { type: "bool", key: "espSkeleton", label: "Skeleton", default: false, desc: "thin lines from the body to the head and both hands" },
    { type: "bool", key: "espLines", label: "Tracers", default: false, desc: "a line from your right hand to every other player" },
    { type: "bool", key: "espNearest", label: "Tracers: Nearest Only", default: false },
    { type: "int", key: "espEvery", label: "ESP: Read Players Every (frames)", min: 1, max: 8, default: 3, desc: "higher is faster. boxes, tracers, name tags, radar and arrows keep moving smoothly in between" },
    { type: "bool", key: "espArrows", label: "Offscreen Arrows", default: false, desc: "an arrow in front of your eyes for every player you can't see right now, pointing where they are. closer players get a bigger one. uses your ESP colours and ESP Who" },
    { type: "select", key: "espShape", label: "Box ESP Shape", options: ["Cuboid", "Cube", "Sphere", "Capsule"], default: "Cuboid" },
    { type: "bool", key: "espHollow", label: "Hollow Box ESP", default: false, desc: "a square outline on every player that always faces you" },
    { type: "bool", key: "espBeacons", label: "Beacons", default: false, desc: "a tall vertical line through every player" },
    { type: "bool", key: "espTrails", label: "Breadcrumbs", default: false, desc: "a fading trail behind every player's head" },
    { type: "bool", key: "espJump", label: "Jump Predictions", default: false, desc: "draws the arc every moving player is about to fly along" },
    { type: "bool", key: "espHitbox", label: "Hitbox Predictions", default: false, desc: "a capsule where each moving player will be in half a second" },
    { type: "bool", key: "espBones", label: "Bone ESP", default: false, desc: "turns on the game's own x-ray skeleton on every player" },
    { type: "bool", key: "voiceEsp", label: "Voice ESP", default: false, desc: "a dot above anyone talking that grows with how loud they are" },
    { type: "bool", key: "xray", label: "X-Ray", default: false, desc: "hold the chosen button to hide the map. heavy: it touches every renderer in the scene, expect a hitch on press and release" },
    { type: "select", key: "xrayBtn", label: "X-Ray Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "creatureEsp", label: "Creature ESP", default: false, desc: "dots on every bug, bat and firefly that is loaded" },
    { type: "bool", key: "lavaPing", label: "Tagger Ping", default: false, desc: "a notification when a tagger gets within the distance below (infection modes, while you are not tagged)" },
    { type: "float", key: "lavaDist", label: "Tagger Ping Distance", min: 3, max: 40, default: 12, decimals: 0 },
    { type: "bool", key: "nameTags", label: "Name Tags", default: false, desc: "a name label above every other player" },
    { type: "select", key: "nameMode", label: "Name Tag Info", options: ["Name", "Name + Distance", "Name + Infected", "Name + FPS", "Name + Platform", "Compact"], default: "Name + Distance", desc: "compact = platform | fps | distance | master on one line" },
    { type: "float", key: "nameSize", label: "Name Tag Size", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "bool", key: "chams", label: "Player ESP (chams)", default: false, desc: "recolors every other rig and draws it on top of everything" },

    { type: "label", label: "Tag", section: true },
    { type: "bool", key: "tagGun", label: "Tag Gun [G + T]", default: false, desc: "hold right grip to aim (line + dot), right trigger tags the target. share the grip with platforms, so keep those off" },
    { type: "bool", key: "tagAll", label: "Tag Everyone", default: false, desc: "while you are infected, your body goes to everyone who isn't, one after another, and tags them. you stay where you are" },
    { type: "bool", key: "tagAura", label: "Tag Aura", default: false, desc: "while you are infected, tags uninfected players inside the range" },
    { type: "float", key: "auraRange", label: "Aura Range", min: 1, max: 6, default: 3, decimals: 1 },
    { type: "bool", key: "auraInView", label: "Tag Aura: In View Only", default: false, desc: "only tags players you are roughly looking at, looks a lot more natural" },
    { type: "bool", key: "tagSelf", label: "Tag Self", default: false, desc: "hold the chosen button to get tagged by an infected player" },
    { type: "select", key: "selfBtn", label: "Tag Self Button", options: BTNS, default: "X" },
    { type: "bool", key: "tagReach", label: "Tag Reach", default: false, desc: "raises GorillaTagger.maxTagDistance" },
    { type: "float", key: "tagReachDist", label: "Reach Distance", min: 0.5, max: 6, default: 2, decimals: 1 },
    { type: "bool", key: "noCooldown", label: "No Tag Cooldown", default: false },
    { type: "select", key: "tagSound", label: "Tag Sound", options: TAG_SOUNDS, default: "Tag" },
    { type: "button", label: "Play Tag Sound [master]", desc: "plays the chosen game sound for the whole room, the game only accepts it from the master client", onClick: function () { run(playTagSound); } },
    { type: "bool", key: "rockGun", label: "Rock Gun [G + T] [master]", default: false, desc: "aim at a player and pull the trigger to make them it, works when you are the master client in infection" },

    { type: "label", label: "Projectiles / Throwables", section: true },
    { type: "label", label: "Projectiles (only you, and other players running this plugin, see them)" },
    { type: "select", key: "projType", label: "Projectile", options: ["Off"].concat(Object.keys(PROJ)), default: "Off", desc: "fires from your right hand with the button below" },
    { type: "select", style: "bind", key: "projBtn", label: "Launch Button", options: BINDS, default: "Right Grip", desc: "with anything but right grip here, right grip holds the projectile in your hand until you launch it" },
    { type: "float", key: "projSpeed", label: "Launch Speed", min: 5, max: 60, default: 15.3, decimals: 1 },
    { type: "float", key: "projRate", label: "Seconds Between Shots", min: 0.05, max: 1, default: 0.15, decimals: 2 },
    { type: "bool", key: "projSync", label: "Share Projectiles With Mod Users", default: true, desc: "sends your shots to players who also run this plugin and shows theirs to you. players without it still see nothing" },

    { type: "label", label: "Throwables (networked, everyone sees them)" },
    { type: "button", label: "Preload Throwables", onClick: function () { run(preloadThrowables); } },
    { type: "select", key: "throwType", label: "Throwable", options: ["Off"].concat(THROW.map(function (t) { return t.l; })).concat(["Random"]), default: "Off", desc: "hold the chosen button to throw where your right hand points, same direction as the projectiles. it loads the item by itself the first time, that can take a few seconds" },
    { type: "select", key: "throwLook", label: "Look", options: ["Random"], default: "Random", desc: "for items with more than one model. the list fills in once the item you picked has loaded" },
    { type: "select", key: "throwColMode", label: "Throwable Colour", options: ["Normal", "Custom", "Rainbow"], default: "Normal", desc: "everyone sees it. works on items the game can colour, like water balloons. big snowballs can't be coloured, the game doesn't send a colour for them" },
    { type: "color", key: "throwCol", label: "Custom Throwable Colour", default: [1, 0.4, 0.8, 1], alpha: false },
    { type: "int", key: "throwSize", label: "Big Item Size", min: 1, max: 6, default: 1, desc: "for Big Snowball, Mashed Potato and Stuffing. everyone sees it" },
    { type: "bool", key: "throwHide", label: "Hide Item In Hand (for you)", default: true, desc: "you do not see the item in your own hand while you throw. holding it with grip still shows it. other players still do: their game needs it there to know what you threw" },
    { type: "select", style: "bind", key: "throwBtn", label: "Throw Button", options: BINDS, default: "Right Trigger", desc: "with anything but right grip here, right grip holds the item in your hand until you throw it" },
    { type: "float", key: "throwDist", label: "Throw Spawn Distance", min: 0.1, max: 1.5, default: 0.5, decimals: 2, desc: "how far in front of your hand the item starts" },
    { type: "float", key: "throwSpeed", label: "Throw Speed", min: 5, max: 40, default: 20, decimals: 1 },
    { type: "float", key: "throwRate", label: "Seconds Between Throws", min: 0.2, max: 2, default: 0.3, decimals: 2 },
    { type: "select", key: "throwPattern", label: "Throw Pattern", options: ["Off", "Spiral", "Ring", "Fan", "Around Me"], default: "Off", desc: "keep holding the throw button and the throws draw the shape one by one. spiral and ring go around your aim, fan sweeps side to side, around me goes in a full circle. everyone sees it" },
    { type: "int", key: "throwCount", label: "Pattern: Throws Per Turn", min: 3, max: 24, default: 8 },
    { type: "float", key: "throwSpread", label: "Pattern: Spread (deg)", min: 5, max: 80, default: 25, decimals: 0 },

    { type: "label", label: "Cosmetics", section: true },
    { type: "label", label: "Only you, and other players running this plugin, see them" },
    { type: "button", label: "Unlock All Cosmetics", onClick: function () { run(startUnlock); } },
    { type: "button", label: "Fix Cosmetics Not Showing", desc: "run this if an equipped cosmetic doesn't appear on you", onClick: function () { run(function () {
        var ctrl = cosmeticsCtrl(); if (!ctrl) throw new Error("cosmetics not loaded");
        var list = ctrl.method("get_allCosmetics").invoke(), n = list.method("get_Count").invoke(), names = [];
        for (var i = 0; i < n; i++) { var nm = str(list.method("get_Item").invoke(i).field("itemName").value); if (nm && nm !== "null") names.push(nm); }
        showCosmetics(names); notify("Re-applied " + names.length + " cosmetics to your rig");
    }); } },
    { type: "bool", key: "keepUnlocked", label: "Re-apply Every 15s", default: false, desc: "the game can reset the list when it refreshes your inventory" },
    { type: "bool", key: "cosSync", label: "Share Cosmetics With Mod Users", default: true, desc: "players who also run this plugin see what you wear, and you see what they wear. everyone else still sees only owned cosmetics" },

    { type: "label", label: "World", section: true },
    { type: "button", label: "Cycle Time of Day", onClick: function () { run(cycleTime); } },
    { type: "select", key: "timeOfDay", label: "Time Of Day", options: ["Game", "Morning", "Day", "Evening", "Night"], default: "Game" },
    { type: "bool", key: "fullbright", label: "Fullbright", default: false, desc: "turns off the dynamic lighting in maps that use it" },
    { type: "bool", key: "noBlindfold", label: "Remove Blindfold [Prop Hunt]", default: false },
    { type: "bool", key: "nearClip", label: "Near Clip", default: false, desc: "face cosmetics stop blocking your view" },
    { type: "select", key: "fpsCap", label: "FPS Cap", options: ["Game", "72", "90", "120", "Unlocked"], default: "Game", desc: "sets the target frame rate. the headset may still clamp it to the display rate" },
    { type: "bool", key: "rain", label: "Always Rain", default: false },
    { type: "select", key: "water", label: "Beach Water", options: ["Normal", "Walk On Water", "No Water"], default: "Normal" },
    { type: "bool", key: "noWind", label: "Disable Wind [Forest]", default: false },
    { type: "button", label: "Mega Diving Board [Beach]", onClick: function () { run(megaBoard); } },

    { type: "label", label: "Misc", section: true },
    { type: "bool", key: "noFingers", label: "No Finger Movement", default: false, desc: "zeroes your finger and button input" },
    { type: "bool", key: "antiAfk", label: "Anti AFK Kick", default: false },
    { type: "bool", key: "smoothRig", label: "Smooth Rig", default: false, desc: "sends your rig position 3x as often (30/s), you look smoother to everyone else" },
    { type: "bool", key: "noRigLerp", label: "Disable Rig Smoothing", default: false, desc: "other players snap to their real position instead of gliding there" },
    { type: "bool", key: "ropeReach", label: "Rope Grab Reach", default: false, desc: "grab ropes and vines from further away" },
    { type: "bool", key: "handLabels", label: "Hand Labels", default: false, desc: "text on your left hand: your speed and the distance to the nearest player on the other team" },

    { type: "label", label: "Notifications" },
    { type: "bool", key: "joinNotes", label: "Join Notifications", default: true, desc: "a normal notification with the name, platform and master status when someone joins" },
    { type: "bool", key: "leaveNotes", label: "Leave Notifications", default: true },
    { type: "bool", key: "joinIds", label: "Show User IDs", default: false, desc: "adds the start of their user id to the join notification" },

    { type: "label", label: "Gorilla Computer", section: true },
    { type: "bool", key: "compOn", label: "Computer Mods", default: false, desc: "custom start screen plus MODS and STATS pages (they replace the Credits and Support pages in the up/down list)" },
    { type: "bool", key: "compBlack", label: "Black Screen", default: true },
    { type: "select", key: "compColor", label: "Screen Color", options: COMP_COLOR_NAMES, default: "Purple", desc: "accent color for the custom pages. key 0 on the MODS page cycles it" },
    { type: "text", key: "compTitle", label: "Start Screen Title", default: "GORILLA TAG // MODDED" },
    { type: "text", key: "compMsg", label: "Start Screen Message", default: "have fun out there" },
    { type: "button", label: "Join Random Room", onClick: function () { run(function () { photonNet().method("JoinRandomRoom", 0).invoke(); }); } },
    { type: "button", label: "Connect: US", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("us")); }); } },
    { type: "button", label: "Connect: US West", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("usw")); }); } },
    { type: "button", label: "Connect: EU", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("eu")); }); } },
    { type: "button", label: "Disconnect", onClick: function () { run(function () { photonNet().method("Disconnect", 0).invoke(); }); } },
    { type: "text", key: "roomCode", label: "Room Code", default: "" },
    { type: "button", label: "Join Room Code", desc: "joins the private room typed above", onClick: function () { run(joinRoomCode); } },
    { type: "button", label: "Rejoin Last Room", onClick: function () { run(rejoinLast); } },

    { type: "label", label: "Game Modes / Party", section: true },
    { type: "label", label: "Paintbrawl  (from J0ker)" },
    { type: "bool", key: "pbAimbot", label: "Paintbrawl Aimbot [G]", default: false, desc: "while you hold grip, your own paintballs get moved onto a random other player" },
    { type: "bool", key: "pbAutoFire", label: "Paintbrawl Auto Fire [G]", default: false, desc: "hold grip and the slingshot fires itself" },
    { type: "button", label: "Revive All [master]", onClick: function () { run(reviveAll); } },
    { type: "bool", key: "reviveGun", label: "Revive Gun [G + T] [master]", default: false, desc: "aim at a player and pull the trigger to give them their 3 lives back" },

    { type: "label", label: "Party" },
    { type: "bool", key: "braceletBoth", label: "Bracelet: Both Hands", default: false },
    { type: "button", label: "Bracelet On", onClick: function () { run(function () { bracelet(true); }); } },
    { type: "button", label: "Bracelet Off", onClick: function () { run(function () { bracelet(false); }); } },
    { type: "button", label: "Leave Party", onClick: function () { run(leaveParty); } },

    { type: "label", label: "Ghost Reactor  (master only, in the reactor)" },
    { type: "select", key: "grSpawn", label: "GR Spawn At Hand [G]", options: ["Off"].concat(Object.keys(GR_ITEMS)), default: "Off", desc: "hold right grip to drop the item out of your right hand, 4 a second" },
    { type: "select", key: "grGun", label: "GR Gun [G + T]", options: ["Off", "Items", "Monsters", "Door", "Kiosks"], default: "Off", desc: "aim, pull the trigger, a random one from that list appears at the dot" },

    { type: "label", label: "Super Infection  (master only)" },
    { type: "select", key: "siSpawn", label: "SI Gadget At Hand [G]", options: ["Off"].concat(Object.keys(SI_ITEMS)), default: "Off", desc: "hold right grip to drop the gadget out of your right hand" },

    { type: "label", label: "Critters & Beach  (from J0ker)" },
    { type: "bool", key: "rideBug", label: "Ride Bug [G]", default: false, desc: "hold right grip to sit on the floating bug (map colliders off while riding)" },
    { type: "bool", key: "rideBat", label: "Ride Bat [G]", default: false, desc: "same for the cave bat" },
    { type: "select", key: "bugSpeed", label: "Bug & Bat Speed", options: ["Game", "Normal", "Fast"], default: "Game" },
    { type: "select", key: "critterGun", label: "Critter Gun [G + T]", options: ["Off", "Bugs", "Bat", "Beach Ball"], default: "Off", desc: "aim and pull the trigger to move that thing to the dot" },
    { type: "bool", key: "grabBall", label: "Grab Beach Ball [G]", default: false, desc: "hold right grip and the beach ball sits in your hand" },

    { type: "label", label: "Guardian  (master only)" },
    { type: "button", label: "Become Guardian", onClick: function () { run(function () { setGuardian(false); }); } },
    { type: "button", label: "Random Guardian", onClick: function () { run(function () { setGuardian(true); }); } },

    { type: "label", label: "Cosmetics+", section: true },
    { type: "button", label: "Buy All Free Items", desc: "buys every cosmetic the shop lists at 0 shiny rocks that you don't own yet", onClick: function () { run(buyAllFree); } },
    { type: "button", label: "Unlimited Shiny Rocks (display)", desc: "only changes the number on the boards, nothing is really added", onClick: function () { run(unlimitedRocks); } },
    { type: "button", label: "Unlock Competitive Queue", onClick: function () { run(unlockComp); } },
    { type: "button", label: "Disable Block Colliders", desc: "removes the colliders from placed monke blocks on your side", onClick: function () { run(disableBlockColliders); } },
    { type: "label", label: "Defensive", section: true },
    { type: "bool", key: "rpcLimit", label: "RPC Rate Limiter", default: true, desc: "drops a player's events once they send more than the limit in one second. a shield against lag and crash mods aimed at you. never touches rig movement or Photon's own room events" },
    { type: "int", key: "rpcMax", label: "Max Events Per Second Per Player", min: 20, max: 400, default: 120 },
    { type: "bool", key: "crashWatch", label: "Freeze Watchdog", default: true, desc: "when the game freezes for over 1.5s, tells you who sent the last events right before it (also in the log)" },
    { type: "bool", key: "antiTp", label: "Anti Teleport (snap back)", default: false, desc: "undoes a jump bigger than physics could do in one frame. ignores your own teleports for 1.5s and room joins for 8s. turn off if Rewind fights it" },
    { type: "float", key: "antiTpDist", label: "Anti Teleport Distance", min: 5, max: 60, default: 15, decimals: 0 },
    { type: "label", label: "Player Volumes", section: true },
    { type: "bool", key: "voiceCtl", label: "Player Volumes", default: false, desc: "the sliders below get named after the players in the room, by join order. 1 = normal, 0 = mute, up to 3x" },
    { type: "float", key: "voiceBoost", label: "Everyone Volume", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "bool", key: "muteAll", label: "Mute Everyone", default: false },
    { type: "button", label: "Reset Volumes", onClick: function () { run(resetVolumes); } },
    { type: "float", key: "vol1", label: "Vol 1: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol2", label: "Vol 2: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol3", label: "Vol 3: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol4", label: "Vol 4: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol5", label: "Vol 5: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol6", label: "Vol 6: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol7", label: "Vol 7: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", key: "vol8", label: "Vol 8: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "label", label: "Info", section: true },
    { type: "bool", key: "roomInfo", label: "Room Info On Wrist", default: false, desc: "room code, region, player count, game mode, host, ping and fps above your left hand (stacks above Hand Labels)" },
    { type: "bool", key: "tagFeed", label: "Tag Feed", default: true, desc: "a notification for every tag: who tagged who, and how far away they were when they got you" },
    { type: "bool", key: "tagFeedMe", label: "Tag Feed: Only Mine", default: false, desc: "only tags you gave or got" },
    { type: "bool", key: "tagFeedBuzz", label: "Tag Feed: Buzz When Tagged", default: true },
    { type: "bool", key: "ambushReveal", label: "Ambush Reveal", default: false, desc: "shows the hidden taggers in Ambush mode by turning their rig back on with the normal tagger material" },
    { type: "bool", key: "reportAlert", label: "Report Board Alert", default: true, desc: "tells you when another player's hand is on the report button next to your name on a scoreboard. only a notification, it does not stop anything" },
    { type: "float", key: "reportRange", label: "Report Alert Hand Range", min: 0.15, max: 1, default: 0.5, decimals: 2 },
    { type: "label", label: "Follow / Orbit", section: true },
    { type: "select", key: "targetSel", label: "Target Player", options: ["Nearest", "Nearest Tagger", "Nearest Runner", "Slot 1", "Slot 2", "Slot 3", "Slot 4", "Slot 5", "Slot 6", "Slot 7", "Slot 8"], default: "Nearest", desc: "slots are players by join order. the chosen player's name shows in this label while follow or orbit is on" },
    { type: "bool", key: "follow", label: "Follow Target", default: false, desc: "flies you along behind the target at the distance below" },
    { type: "float", key: "followDist", label: "Follow Distance", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "bool", key: "orbit", label: "Orbit Target", default: false, desc: "circles around the target. wins over follow" },
    { type: "float", key: "orbitRadius", label: "Orbit Radius", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "float", key: "orbitSpeed", label: "Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "select", key: "followBtn", label: "Follow / Orbit Button", options: ["Always", "Left Grip", "Right Grip", "Left Trigger", "Right Trigger", "A", "B", "X", "Y"], default: "Always" },
    { type: "float", key: "followMax", label: "Follow Max Speed", min: 5, max: 60, default: 25, decimals: 0 },
];
var p = props(DEFS);

// ------------------------------------------------------------------------------------------
// helpers
// ------------------------------------------------------------------------------------------
var G = {};
var seenErr = {};
// false for an object the game has destroyed: the pointer stays, calls on it throw
function alive(o) { return !!o && !o.isNull() && !!G.UObject.method("op_Implicit", 1).invoke(o); }
function run(fn) { try { fn(); } catch (e) { log("error: " + e); notify("Failed, see log"); } }
function safe(name, fn) { try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } } }
function cs() { return Il2Cpp.domain.assembly("Assembly-CSharp").image; }
function core() { return Il2Cpp.domain.assembly("UnityEngine.CoreModule").image; }
function physics() { return Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image; }
function tr(o) { return o.method("get_transform").invoke(); }
function pos(o) { return tr(o).method("get_position").invoke(); }
function str(v) { try { return v.content; } catch (e) { return String(v); } }

// plain-array vector math (arrays are accepted anywhere a Vector3 is expected)
function pos3(o) { return X(pos(o)); }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function hsv(h) {
    var i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f, t = f;
    switch (((i % 6) + 6) % 6) {
        case 0: return [1, t, 0]; case 1: return [q, 1, 0]; case 2: return [0, 1, t];
        case 3: return [0, q, 1]; case 4: return [t, 0, 1]; default: return [1, 0, q];
    }
}

function pickM(obj, klass, name, count, ok) {
    try { var m = obj.method(name, count); if (!ok || ok(m.parameters)) return m; } catch (e) {}
    var ms = klass.methods;
    for (var i = 0; i < ms.length; i++) {
        var m2 = ms[i];
        if (m2.name !== name || m2.parameterCount !== count) continue;
        if (ok && !ok(m2.parameters)) continue;
        if (m2.isStatic) return m2;
        if (typeof m2.bind === "function") return m2.bind(obj);
    }
    throw new Error(name + "/" + count + " overload not found");
}
function getComp(go, klass) {
    var tries = [
        function () { var m = go.method("GetComponent", 1); if (m.parameters[0].type.name !== "System.Type") throw 0; return m.invoke(klass.type.object); },
        function () { return go.method("GetComponent", 0).inflate(klass).invoke(); },
    ];
    for (var i = 0; i < tries.length; i++) { try { var r = tries[i](); if (r && !r.isNull()) return r; } catch (e) {} }
    return null;
}
function findObjs(klass) {
    var arr = null;
    try { arr = G.UObject.method("FindObjectsOfType").inflate(klass).invoke(); } catch (e) {}
    if (!arr) { try { arr = pickM(G.UObject, G.UObject, "FindObjectsOfType", 1, function (ps) { return ps[0].type.name === "System.Type"; }).invoke(klass.type.object); } catch (e) {} }
    return arr;
}
function gfind(path) { return G.GameObject.method("Find").invoke(Il2Cpp.string(path)); }
function staticInstance(klass) {
    var names = ["get_Instance", "get_instance"];
    for (var i = 0; i < names.length; i++) { try { var v = klass.method(names[i]).invoke(); if (v && !v.isNull()) return v; } catch (e) {} }
    var fields = ["Instance", "instance", "_instance", "<Instance>k__BackingField"];
    for (var j = 0; j < fields.length; j++) { try { var f = klass.field(fields[j]).value; if (f && !f.isNull()) return f; } catch (e) {} }
    return null;
}
function qmul(a, b) {
    if (!G.qmulM) G.qmulM = pickM(G.Quaternion, G.Quaternion, "op_Multiply", 2, function (ps) { return ps[0].type.name === "UnityEngine.Quaternion" && ps[1].type.name === "UnityEngine.Quaternion"; });
    return G.qmulM.invoke(a, b);
}
function euler(x, y, z) { return G.Quaternion.method("Euler", 3).invoke(x, y, z); }
function opt(fn, fallback) { try { var v = fn(); return (v === undefined || v === null) ? fallback : v; } catch (e) { return fallback; } }

function init() {
    if (G.ok) return true;
    try {
        G.player = cs().class("GorillaLocomotion.GTPlayer").method("get_Instance").invoke();
        G.tagger = cs().class("GorillaTagger").field("_instance").value;
        if (!G.player || G.player.isNull() || !G.tagger || G.tagger.isNull()) { G.initErr = "game not ready yet (player or tagger is null)"; return false; }
        G.localRig = G.tagger.field("offlineVRRig").value;
        G.leftHand = G.tagger.field("leftHandTransform").value;
        G.rightHand = G.tagger.field("rightHandTransform").value;
        G.rb = opt(function () { return G.player.method("get_playerRigidBody").invoke(); }, null);
        if (!G.rb || G.rb.isNull()) {
            G.rb = null;
            G.player.class.fields.forEach(function (f) { if (f.type.name == "UnityEngine.Rigidbody" && !G.rb) G.rb = G.player.field(f.name).value; });
        }
        if (!G.rb) { G.initErr = "could not find the player rigidbody"; return false; }
        G.Vector3 = core().class("UnityEngine.Vector3");
        G.Quaternion = core().class("UnityEngine.Quaternion");
        G.GameObject = core().class("UnityEngine.GameObject");
        G.Renderer = core().class("UnityEngine.Renderer");
        G.UObject = core().class("UnityEngine.Object");
        G.Collider = opt(function () { return physics().class("UnityEngine.Collider"); }, null);
        G.base = {
            maxJump: opt(function () { return G.player.field("maxJumpSpeed").value; }, 6.5),
            jump: opt(function () { return G.player.method("get_jumpMultiplier").invoke(); }, 1.1),
            velLimit: opt(function () { return G.player.field("velocityLimit").value; }, 0.3),
            slideLimit: opt(function () { return G.player.field("slideVelocityLimit").value; }, 0.4),
            tagDist: opt(function () { return G.tagger.field("maxTagDistance").value; }, 0.2),
            tagCool: opt(function () { return G.tagger.field("tagCooldown").value; }, 0.5),
            tapCool: opt(function () { return G.tagger.field("tapCoolDown").value; }, 0.033),
            slide: opt(function () { return G.player.field("slideControl").value; }, 0.00475),
        };
        G.ok = true;
        G.initErr = "";
        log("init ok");
    } catch (e) {
        var msg = String(e);
        if (G.initErr !== msg) { G.initErr = msg; log("init failed: " + msg); }
        return false;
    }
    return true;
}

// ------------------------------------------------------------------------------------------
// network / game mode access
// ------------------------------------------------------------------------------------------
function localNet() { return cs().class("NetworkSystem").field("Instance").value.method("get_LocalPlayer").invoke(); }
var modeCache = { t: 0, m: null };
// freeze tag, prop hunt, ambush, super infection and ranked all inherit GorillaTagManager under other names
function isA(o, name) { for (var k = o.class; k; k = k.parent) if (k.name === name) return true; return false; }
function tagManager() {
    var now = Date.now();
    if (now - modeCache.t < 1000) return modeCache.m;
    modeCache.t = now; modeCache.m = null;
    try {
        var m = cs().class("GorillaGameModes.GameMode").method("get_ActiveGameMode").invoke();
        if (m && !m.isNull() && isA(m, "GorillaTagManager")) modeCache.m = m;
    } catch (e) {}
    return modeCache.m;
}
function isInfected(mgr, net) { try { return !!mgr.method("IsInfected").invoke(net); } catch (e) { return false; } }
function reportTag(net, times) {
    var GM = cs().class("GorillaGameModes.GameMode");
    for (var i = 0; i < times; i++) GM.method("ReportTag", 1).invoke(net);
}
// what every ESP, tag and gun mod asks about the players, answered once per frame (rigs, positions) or 10 times a second (team, role)
var fr = { n: 0, now: 0, rigsAt: -1, rigs: [], pos: {}, who: {}, ctx: null, ctxAt: 0, head: null, path: {}, turn: 0 };
function frameStart(now) { fr.n++; fr.now = now; fr.pos = {}; fr.head = null; }
// where to draw something on a player: only read every few frames, in between it keeps moving at the speed it had (part = head / leftHand / rightHand, none = body)
function espPos(r, part) {
    var k = r.handle.toString() + (part || ""), s = fr.path[k];
    if (!s || fr.n - s.n >= p.espEvery) {
        var at = part ? rigPart(r, part) : rigPos(r), dt = s ? fr.now - s.t : 0, move = s ? sub3(at, s.at) : null;
        // new ones start at different frames so the reads spread out. a jump of 2 m is a teleport, not speed
        s = fr.path[k] = { at: at, t: fr.now, n: s ? fr.n : fr.n - (fr.turn++ % p.espEvery), v: dt > 0 && dt < 250 && len3(move) < 2 ? mul3(move, 1 / dt) : null };
    }
    return s.v ? add3(s.at, mul3(s.v, fr.now - s.t)) : s.at.slice();
}
function otherRigs() {
    if (fr.rigsAt !== fr.n) { fr.rigs = readRigs(); fr.rigsAt = fr.n; }
    return fr.rigs.slice();
}
function readRigs() {
    var out = [];
    var list = opt(function () { return cs().class("VRRigCache").field("m_activeRigs").value; }, null);
    // tacticalV28 is from before that list existed
    if (!list || list.isNull()) list = opt(function () { return cs().class("GorillaParent").field("instance").value.field("vrrigs").value; }, null);
    if (!list || list.isNull()) return out;
    var n = list.method("get_Count").invoke();
    var mine = G.localRig.handle.toString();
    for (var i = 0; i < n; i++) {
        var r = list.method("get_Item").invoke(i);
        if (!r || r.isNull() || r.handle.toString() === mine) continue;
        out.push(r);
    }
    return out;
}
function rigPos(r) { var k = r.handle.toString(); return (fr.pos[k] || (fr.pos[k] = X(r.field("bodyTransform").value.method("get_position").invoke()))).slice(); }
function handState(left) { return G.player.method(left ? "get_LeftHand" : "get_RightHand").invoke(); }

// ------------------------------------------------------------------------------------------
// buttons
// ------------------------------------------------------------------------------------------
function spawnHoverboard() {
    G.player.method("set_isHoverAllowed").invoke(true);
    var m = cs().class("FreeHoverboardManager").method("get_instance").invoke();
    if (!m || m.isNull()) { notify("Hoverboard manager not loaded here"); return; }
    var at = add3(pos3(G.rightHand), [0, 0.1, 0]);
    m.method("SendDropBoardRPC").invoke(at, G.Quaternion.field("identityQuaternion").value, [0, 0, 0], [0, 0, 0], [1, 1, 1, 1], [1, 1, 1], 0);
}
var dayInt = 0;
function cycleTime() {
    dayInt = dayInt === 1 ? 4 : (dayInt === 4 ? 0 : 1);
    var m = cs().class("BetterDayNightManager").field("instance").value;
    m.method("SetOverrideIndex").invoke(dayInt);
    notify("Time: " + (dayInt === 1 ? "Dawn" : dayInt === 4 ? "Morning" : "Night"));
}
function megaBoard() {
    var go = gfind("Beach/Beach_Gameplay_V6/B_Divingboard_1/DivingBoard_board");
    if (!go || go.isNull()) { notify("Diving board not found, go to the beach"); return; }
    var so = getComp(go, cs().class("GorillaSurfaceOverride"));
    so.field("extraVelMaxMultiplier").value = 50;
    so.field("extraVelMultiplier").value = 50;
    notify("Mega diving board on");
}

// ---- cosmetics unlock (client side) ----
var unlockQ = null, unlockTotal = 0, lastReapply = 0, unlockOk = 0, unlockBad = [];
function cosmeticsCtrl() {
    var c = cs().class("GorillaNetworking.CosmeticsController").field("instance").value;
    return (c && !c.isNull()) ? c : null;
}
function startUnlock() {
    var ctrl = cosmeticsCtrl();
    if (!ctrl) { notify("Cosmetics not loaded yet, try in the lobby"); return; }
    var owned = opt(function () { return str(ctrl.field("concatStringCosmeticsAllowed").value); }, "");
    var list = ctrl.method("get_allCosmetics").invoke();
    var n = list.method("get_Count").invoke();
    unlockQ = [];
    for (var i = 0; i < n; i++) {
        var it = list.method("get_Item").invoke(i);
        var name = str(it.field("itemName").value);
        if (!name || name === "null" || name === "NOTHING") continue;
        if (owned && owned.indexOf(name) >= 0) continue;
        unlockQ.push(name);
    }
    unlockTotal = unlockQ.length; unlockOk = 0; unlockBad = [];
    allowNames = unlockQ.slice();
    notify("Unlocking " + unlockTotal + " cosmetics...");
}
function stepUnlock() {
    if (showPending && Date.now() > showAt) { var sp = showPending; showPending = null; showCosmetics(sp); }
    if (!unlockQ) return;
    var ctrl = cosmeticsCtrl();
    if (!ctrl) { unlockQ = null; return; }
    var n = Math.min(25, unlockQ.length);
    for (var i = 0; i < n; i++) {
        var id = unlockQ.shift();
        try { ctrl.method("UnlockItem").invoke(Il2Cpp.string(id), false); unlockOk++; }
        catch (e) { unlockBad.push(id); if (unlockBad.length <= 3) log("unlock: " + id + " failed (" + e + ")"); }
    }
    if (!unlockQ.length) {
        unlockQ = null;
        notify("Unlocked " + unlockOk + " of " + unlockTotal + (unlockBad.length ? " (" + unlockBad.length + " threw errors, skipped)" : ""), 6);
        if (unlockBad.length) log("unlock: " + unlockBad.length + " items threw, first ones: " + unlockBad.slice(0, 8).join(", "));
        safe("refresh wardrobes", function () { ctrl.method("RefreshWardrobesAfterUnlockChange").invoke(); });
        safe("update wardrobes", function () { ctrl.method("UpdateWardrobeModelsAndButtons").invoke(); });
        showPending = allowNames; showAt = Date.now() + 1500;
        notify("Cosmetics unlocked (only you can see them). re-equip anything that doesn't show");
    }
}
// the local rig only draws cosmetics it thinks you own, so after unlocking:
// 1) add every item to the rig's owned set, 2) make VRRig.IsItemAllowed say yes for the local rig only,
// 3) re-run the rig's cosmetic update so the worn set shows up.
var allowHook = null, allowNames = [], allowRigs = {};   // rig handle -> true: wears anything (you after unlock, plugin users)
function allowHookOn() {
    if (allowHook) return;
    var addr = cs().class("VRRig").method("IsItemAllowed").virtualAddress;
    allowHook = Interceptor.attach(addr, {
        onEnter: function (args) { this.ok = allowRigs[args[0].toString()] === true; },
        onLeave: function (ret) { if (this.ok) ret.replace(ptr(1)); },
    });
}
function allowHookOff() { if (allowHook) { try { allowHook.detach(); } catch (e) {} allowHook = null; } }
function showCosmetics(names) {
    allowRigs[G.localRig.handle.toString()] = true;
    safe("allow hook", allowHookOn);
    safe("owned set", function () {
        var set = G.localRig.field("_playerOwnedCosmetics").value;
        if (!set || set.isNull()) return;
        for (var i = 0; i < names.length; i++) { try { set.method("Add").invoke(Il2Cpp.string(names[i])); } catch (e) {} }
    });
}
var showPending = null, showAt = 0;
function needsReapply() {
    var ctrl = cosmeticsCtrl();
    if (!ctrl) return false;
    var all = ctrl.method("get_allCosmetics").invoke().method("get_Count").invoke();
    var have = ctrl.field("unlockedCosmetics").value.method("get_Count").invoke();
    return have < all;
}

// ------------------------------------------------------------------------------------------
// movement
// ------------------------------------------------------------------------------------------
var platL = null, platR = null, clipped = false, prevClipTrig = false;
var speedOn = false, velOn = false, armsOn = false, lastSize = 1, tapsOn = false, walkPos = null, walkNormal = null, frames = 0;
var PCOLORS = { Black: [0, 0, 0, 1], White: [9, 9, 9, 1], Red: [9, 0, 0, 1], Green: [0, 9, 0, 1], Blue: [0, 0, 9, 1], Yellow: [5, 5, 0, 1], Magenta: [9, 0.5, 9, 1] };

function makePlat(left) {
    var hf = handState(left).field("handFollower").value;
    var go = G.GameObject.method("CreatePrimitive").invoke(3);
    var t1 = tr(go);
    t1.method("set_position").invoke(add3(pos3(hf), [0, -0.05, 0]));
    t1.method("set_rotation").invoke(tr(hf).method("get_rotation").invoke());
    t1.method("set_localScale").invoke([0.03, 0.3, 0.3]);
    try { getComp(go, G.Renderer).method("get_material").invoke().method("set_color").invoke(PCOLORS[p.platColor] || PCOLORS.Black); } catch (e) {}
    return go;
}
function dropPlat(which) {
    if (which == "L" && platL) { G.UObject.method("Destroy", 1).invoke(platL); platL = null; }
    if (which == "R" && platR) { G.UObject.method("Destroy", 1).invoke(platR); platR = null; }
}
function setColliders(on) {
    var arr = findObjs(physics().class("UnityEngine.MeshCollider"));
    if (!arr) return;
    for (var i = 0; i < arr.length; i++) arr.get(i).method("set_enabled").invoke(on);
}

var handClip = false;
function movementStep(dt) {
    var pl = G.player;
    var spd = p.speed && (!p.gripSpeed || input.grip(1));
    if (spd || p.alwaysMax) {
        pl.field("maxJumpSpeed").value = spd ? p.maxJumpSpeed : G.base.maxJump;
        pl.method("set_jumpMultiplier").invoke(p.alwaysMax ? 99999 : (spd ? p.jumpMult : G.base.jump));
        speedOn = true;
    } else if (speedOn) {
        pl.field("maxJumpSpeed").value = G.base.maxJump;
        pl.method("set_jumpMultiplier").invoke(G.base.jump);
        speedOn = false;
    }
    if (p.noVelLimit) {
        pl.field("velocityLimit").value = G.base.velLimit * 4;
        pl.field("slideVelocityLimit").value = G.base.slideLimit * 4;
        velOn = true;
    } else if (velOn) {
        pl.field("velocityLimit").value = G.base.velLimit;
        pl.field("slideVelocityLimit").value = G.base.slideLimit;
        velOn = false;
    }
    if (p.fly && btnHeld(p.flyBtn)) {
        var fwd = p.handFly ? X(tr(G.rightHand).method("get_forward").invoke()) : X(tr(pl.field("headCollider").value).method("get_forward").invoke());
        if (p.flyStyle === "Teleport") {
            var t0 = tr(pl);
            t0.method("set_position").invoke(add3(pos3(pl), mul3(fwd, dt * p.flySpeed)));
            G.rb.method("set_velocity").invoke([0, 0, 0]);
        } else {
            // Seralyth SlingshotFly / ZeroGravitySlingshotFly: add velocity instead of moving the transform
            if (p.flyStyle === "Zero-G Slingshot") G.rb.method("AddForce", 2).invoke([0, 9.81, 0], 5);
            var cur0 = X(G.rb.method("get_velocity").invoke());
            G.rb.method("set_velocity").invoke(add3(cur0, mul3(fwd, dt * p.flySpeed * (p.flyStyle === "Slingshot" ? 2 : 1))));
        }
    }
    if (p.ironMonke) {
        if (input.grip(1)) {
            var r = X(handState(false).field("controllerTransform").value.method("get_right").invoke());
            G.rb.method("AddForce", 2).invoke(mul3(r, 15), 1);
        }
        if (input.grip(0)) {
            var l = X(handState(true).field("controllerTransform").value.method("get_right").invoke());
            G.rb.method("AddForce", 2).invoke(mul3(l, -15), 1);
        }
    }
    if (p.longArms) { var s = p.longArmSize; tr(pl).method("set_localScale").invoke([s, s, s]); armsOn = true; }
    else if (armsOn) { tr(pl).method("set_localScale").invoke([1, 1, 1]); armsOn = false; }

    if (p.platforms) {
        var pt = p.platTrigger;
        if (pt ? input.trigger(0) > 0.6 : input.grip(0)) { if (!platL) platL = makePlat(true); } else dropPlat("L");
        if (pt ? input.trigger(1) > 0.6 : input.grip(1)) { if (!platR) platR = makePlat(false); } else dropPlat("R");
    } else { dropPlat("L"); dropPlat("R"); }

    if (p.handNoclip) {
        handClip = true;
        // these fields vary by GT build: guard every write so a missing one can't abort the rest of movementStep.
        try { pl.field("leftHandHolding").value = true; pl.field("rightHandHolding").value = true; } catch (e) {}
        // verified in the dump: forcing hand-collision state off lets the hands pass through surfaces.
        try { pl.field("anyHandIsColliding").value = false; pl.field("anyHandWasColliding").value = false; } catch (e) {}
        try { pl.field("anyHandIsSticking").value = false; pl.field("anyHandWasSticking").value = false; } catch (e) {}
    } else if (handClip) {
        handClip = false;
        try { pl.field("leftHandHolding").value = false; pl.field("rightHandHolding").value = false; } catch (e) {}
    }

    if (p.noclip) {
        var tg = btnHeld(p.clipBtn);
        if (tg && !prevClipTrig) { setColliders(false); clipped = true; }
        if (!tg && prevClipTrig) { setColliders(true); clipped = false; }
        prevClipTrig = tg;
    } else if (clipped) { setColliders(true); clipped = false; }

    var up = [0, 1, 0];
    if (p.gravity == "Zero") G.rb.method("AddForce", 2).invoke(mul3(up, 9.81), 5);
    else if (p.gravity == "Low") G.rb.method("AddForce", 2).invoke(mul3(up, 6.66), 5);
    else if (p.gravity == "High") G.rb.method("AddForce", 2).invoke(mul3(up, -7.77), 5);
    else if (p.gravity == "Invert") G.rb.method("AddForce", 2).invoke(mul3(up, 19.62), 5);

    if (p.wallWalk) {
        if (pl.method("IsHandTouching").invoke(true) || pl.method("IsHandTouching").invoke(false)) {
            var ray = pl.field("lastHitInfoHand").value;
            walkPos = ray.method("get_point").invoke(); walkNormal = X(ray.method("get_normal").invoke());
        }
        if (walkPos && walkNormal && input.grip(1)) {
            G.rb.method("AddForce", 2).invoke(mul3(walkNormal, -9.81), 5);
            G.rb.method("AddForce", 2).invoke(mul3(up, 9.81), 5);
        }
    }
    if (p.funnyRun && btnHeld(p.funnyBtn)) {
        frames++;
        var hc = G.tagger.field("headCollider").value;
        var hp = pos3(hc);
        var f2 = X(tr(hc).method("get_forward").invoke());
        var rt = X(tr(hc).method("get_right").invoke());
        var rp = add3(add3(hp, mul3(f2, Math.cos(frames) / 10)), add3([0, -0.5 - Math.sin(frames) / 7, 0], mul3(rt, -0.05)));
        var lp = add3(add3(hp, mul3(f2, Math.cos(frames + 180) / 10)), add3([0, -0.5 - Math.sin(frames + 180) / 7, 0], mul3(rt, 0.05)));
        tr(G.rightHand).method("set_position").invoke(rp);
        tr(G.leftHand).method("set_position").invoke(lp);
    }
    if (p.spamTaps) { G.tagger.field("tapCoolDown").value = 0; tapsOn = true; }
    else if (tapsOn) { G.tagger.field("tapCoolDown").value = G.base.tapCool; tapsOn = false; }

    if (p.sizeOn) {
        if (Math.abs(p.size - lastSize) > 0.001) { pl.method("SetScaleMultiplier").invoke(p.size); lastSize = p.size; }
    } else if (lastSize !== 1) { pl.method("SetScaleMultiplier").invoke(1.0); lastSize = 1; }
}

var lastSnd = 0;
function soundStep(now) {
    if (p.hitSound === "Off" || !input.grip(1) || now - lastSnd < (p.hitNet ? 300 : 89)) return;
    lastSnd = now;
    var idx;
    if (p.hitSound === "Random") {
        var n = G.player.method("get_materialData").invoke().method("get_Count").invoke();
        idx = Math.floor(Math.random() * n);
    } else idx = SOUNDS[p.hitSound];
    if (p.hitNet) sendRPC("RPC_PlayHandTap", [{ i: idx }, { b: false }, { f: p.hitVol }]);
    else G.localRig.method("PlayHandTapLocal").invoke(idx, false, p.hitVol);
}

// ------------------------------------------------------------------------------------------
// rig
// ------------------------------------------------------------------------------------------
var prevGhost = false, headAng = 0, rigOff = false, rigModeOn = false, prevRigTrig = false, rigDelay = 0;
function headOffset() { return G.localRig.field("head").value.field("trackingRotationOffset").value; }
function setHead(x, y, z) { var o = headOffset(); if (x !== null) o.field("x").value = x; if (y !== null) o.field("y").value = y; if (z !== null) o.field("z").value = z; }

var headKey = "Normal", headWas = null;
// whole game upside down, with the game's own gravity zones: a zone pulls against its own up and turns the player to it,
// so one that's upside down makes the ceiling your floor and turns your view, hands and rig over
var flipOn = false, flipGo = null, flipZone = null;
function flipStep() {
    if (p.flipMe === flipOn) return;
    if (!p.flipMe) { flipOn = false; flipZone.method("RemoveTargetLocalPlayer", 0).invoke(); return; }
    if (!flipZone) {
        var K = cs().class("GorillaTag.Gravity.BasicGravityZone"), go = G.GameObject.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gt_flip"));
        G.UObject.method("DontDestroyOnLoad").invoke(go);
        tr(go).method("set_rotation").invoke(euler(179.5, 0, 0)); // before AddComponent: the zone reads its direction in Awake. not 180: an exact half turn has no way to turn
        flipGo = go;
        var z = go.method("AddComponent", 1).invoke(K.type.object);
        z.field("rotateTarget").value = true;
        z.field("m_authorityLevel").value = 1000; // wins over the map's own zones
        flipZone = z;
    }
    flipZone.method("AddTargetLocalPlayer", 0).invoke();
    flipOn = true;
}
function flipFree() {
    if (flipOn) { flipOn = false; flipZone.method("RemoveTargetLocalPlayer", 0).invoke(); }
    if (flipGo) G.UObject.method("Destroy", 1).invoke(flipGo);
    flipGo = flipZone = null;
}
function rigStep() {
    var b = input.secondary(1);
    if (p.ghost && b && !prevGhost) G.localRig.method("set_enabled").invoke(!G.localRig.method("get_enabled").invoke());
    if (p.invisible) {
        if (b && !prevGhost) G.localRig.method("set_enabled").invoke(!G.localRig.method("get_enabled").invoke());
        if (!G.localRig.method("get_enabled").invoke()) tr(G.localRig).method("set_position").invoke([0, -99999, 0]);
    }
    prevGhost = b;
    if (p.grabRig) {
        var gh = input.grip(1) ? G.rightHand : (input.grip(0) ? G.leftHand : null);
        if (gh) {
            G.localRig.method("set_enabled").invoke(false);
            tr(G.localRig).method("set_position").invoke(pos(gh));
            tr(G.localRig).method("set_rotation").invoke(tr(gh).method("get_rotation").invoke());
        } else G.localRig.method("set_enabled").invoke(true);
    }
    // a head mod only turns some axes: put the head back whenever it's switched, or the old turn stays
    var hk = p.head + (p.spaz ? " spaz" : "");
    if (hk !== headKey) {
        if (headWas) setHead(headWas[0], headWas[1], headWas[2]); else headWas = X(headOffset());
        headKey = hk;
    }
    if (p.spaz) setHead(Math.random() * 360, Math.random() * 360, Math.random() * 360);
    switch (p.head) {
        case "Spin X": headAng += 15; setHead(headAng, null, null); break;
        case "Spin Y": headAng += 15; setHead(null, headAng, null); break;
        case "Spin Z": headAng += 15; setHead(null, null, headAng); break;
        case "Upside Down": setHead(null, null, 180); break;
        case "Broken Neck": setHead(null, null, 90); break;
        case "Backwards": setHead(null, 180, null); break;
        case "Sideways": setHead(null, 90, null); break;
        case "Head Bang": {
            var nowB = Date.now();
            if (nowB > (port.bangAt || 0)) { setHead(50, null, null); port.bangAt = nowB + 60000 / Math.max(1, p.bangBpm); }
            else setHead(headOffset().field("x").value * 0.9, null, null);
            break;
        }
    }
}
function rigModeStep(now, dt) {
    var m = p.rigMode;
    if (m === "Normal") {
        if (rigModeOn) { G.localRig.method("set_enabled").invoke(true); rigModeOn = false; rigOff = false; }
        return;
    }
    rigModeOn = true;
    var tg = btnHeld(p.rigBtn);
    if (tg && !prevRigTrig && now - rigDelay > 300) { rigDelay = now; rigOff = !rigOff; }
    prevRigTrig = tg;
    G.localRig.method("set_enabled").invoke(!rigOff);
    var rt = tr(G.localRig);
    var bc = tr(G.tagger.field("bodyCollider").value);
    if (m === "Freeze") {
        rt.method("set_position").invoke(add3(X(bc.method("get_position").invoke()), [0, 0.1, 0]));
        rt.method("set_rotation").invoke(bc.method("get_rotation").invoke());
    } else if (m === "Upside Down" && rigOff) {
        rt.method("set_position").invoke(bc.method("get_position").invoke());
        rt.method("set_rotation").invoke(qmul(bc.method("get_rotation").invoke(), euler(180, 180, 0)));
    } else if (RIG_POSES[m]) {
        if (rigOff) rigPose(m, now, dt);
        else { port.ghost = null; port.stillPos = null; }
    } else if (m === "T-Pose" && rigOff) {
        var rp = X(rt.method("get_position").invoke());
        var right = X(rt.method("get_right").invoke());
        var base = rt.method("get_rotation").invoke();
        var lh = G.localRig.field("leftHand").value.field("rigTarget").value;
        var rh = G.localRig.field("rightHand").value.field("rigTarget").value;
        var hd = G.localRig.field("head").value.field("rigTarget").value;
        lh.method("set_position").invoke(add3(rp, mul3(right, -1)));
        rh.method("set_position").invoke(add3(rp, right));
        hd.method("set_rotation").invoke(base);
        lh.method("set_rotation").invoke(qmul(qmul(base, euler(0, -1, 0)), euler(0, 0, 80)));
        rh.method("set_rotation").invoke(qmul(qmul(base, euler(0, 1, 0)), euler(0, 0, -80)));
    }
}

// ------------------------------------------------------------------------------------------
// player body + board
// ------------------------------------------------------------------------------------------
var lastBody = "Default", matAt = 0, rgbAt = 0, matWasOn = false, lastBoardSpeed = "Normal", strobeAt = 0, strobeI = 0;
var BODY = { "Default": 0, "No Head": 1, "Skeleton": 2, "Invisible": -1 };
var BOARD = { "Normal": [0.1, 1, 10, 0.2], "Fast": [5, 0, 999, 1], "Slow": [0.025, 3, 3.5, 0.1] };
function bodyRenderer() { return getComp(G.localRig.method("get_gameObject").invoke(), cs().class("GorillaBodyRenderer")); }

function playerStep(now) {
    if (p.body !== lastBody) {
        var gbr = bodyRenderer();
        gbr.method("SetCosmeticBodyType").invoke(BODY[p.body]);
        if (p.body === "Default") gbr.method("SetMaterialIndex").invoke(0);
        lastBody = p.body;
    }
    if (p.matRandom) {
        matWasOn = true;
        if (now - matAt > 89) {
            matAt = now;
            var n = G.localRig.field("materialsToChangeTo").value.length;
            bodyRenderer().method("SetMaterialIndex").invoke(Math.floor(Math.random() * n));
        }
    } else if (matWasOn) { bodyRenderer().method("SetMaterialIndex").invoke(0); matWasOn = false; }
    if (p.rgbBody && now - rgbAt > 100) {
        rgbAt = now;
        var c = hsv((now / 6000) % 1);
        G.tagger.method("UpdateColor").invoke(c[0], c[1], c[2]);
        G.localRig.method("InitializeNoobMaterialLocal").invoke(c[0], c[1], c[2]);
    }
}
function boardStep(now) {
    if (p.boardSpeed !== lastBoardSpeed) {
        var v = BOARD[p.boardSpeed];
        G.player.field("hoverboardPaddleBoostMultiplier").value = v[0];
        G.player.field("hoverboardBoostGracePeriod").value = v[1];
        G.player.field("hoverboardPaddleBoostMax").value = v[2];
        G.player.field("hoverTiltAdjustsForwardFactor").value = v[3];
        lastBoardSpeed = p.boardSpeed;
    }
    if (p.boardColor === "Normal") return;
    var hv = G.localRig.field("hoverboardVisual").value;
    if (!hv || hv.isNull() || !hv.method("get_IsHeld").invoke()) return;
    var col;
    if (p.boardColor === "RGB") { var c = hsv((now / 3000) % 1); col = [c[0], c[1], c[2], 1]; }
    else {
        if (now - strobeAt > 100) { strobeAt = now; strobeI = (strobeI + 1) % 3; }
        col = [[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]][strobeI];
    }
    hv.method("SetIsHeld").invoke(hv.method("get_IsLeftHanded").invoke(), hv.method("get_NominalLocalPosition").invoke(), hv.method("get_NominalLocalRotation").invoke(), col, 0);
}

// ------------------------------------------------------------------------------------------
// esp
// ------------------------------------------------------------------------------------------
var espMats = null, espBoxPool = [], espLinePool = [], chamsOrig = {}, guiShader = null;
function setMatInt(m, Mat, name, val) {
    pickM(m, Mat, "SetInt", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val);
}
function overlayMat(c) {
    var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader");
    // Classic = the original look (Hidden/Internal-Colored). Text Shader = GUI/Text Shader, flatter but always see-through.
    var names = p.espRenderer === "Text Shader"
        ? ["GUI/Text Shader", "Hidden/Internal-Colored", "Particles/Standard Unlit", "Sprites/Default"]
        : ["Hidden/Internal-Colored", "Particles/Standard Unlit", "Universal Render Pipeline/Unlit", "Sprites/Default", "GUI/Text Shader"];
    for (var i = 0; i < names.length; i++) {
        try {
            var sh = Sh.method("Find").invoke(Il2Cpp.string(names[i]));
            if (!sh || sh.isNull()) continue;
            var m = Mat.alloc();
            pickM(m, Mat, ".ctor", 1, function (ps) { return ps[0].type.name === "UnityEngine.Shader"; }).invoke(sh);
            if (names[i] !== "GUI/Text Shader") {
                var hasZ = !!pickM(m, Mat, "HasProperty", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_ZTest"));
                if (!hasZ) continue;
                var kv = [["_ZTest", 8], ["_ZWrite", 0], ["_Cull", 0], ["_SrcBlend", 5], ["_DstBlend", 10]];
                for (var k = 0; k < kv.length; k++) { try { setMatInt(m, Mat, kv[k][0], kv[k][1]); } catch (e) {} }
            }
            m.method("set_color").invoke(c);
            try { m.method("set_renderQueue").invoke(4000); } catch (e) {}
            return m;
        } catch (e) {}
    }
    return null;
}
var espMatKey = "", espMatAt = 0;
function palCol(name, a) { var c = name === "Rainbow" ? hsv(Date.now() / 4000 % 1) : ESP_PAL[name] || ESP_PAL.Cyan; return [c[0], c[1], c[2], a]; }
function espInit() {
    var key = p.espColor + "|" + p.espInfColor + "|" + p.espAlpha + "|" + p.espRenderer;
    var now = Date.now();
    if (espMats && key === espMatKey) { espRainbow(now); return; }
    if (espMats && now - espMatAt < 400) return;
    espMatAt = now; espMatKey = key;
    espMats = {
        boxNormal: overlayMat(palCol(p.espColor, p.espAlpha)),
        boxInfected: overlayMat(palCol(p.espInfColor, p.espAlpha)),
        lineNormal: overlayMat(palCol(p.espColor, 0.85)),
        lineInfected: overlayMat(palCol(p.espInfColor, 0.85)),
        softNormal: overlayMat(palCol(p.espColor, 0.6)),
        softInfected: overlayMat(palCol(p.espInfColor, 0.6)),
    };
    if (!espMats.boxNormal) log("esp: no through-wall shader found, esp will be depth tested");
}
var rainbowAt = 0;
function espRainbow(now) {
    if (now - rainbowAt < 50) return;
    rainbowAt = now;
    [["Normal", p.espColor], ["Infected", p.espInfColor]].forEach(function (c) {
        if (c[1] !== "Rainbow") return;
        for (var k in ESP_KIND) { var m = espMats[k + c[0]]; if (m) m.method("set_color").invoke(palCol(c[1], ESP_KIND[k] || p.espAlpha)); }
    });
}
function mkEspObj(mat, kind) {
    var go = G.GameObject.method("CreatePrimitive").invoke(kind === undefined ? 3 : kind);
    try { if (G.Collider) { var col = getComp(go, G.Collider); if (col) G.UObject.method("Destroy", 1).invoke(col); } } catch (e) {}
    if (mat) { try { getComp(go, G.Renderer).method("set_sharedMaterial").invoke(mat); } catch (e) {} }
    return { go: go, mat: mat, t: keep(go) && keep(tr(go)) };
}
// tells the GC that JS still uses o. shortcut: never let go again, a few bytes per drawn object; free it if objects ever get made all the time
var keepFn = null;
function keep(o) {
    try { keepFn = keepFn || new NativeFunction(Il2Cpp.exports.gcHandleNew, "pointer", ["pointer", "bool"]); keepFn(o.handle, 0); return o; } catch (e) { return null; }
}
function setActive(o, on) { if (o.on === on) return; o.go.method("SetActive", 1).invoke(on); o.on = on; }
// LookRotation in JS: as [x, y, z, w]
function lookQ(d) {
    var y = Math.atan2(d[0], d[2]) / 2, x = -Math.atan2(d[1], Math.hypot(d[0], d[2])) / 2;
    return [Math.cos(y) * Math.sin(x), Math.sin(y) * Math.cos(x), -Math.sin(y) * Math.sin(x), Math.cos(y) * Math.cos(x)];
}
// moves a drawn object, only sending what changed: somebody standing still costs nothing
function near(a, b, by) { if (!a) return false; for (var i = 0; i < b.length; i++) if (Math.abs(a[i] - b[i]) > by) return false; return true; }
function place(o, at, rot, size) {
    var t = o.t || tr(o.go);
    if (!near(o.at, at, 0.002) || (rot && !near(o.rot, rot, 0.002))) {
        if (rot) t.method("SetPositionAndRotation", 2).invoke(at, rot); else t.method("set_position").invoke(at);
        o.at = at.slice(); o.rot = rot;
    }
    if (size && !near(o.size, size, 0.001)) { t.method("set_localScale").invoke(size); o.size = size.slice(); }
}
function setLine(l, from, to) {
    var d = sub3(to, from), len = len3(d);
    place(l, add3(from, mul3(d, 0.5)), len > 0.01 ? lookQ(d) : null, [0.012, 0.012, len]);
}
var SHAPES = { "Cuboid": [3, [0.5, 0.9, 0.5]], "Cube": [3, [0.45, 0.45, 0.45]], "Sphere": [0, [0.5, 0.5, 0.5]], "Capsule": [1, [0.5, 0.45, 0.5]] };
var lastShape = "Cuboid";
function espClearBoxes() {
    for (var i = 0; i < espBoxPool.length; i++) { try { if (espBoxPool[i]) G.UObject.method("Destroy", 1).invoke(espBoxPool[i].go); } catch (e) {} }
    espBoxPool = [];
}
var espHeadPool = [], espSkelPool = [];
function espMatFor(o, mat) {
    if (mat && o.mat !== mat) { try { getComp(o.go, G.Renderer).method("set_sharedMaterial").invoke(mat); o.mat = mat; } catch (e) {} }
}
function rigPart(r, name) { return X(r.field(name).value.field("rigTarget").value.method("get_position").invoke()); }
var ESP_MAX = 20;
function espStep() {
    espInit();
    if (p.espShape !== lastShape) { espClearBoxes(); lastShape = p.espShape; }
    var any = p.espBoxes || p.espLines || p.espHeads || p.espSkeleton;
    var rigs = any ? otherRigs() : [];
    var ctx = rigs.length ? espCtx() : null;
    var from = p.espLines && rigs.length ? pos3(G.rightHand) : null;
    var nearest = -1;
    if (p.espLines && p.espNearest && rigs.length) {
        var head = myHead(), bd = Infinity;
        for (var j = 0; j < rigs.length && j < ESP_MAX; j++) { var dd = len3(sub3(espPos(rigs[j]), head)); if (dd < bd) { bd = dd; nearest = j; } }
    }
    var sh = SHAPES[p.espShape] || SHAPES.Cuboid;
    for (var i = 0; i < ESP_MAX; i++) {
        var r = rigs[i];
        if (!r && !espBoxPool[i] && !espLinePool[i] && !espHeadPool[i] && !espSkelPool[i * 3]) continue;
        var es = r ? espShow(r, ctx) : { show: false, inf: false };
        var inf = es.inf, show = es.show;
        var bpos = show ? espPos(r) : null;

        if (p.espBoxes && show) {
            var mat = espMat("box", es);
            if (!espBoxPool[i]) espBoxPool[i] = mkEspObj(mat, sh[0]);
            var b = espBoxPool[i];
            if (mat) espMatFor(b, mat);
            else { try { getComp(b.go, G.Renderer).method("get_material").invoke().method("set_color").invoke(espColOf(es, 1)); } catch (e) {} }
            place(b, bpos, null, sh[1]);
            setActive(b, true);
        } else if (espBoxPool[i]) setActive(espBoxPool[i], false);

        if (p.espLines && show && (!p.espNearest || i === nearest)) {
            var lmat = espMat("line", es);
            if (!espLinePool[i]) espLinePool[i] = mkEspObj(lmat);
            var l = espLinePool[i];
            espMatFor(l, lmat);
            setLine(l, from, bpos);
            setActive(l, true);
        } else if (espLinePool[i]) setActive(espLinePool[i], false);

        var smat = espMat("soft", es);
        if (p.espHeads && show) {
            if (!espHeadPool[i]) espHeadPool[i] = mkEspObj(smat, 0);
            var h = espHeadPool[i];
            espMatFor(h, smat);
            place(h, espPos(r, "head"), null, [0.2, 0.2, 0.2]);
            setActive(h, true);
        } else if (espHeadPool[i]) setActive(espHeadPool[i], false);

        for (var s2 = 0; s2 < 3; s2++) {
            var si = i * 3 + s2;
            if (p.espSkeleton && show) {
                if (!espSkelPool[si]) espSkelPool[si] = mkEspObj(smat);
                var sk = espSkelPool[si];
                espMatFor(sk, smat);
                var a = s2 === 0 ? espPos(r, "head") : bpos;
                var z = s2 === 0 ? bpos : espPos(r, s2 === 1 ? "leftHand" : "rightHand");
                setLine(sk, a, z);
                setActive(sk, true);
            } else if (espSkelPool[si]) setActive(espSkelPool[si], false);
        }
    }
}
function espClear() {
    var pools = [espBoxPool, espLinePool, espHeadPool, espSkelPool];
    for (var a = 0; a < pools.length; a++) {
        for (var i = 0; i < pools[a].length; i++) { try { if (pools[a][i]) G.UObject.method("Destroy", 1).invoke(pools[a][i].go); } catch (e) {} }
    }
    espBoxPool = []; espLinePool = []; espHeadPool = []; espSkelPool = [];
}
function chamsRestore() {
    for (var k in chamsOrig) { try { chamsOrig[k].mat.method("set_shader").invoke(chamsOrig[k].shader); } catch (e) {} }
    chamsOrig = {};
}
// ---- offscreen arrows: a ring of arrows in front of your eyes, each pointing at a player you can't see right now ----
var arrows = { list: [], cam: null, at: 0 };
// x / y / z = where the player is from your head (right, up, forward). the angle on the ring, or null when they're in view
function arrowAngle(x, y, z) {
    if (z > 0 && Math.abs(x) < z && Math.abs(y) < z * 0.9) return null;
    return Math.hypot(x, y) < 0.05 ? -Math.PI / 2 : Math.atan2(y, x);
}
function mkArrow(mat) {
    var go = newGO("GTArrow"), a = { go: go, t: keep(go) && keep(tr(go)), parts: [] };
    tr(go).method("SetParent", 2).invoke(arrows.cam, false);
    [1, -1].forEach(function (side) {   // two bars that meet in a tip on the right
        var b = mkEspObj(mat), bt = tr(b.go);
        bt.method("SetParent", 2).invoke(tr(go), false);
        bt.method("set_localPosition").invoke([-0.014, side * 0.014, 0]);
        bt.method("set_localRotation").invoke(euler(0, 0, -45 * side));
        bt.method("set_localScale").invoke([0.046, 0.009, 0.002]);
        a.parts.push(b);
    });
    return a;
}
function arrowsClear() { arrows.list.forEach(function (a) { destroyNow(a.go); }); arrows.list = []; arrows.cam = null; }
function arrowStep(now) {
    if (!p.espArrows) { if (arrows.list.length) arrowsClear(); return; }
    var rigs = otherRigs(), n = 0;
    if (now - arrows.at > 1000) {   // the game can swap its camera
        arrows.at = now;
        var c = core().class("UnityEngine.Camera").method("get_main").invoke(), ct = c && !c.isNull() ? tr(c) : null;
        if (!ct || !arrows.cam || !ct.handle.equals(arrows.cam.handle)) { arrowsClear(); arrows.cam = ct && keep(ct); }
    }
    if (!arrows.cam) return;
    if (rigs.length) {
        espInit();
        var ctx = espCtx(), eye = X(arrows.cam.method("get_position").invoke()), f = fwdOf(arrows.cam), u = upOf(arrows.cam), rt = cross3(u, f);
        rigs.forEach(function (r) {
            var es = espShow(r, ctx);
            if (!es.show) return;
            var d = sub3(espPos(r), eye), ang = arrowAngle(dot3(d, rt), dot3(d, u), dot3(d, f));
            if (ang === null) return;
            var mat = espMat("line", es), a = arrows.list[n] || (arrows.list[n] = mkArrow(mat)), size = clamp(1.4 - len3(d) / 50, 0.6, 1.4);   // closer = bigger
            n++;
            a.parts.forEach(function (b) { espMatFor(b, mat); });
            if (!(Math.abs(a.ang - ang) < 0.01)) {   // it hangs on the camera, so it only moves when the direction changes
                a.ang = ang;
                (a.t || tr(a.go)).method("set_localPosition").invoke([Math.cos(ang) * 0.25, Math.sin(ang) * 0.19, 0.5]);
                (a.t || tr(a.go)).method("set_localRotation").invoke([0, 0, Math.sin(ang / 2), Math.cos(ang / 2)]);
            }
            if (!(Math.abs(a.size - size) < 0.05)) { a.size = size; (a.t || tr(a.go)).method("set_localScale").invoke([size, size, size]); }
            setActive(a, true);
        });
    }
    for (; n < arrows.list.length; n++) setActive(arrows.list[n], false);
}
var chamsAt = 0;
function chamsStep() {
    if (!p.chams) { chamsRestore(); return; }
    if (Date.now() - chamsAt < 100) return;
    chamsAt = Date.now();
    if (!guiShader) guiShader = core().class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("GUI/Text Shader"));
    var rigs = otherRigs();
    var ctx = rigs.length ? espCtx() : null;
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i], key = r.handle.toString();
        var mat = r.field("mainSkin").value.method("get_material").invoke();
        if (!chamsOrig[key]) chamsOrig[key] = { mat: mat, shader: mat.method("get_shader").invoke() };
        mat.method("set_shader").invoke(guiShader);
        var col = espColOf({ inf: !!ctx.tag && isInfected(ctx.tag, rigNet(r)), role: modeRole(r, ctx) }, 0.9);
        mat.method("set_color").invoke(col);
    }
}

// ------------------------------------------------------------------------------------------
// tag
// ------------------------------------------------------------------------------------------
// guns draw through the menu's shared gun (plugin.gun, look in Settings > Gun); it hides itself on frames nobody draws
var GUN = plugin.gun || { draw: function () {}, fired: function () {} }, gunTold = false;
if (!GUN.step) GUN.step = function (t) { if (t && !gunTold) { gunTold = true; notify("player guns need menu v1.12 or newer, update the menu", 6); } return null; };
// aim like the menu's laser: straight out of the controller. the game's own hand sits and points a bit off from it
function gunHand() { return (GUN.aim && GUN.aim(0.01)) || { from: pos3(G.rightHand), dir: fwdOf(tr(G.rightHand)) }; }
var lastGunWarn = 0, gunRigMoved = false;
var auraAt = 0, auraHit = {}, selfMoved = false, reachOn = false, coolOn = false;

function gunRigBack() { if (gunRigMoved) { G.localRig.method("set_enabled").invoke(true); gunRigMoved = false; } }
// one lock for every gun that aims at players: trigger locks on and the line stays on them, wherever you aim, until you let go
var lk = null;
function lockStep() {
    lk = null;
    var others = p.playerGun !== "Off" || p.rockGun || p.reviveGun;
    if (!(p.tagGun || others) || !input.grip(1)) { GUN.step(null); return; }
    var rigs = otherRigs(), mgr = p.tagGun && !others ? tagManager() : null;
    // tag gun alone: people who are it already aren't worth a lock, so after a tag it moves on to the next one
    if (mgr && isInfected(mgr, localNet())) rigs = rigs.filter(function (r) { var n = rigNet(r); return n && !n.isNull() && !isInfected(mgr, n); });
    lk = GUN.step(rigs.map(function (r) { return { id: r.handle.toString(), pos: rigPos(r), rig: r }; }), function () {
        var h = gunHand();
        return { from: h.from, dir: h.dir, to: rayPoint(h) || add3(h.from, mul3(h.dir, 30)), assist: 20 };   // degrees; the menu's own 4 is too tight for players who move
    });
}
// for the log: how far off the line the closest player was when the trigger missed everybody
function missText() {
    var d = norm3(sub3(lk.aim, lk.from)), off = otherRigs().map(function (r) { return Math.acos(Math.max(-1, Math.min(1, dot3(d, norm3(sub3(rigPos(r), lk.from)))))) * 180 / Math.PI; });
    return "tag gun: nobody near the line, " + off.length + " players, closest " + (off.length ? Math.round(Math.min.apply(null, off)) + " degrees off" : "none");
}
// the host only counts a tag while it sees you within 6 m of the target (disassembled 1.1.155), and your moved rig takes a moment to
// arrive there. so: ride over first, report after that, and stay until it counted, even when the trigger was only tapped
var tagJob = null, tagSkip = {}, tagAllAt = 0;
// tag everyone: the next player who isn't it yet. someone the host wouldn't count gets a break of 5 s
function nextTag(now) {
    if (!p.tagAll || now < tagAllAt) return null;
    tagAllAt = now + 100;
    var mgr = tagManager();
    if (!mgr || !isInfected(mgr, localNet())) return null;
    var r = otherRigs().filter(function (r) { var n = rigNet(r); return n && !n.isNull() && !isInfected(mgr, n) && !(tagSkip[r.handle.toString()] > now); })[0];
    return r ? { id: r.handle.toString(), at: now + 250, until: now + 2000, sent: 0 } : null;
}
function gunStep(now) {
    if (!p.tagGun && !p.tagAll) { tagJob = null; gunRigBack(); return; }
    if (lk && lk.locked) {
        var id = lk.hit.rig.handle.toString();
        if (!tagJob || tagJob.id !== id) tagJob = { id: id, at: now + 250, until: 0, sent: 0 };
        tagJob.until = now + 2000;
    }
    if (lk && lk.pulled && !lk.locked) log(missText());
    if (!tagJob) tagJob = nextTag(now);
    if (!tagJob) { gunRigBack(); return; }
    var rig = otherRigs().filter(function (r) { return r.handle.toString() === tagJob.id; })[0], net = rig && rigNet(rig);
    var gone = !net || net.isNull(), mgr = tagManager(), done = !gone && !!mgr && isInfected(mgr, net), no = null;
    if (!gone && !done) no = !mgr ? (activeMode().hunt ? null : "This game mode has no tagging") : isInfected(mgr, localNet()) ? null : "You're not infected, you can't tag";
    if (gone || done || no || now > tagJob.until) {
        if (no && now - lastGunWarn > 2500) { lastGunWarn = now; notify(no); log("tag gun: " + no); }
        if (!no && tagJob.sent) log("tag gun: " + (done ? "tagged after " : gone ? "they left after " : "the host never counted it, ") + tagJob.sent + " tries");
        if (!gone && !done) tagSkip[tagJob.id] = now + 5000;
        tagJob = nextTag(now);
        if (!tagJob) gunRigBack();
        return;
    }
    G.localRig.method("set_enabled").invoke(false);
    tr(G.localRig).method("set_position").invoke(rigPos(rig));
    gunRigMoved = true;
    if (now >= tagJob.at) { tagJob.at = now + 200; tagJob.sent++; reportTag(net, 1); GUN.fired(); }
}
function gunClear() {
    tagJob = null;
    try { gunRigBack(); } catch (e) {}
}

function tagStep(now) {
    if (p.tagReach) { G.tagger.field("maxTagDistance").value = p.tagReachDist; reachOn = true; }
    else if (reachOn) { G.tagger.field("maxTagDistance").value = G.base.tagDist; reachOn = false; }
    if (p.noCooldown) { G.tagger.field("tagCooldown").value = 0; coolOn = true; }
    else if (coolOn) { G.tagger.field("tagCooldown").value = G.base.tagCool; coolOn = false; }

    if (p.tagAura && now - auraAt > 250) {
        auraAt = now;
        var mgr = tagManager();
        if (!mgr) return;
        if (!isInfected(mgr, localNet())) return;
        var mine = rigPos(G.localRig);
        var rigs = otherRigs();
        for (var i = 0; i < rigs.length; i++) {
            var net = rigNet(rigs[i]);
            if (!net || net.isNull() || isInfected(mgr, net)) continue;
            if (len3(sub3(rigPos(rigs[i]), mine)) > p.auraRange) continue;
            if (p.auraInView && dot3(norm3(sub3(rigPos(rigs[i]), pos3(G.tagger.field("headCollider").value))), X(tr(G.tagger.field("headCollider").value).method("get_forward").invoke())) < 0.2) continue;
            var key = String(net.method("get_ActorNumber").invoke());
            if (auraHit[key] && now - auraHit[key] < 1200) continue;
            auraHit[key] = now;
            reportTag(net, 4);
        }
    }
}
function tagSelfStep() {
    if (!p.tagSelf) { if (selfMoved) { G.localRig.method("set_enabled").invoke(true); selfMoved = false; } return; }
    var mgr = tagManager();
    if (!mgr) return;
    var me = localNet();
    if (btnHeld(p.selfBtn) && !isInfected(mgr, me)) {
        var rigs = otherRigs();
        for (var i = 0; i < rigs.length; i++) {
            var net = rigNet(rigs[i]);
            if (!net || net.isNull() || !isInfected(mgr, net)) continue;
            G.localRig.method("set_enabled").invoke(false);
            tr(G.localRig).method("set_position").invoke(rigPos(rigs[i]));
            selfMoved = true;
            reportTag(me, 4);
            break;
        }
    } else if (selfMoved) { G.localRig.method("set_enabled").invoke(true); selfMoved = false; }
}

// ------------------------------------------------------------------------------------------
// projectiles (client side, pooled prefabs)
// ------------------------------------------------------------------------------------------
var projCache = {}, lastProj = 0;
// mod-user sync: a custom Photon event other copies of this plugin turn into the same local projectile
var PROJ_EV = 171, ps = { ro: null, so: null, q: [], win: 0, n: 0, got: {}, sentLog: false };
function objPools() { return cs().class("ObjectPools").field("instance").value; }
function spawnProj(def) {
    var pf = poolPrefab(def.n);
    if (!pf) throw new Error("pool prefab not found: " + def.n + " (not in the scene or the object pools)");
    var inst = pickM(objPools(), cs().class("ObjectPools"), "Instantiate", 2, function (ps) { return ps[0].type.name === "UnityEngine.GameObject"; });
    var go = inst.invoke(pf, true);
    if (!go || go.isNull()) throw new Error("pool returned nothing");
    var sc = Math.abs(X(tr(go).method("get_lossyScale").invoke())[0]);
    tr(go).method("set_localScale").invoke([sc, sc, sc]);
    var cls = cs().class({ sling: "SlingshotProjectile", plane: "PaperPlaneProjectile", crack: "GorillaTag.Shared.Scripts.FirecrackerProjectile", sticky: "StickyProjectile" }[def.k]);
    // some prefabs keep the projectile script on a child
    var comp = getComp(go, cls) || opt(function () { return go.method("GetComponentInChildren", 2).invoke(cls.type.object, true); }, null);
    if (!comp || comp.isNull()) throw new Error(def.n + " has no " + cls.name + " component");
    return { go: go, comp: comp };
}
var projOld = [], projHeld = null;
function fireProj(def, at, vel, owner) {
    var o = spawnProj(def), go = o.go, comp = o.comp, rot = lookRot(vel);
    if (def.k === "sling") comp.method("Launch").invoke(at, vel, owner || localNet(), false, false, -1, 1.0, true, def.c);
    else if (def.k === "plane") comp.method("Launch").invoke(at, rot, vel);
    else comp.method("Launch").invoke(at, rot, vel, 0.0, G.localRig, 0);
    if (def.k === "crack") projOld.push({ go: go, at: Date.now() + 3000 });   // nothing else puts these back in their pool
}
function projBack(go) {
    if (alive(go) && go.method("get_activeSelf").invoke()) objPools().method("Destroy").invoke(go);
}
// a pooled projectile frozen in your hand, only you see it. launching puts it back and fires a fresh one
function projHold(name) {
    if (projHeld && (projHeld.name !== name || !alive(projHeld.go) || !projHeld.go.method("get_activeSelf").invoke())) projDrop();
    if (!projHeld) {
        var def = PROJ[name], o = spawnProj(def), rb = getComp(o.go, physics().class("UnityEngine.Rigidbody"));
        projHeld = { name: name, go: o.go, comp: def.k === "sticky" ? null : o.comp, rb: rb };   // a sticky one hides itself when its script is off
        if (rb) { projHeld.kin = rb.method("get_isKinematic").invoke(); rb.method("set_isKinematic").invoke(true); rb.method("set_detectCollisions").invoke(false); }
        if (projHeld.comp) projHeld.comp.method("set_enabled").invoke(false);
    }
    var ht = tr(G.rightHand), d = fwdOf(ht), t = tr(projHeld.go);
    t.method("set_position").invoke(add3(pos3(G.rightHand), mul3(d, 0.1)));
    t.method("set_rotation").invoke(lookRot(d));
}
function projDrop() {
    var h = projHeld; projHeld = null;
    if (!h || !alive(h.go)) return;
    if (h.rb) { h.rb.method("set_isKinematic").invoke(h.kin); h.rb.method("set_detectCollisions").invoke(true); }
    if (h.comp) h.comp.method("set_enabled").invoke(true);
    projBack(h.go);
}
function projStep(now) {
    while (projOld.length && now > projOld[0].at) projBack(projOld.shift().go);
    var ready = p.projType !== "Off" && now - lastProj >= p.projRate * 1000, fire = ready && bindDown(p.projBtn);
    if (!fire) {
        if (ready && gripHolds(p.projBtn)) safe("projectile hold " + p.projType, function () {
            try { projHold(p.projType); } catch (e) { lastProj = now + 1000; throw e; }   // not a full pool search every frame
        });
        else projDrop();
        return;
    }
    projDrop();
    lastProj = now;
    // same as the copies plugin: out of the hand's forward, starting a bit in front of it
    var d = fwdOf(tr(G.rightHand)), at = add3(pos3(G.rightHand), mul3(d, 0.2)), vel = mul3(d, p.projSpeed);
    var def = PROJ[p.projType];
    safe("projectile " + p.projType, function () { fireProj(def, at, vel); });
    if (p.projSync) safe("projectile send", function () { projSend(p.projType, at, vel); });
}
// a string event to the other players in the room; only copies of this plugin read it
function modRaise(code, text, reliable) {
    if (!opt(function () { return !!netSys().method("get_InRoom").invoke(); }, false)) return false;
    var m = photonNet().method("RaiseEvent", 4);
    if (!ps.ro) {
        var SO = m.parameters[3].type.class;
        ps.ro = m.parameters[2].type.class.new(); ps.ro.ref(true);
        ps.so = SO.field("SendUnreliable").value; ps.rel = SO.field("SendReliable").value;
    }
    var ok = m.invoke(code, Il2Cpp.string(text), ps.ro, reliable ? ps.rel : ps.so);
    if (ok === false) throw new Error("PhotonNetwork.RaiseEvent returned false (event " + code + ")");
    return true;
}
function evText(ev) {
    var o = ev.method("get_CustomData").invoke();
    return (o && !o.isNull() && o.class.type.name === "System.String") ? new Il2Cpp.String(o.handle).content : null;
}
function projSend(name, at, vel) {
    var r = function (v) { return Math.round(v * 1000) / 1000; };
    if (modRaise(PROJ_EV, "gtp1|" + name + "|" + at.map(r).join(",") + "|" + vel.map(r).join(",")) && !ps.sentLog) { ps.sentLog = true; log("projectile sync: sending shots to plugin users"); }
}

// ---- cosmetics for plugin users: send what you wear every few seconds, put what they wear on their rig ----
var COS_EV = 172, cz = { sentAt: 0, q: {}, applied: {}, got: {}, sent: false };
function wornNames(rig) { return setNames(rig.field("cosmeticSet").value); }
function setNames(set) {
    var items = set.field("items").value, out = [];
    for (var i = 0; i < items.length; i++) {
        var nm = opt(function () { return str(items.get(i).field("itemName").value); }, "");
        if (nm && nm !== "null" && nm !== "NOTHING") out.push(nm);
    }
    return out;
}
function cosRecv(ev, sender) {
    var t = evText(ev);
    if (!t || t.length > 4000 || t.indexOf("gtc1|") !== 0) return;
    var names = t.slice(5).split(",").filter(function (n) { return /^[A-Za-z0-9._ -]{1,40}$/.test(n); }).slice(0, 64);
    if (!cz.got[sender]) { cz.got[sender] = 1; log("cosmetics sync: got " + names.length + " items from " + actorName(sender)); }
    cz.q[sender] = names;
}
function cosSyncStep(now) {
    if (!p.cosSync) return;
    if (now - cz.sentAt > 5000) {
        cz.sentAt = now;
        safe("cosmetics send", function () {
            var ctrl = cosmeticsCtrl(), w = ctrl ? setNames(ctrl.field("currentWornSet").value) : [];
            if (!w.length) w = wornNames(G.localRig);
            if (modRaise(COS_EV, "gtc1|" + w.join(","), true) && !cz.sent) { cz.sent = true; log("cosmetics sync: sending " + w.length + " worn items (" + w.join(",") + ")"); }
        });
    }
    for (var k in cz.q) {
        var names = cz.q[k], actor = Number(k); delete cz.q[k];
        var key = names.join(",");
        var rig = null, rigs = otherRigs();
        for (var i = 0; i < rigs.length && !rig; i++) if (actorOf(rigNet(rigs[i])) === actor) rig = rigs[i];
        if (!rig) { safe("cosmetics rig", function () { throw new Error("no rig found for actor " + actor); }); continue; }
        var h = rig.handle.toString();
        // the game refills _playerOwnedCosmetics from their real inventory when its fetch lands (often after our first
        // apply, and again on rejoins), which hid their items for good: reapply whenever any sent item is missing again
        var owned = opt(function () { return rig.field("_playerOwnedCosmetics").value; }, null);
        var lost = !owned || owned.isNull() || names.some(function (n) { return !owned.method("Contains").invoke(Il2Cpp.string(n)); });
        if (cz.applied[h] === key && allowRigs[h] && !lost) continue;
        var fresh = cz.applied[h] !== key;
        cz.applied[h] = key; allowRigs[h] = true;
        safe("allow hook", allowHookOn);
        safe("cosmetics apply", function () {
            var set = rig.field("_playerOwnedCosmetics").value;
            if (set && !set.isNull()) names.forEach(function (n) { set.method("Add").invoke(Il2Cpp.string(n)); });
            var CS = cs().class("GorillaNetworking.CosmeticsController").nested("CosmeticSet"), ctor = null;
            CS.methods.forEach(function (m) { if (!ctor && m.name === ".ctor" && m.parameterCount === 2 && m.parameters[0].type.name === "System.String[]") ctor = m; });
            var arr = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), names.length);
            names.forEach(function (n, j) { arr.set(j, Il2Cpp.string(n)); });
            var nset = CS.alloc(); ctor.bind(nset).invoke(arr, cosmeticsCtrl());
            rig.method("LocalUpdateCosmeticsWithTryon").invoke(nset, CS.method("get_EmptySet").invoke(), false);
            var on = wornNames(rig).filter(function (n) { return names.indexOf(n) >= 0; }).length;
            log("cosmetics sync: " + actorName(actor) + " wears " + on + "/" + names.length + " of their items on your screen" + (fresh ? "" : " (reapplied after the game reset them)"));
            if (fresh) notify(actorName(actor) + ": showing " + on + "/" + names.length + " cosmetics", 3, on ? "success" : "warning", "Cosmetics Sync");
        });
    }
}
// runs inside the OnEvent hook: only parse + queue, spawning happens in projSyncStep
function projRecv(ev, sender) {
    if (!p.projSync || ps.q.length >= 20) return;
    var t = evText(ev);
    if (!t) return;
    var parts = t.split("|");
    if (parts.length !== 4 || parts[0] !== "gtp1" || !PROJ.hasOwnProperty(parts[1])) return;
    var at = parts[2].split(",").map(Number), vel = parts[3].split(",").map(Number);
    if (at.length !== 3 || vel.length !== 3 || !at.concat(vel).every(isFinite) || len3(vel) > 100) return;
    if (!ps.got[sender]) { ps.got[sender] = 1; log("projectile sync: got shots from " + actorName(sender)); }
    ps.q.push({ def: PROJ[parts[1]], at: at, vel: vel, sender: sender });
}
function projSyncStep(now) {
    if (now - ps.win > 1000) { ps.win = now; ps.n = 0; }
    while (ps.q.length) {
        var e = ps.q.shift();
        if (++ps.n > 30) continue;   // shortcut: one 30 spawns/s cap shared by all senders, add a per-sender cap if one player floods it
        safe("projectile recv", function () { fireProj(e.def, e.at, e.vel, opt(function () { return netSys().method("GetNetPlayerByID").invoke(e.sender); }, null)); });
    }
}

// ------------------------------------------------------------------------------------------
// world + misc
// ------------------------------------------------------------------------------------------
var lastWater = "Normal", lastRain = false, afkOn = false;
function setWaterLayer(layerName) {
    var root = gfind("Beach/B_WaterVolumes");
    if (!root || root.isNull()) return false;
    var t = tr(root);
    var layer = core().class("UnityEngine.LayerMask").method("NameToLayer").invoke(Il2Cpp.string(layerName));
    var n = t.method("get_childCount").invoke();
    for (var i = 0; i < n; i++) t.method("GetChild").invoke(i).method("get_gameObject").invoke().method("set_layer").invoke(layer);
    return true;
}
function worldStep() {
    if (p.water !== lastWater) {
        var layer = p.water === "Walk On Water" ? "Default" : (p.water === "No Water" ? "TransparentFX" : "Water");
        if (setWaterLayer(layer)) lastWater = p.water;
        else if (!seenErr.water) { seenErr.water = "beach water not found, go to the beach"; notify("Go to the beach first"); lastWater = p.water; }
    }
    if (p.rain !== lastRain) {
        var mgr = cs().class("BetterDayNightManager").field("instance").value;
        var arr = mgr.field("weatherCycle").value;
        for (var i = 0; i < arr.length; i++) {
            try { arr.elements.handle.add(i * arr.elementSize).writeS32(p.rain ? 1 : 0); }
            catch (e) { arr.set(i, p.rain ? 1 : 0); }
        }
        lastRain = p.rain;
    }
}
function miscStep() {
    if (p.noFingers) {
        var cp = cs().class("ControllerInputPoller").field("instance").value;
        var fl = ["leftControllerGripFloat", "rightControllerGripFloat", "leftControllerIndexFloat", "rightControllerIndexFloat"];
        var bl = ["leftControllerPrimaryButton", "leftControllerSecondaryButton", "rightControllerPrimaryButton", "rightControllerSecondaryButton",
            "leftControllerPrimaryButtonTouch", "leftControllerSecondaryButtonTouch", "rightControllerPrimaryButtonTouch", "rightControllerSecondaryButtonTouch"];
        fl.forEach(function (n) { try { cp.field(n).value = 0; } catch (e) {} });
        bl.forEach(function (n) { try { cp.field(n).value = false; } catch (e) {} });
    }
    if (p.antiAfk !== afkOn) {
        var pc = null;
        var names = ["GorillaNetworking.PhotonNetworkController", "PhotonNetworkController"];
        for (var i = 0; i < names.length && !pc; i++) { try { pc = staticInstance(cs().class(names[i])); } catch (e) {} }
        if (!pc) throw new Error("PhotonNetworkController instance not found");
        pc.field("disableAFKKick").value = p.antiAfk;
        afkOn = p.antiAfk;
    }
}

// ------------------------------------------------------------------------------------------
// v3.1 additions: buttons, name tags, networked calls, throwables, extra movement, aim guns
// ------------------------------------------------------------------------------------------
// which physical button a mod listens to (side 0 = left, 1 = right)
// ---------------------------------------------------------------------------
// Gorilla Computer: custom start screen, black screen, and two extra pages.
// Pages live in the Credits slot (MODS) and the Support slot (STATS) of the computer's
// up/down list. Key presses are read with a passive Interceptor.attach on PressButton,
// so the game's own handling is never replaced.
// ---------------------------------------------------------------------------
var ST_CREDITS = 10, ST_SUPPORT = 15, ST_STARTUP = 0;
var KEY_OPT = { 14: 1, 15: 2, 16: 3, 43: 4 };
var COMP_TOGGLES = [
    ["fly", "Fly"], ["noclip", "No Clip"], ["espBoxes", "Box ESP"], ["espLines", "Tracers"],
    ["nameTags", "Name Tags"], ["tagAura", "Tag Aura"], ["platforms", "Platforms"], ["longArms", "Long Arms"], ["invisible", "Invisible"],
];
var comp = { tickHook: null, inst: null, lastState: -1, logState: -2, applied: 0, hook: null, keys: [], cache: "", cacheKey: "", cacheAt: 0, matAt: 0, mats: null, matSaved: null, black: false, fps: 60, err: "" };

function cstr(v) { try { if (v === null || v === undefined) return ""; if (v.isNull && v.isNull()) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function compInst() { var i = cs().class("GorillaNetworking.GorillaComputer").field("instance").value; return (i && !i.isNull()) ? i : null; }
var COMP_STATE_NAMES = ["Startup", "Color", "Name", "Turn", "Mic", "Room", "Queue", "Group", "Voice", "AutoMute", "Credits", "Visuals", "Time", "NameWarning", "Loading", "Support", "Troop", "KID", "Redemption", "Language", "Snake"];
// the bridge hands enums back as objects, so Number() on them is NaN; dig the int out instead
function enumNum(v) {
    if (typeof v === "number") return v;
    try { var f = v.field("value__").value; if (typeof f === "number") return f; } catch (e) {}
    var t = String(v), n = parseInt(t, 10);
    if (!isNaN(n)) return n;
    var i = COMP_STATE_NAMES.indexOf(t.replace(/^.*\./, "").trim());
    return i;
}
function compState(inst) { return enumNum(inst.method("get_currentState").invoke()); }
function compColor() { return COMP_COLORS[p.compColor] || "#ffffff"; }

function compHookOn(inst) {
    if (comp.hook) return;
    var addr = inst.class.method("PressButton").virtualAddress;
    comp.hook = Interceptor.attach(addr, {
        onEnter: function (args) {
            try { comp.keys.push({ k: args[1].toInt32(), s: comp.lastState }); if (comp.keys.length > 20) comp.keys.shift(); } catch (e) {}
        },
    });
}
function compTickHookOn() {
    if (comp.tickHook) return;
    var addr = cs().class("GorillaNetworking.GorillaTextManager").method("PostTick").virtualAddress;
    comp.tickHook = Interceptor.attach(addr, { onEnter: function () { try { compApply(); } catch (e) { comp.err = String(e); } } });
}
function compHookOff() {
    if (comp.hook) { try { comp.hook.detach(); } catch (e) {} comp.hook = null; }
    if (comp.tickHook) { try { comp.tickHook.detach(); } catch (e) {} comp.tickHook = null; }
    comp.keys = []; comp.inst = null;
}
// also runs inside GorillaTextManager.PostTick, after the game has written its own text for that tick
function compApply() {
    var inst = comp.inst;
    if (!inst || !p.compOn) return;
    if (comp.cache) {
        var gt = inst.field("screenText").value;
        if (cstr(gt.field("currentText").value) !== comp.cache) { gt.method("Set").invoke(Il2Cpp.string(comp.cache)); comp.applied++; }
    }
    var fs = inst.field("functionSelectText").value;
    var ft = cstr(fs.field("currentText").value);
    if (ft) {
        var nt = ft.replace(/CREDITS/gi, "MODS").replace(/SUPPORT/gi, "STATS");
        if (nt !== ft) fs.method("Set").invoke(Il2Cpp.string(nt));
    }
}

function netInfo() {
    var o = { room: "not in a room", n: 0, master: false };
    try {
        var ns = cs().class("NetworkSystem").field("Instance").value;
        if (ns.method("get_InRoom").invoke()) {
            o.room = cstr(ns.method("get_RoomName").invoke());
            o.n = Number(ns.method("get_RoomPlayerCount").invoke());
            o.master = !!ns.method("get_IsMasterClient").invoke();
        }
    } catch (e) {}
    return o;
}

function compPage(st) {
    var c = compColor(), hd = "<color=" + c + ">", e = "</color>", L = [];
    var ni = netInfo();
    if (st === ST_STARTUP) {
        L.push(hd + p.compTitle + e);
        L.push("");
        L.push("room: " + ni.room);
        L.push("players: " + ni.n + (ni.master ? "   (master)" : ""));
        L.push("");
        L.push(hd + p.compMsg + e);
        L.push("");
        L.push("press any key to begin");
        return L.join("\n");
    }
    if (st === ST_CREDITS) {
        L.push(hd + "MODS" + e + "  (press the number)");
        L.push("");
        for (var i = 0; i < COMP_TOGGLES.length; i++) {
            var t = COMP_TOGGLES[i];
            L.push((i + 1) + " " + t[1] + ": " + (p[t[0]] ? hd + "ON" + e : "off"));
        }
        L.push("");
        L.push("0 cycles the screen color");
        return L.join("\n");
    }
    if (st === ST_SUPPORT) {
        var bp = [0, 0, 0];
        try { bp = bodyPos(); } catch (er) {}
        var rigs = -1;
        try { rigs = otherRigs().length; } catch (er) {}
        L.push(hd + "STATS" + e);
        L.push("");
        L.push("fps: " + Math.round(comp.fps));
        L.push("room: " + ni.room);
        L.push("players: " + ni.n + "   others seen: " + rigs);
        L.push("pos: " + bp[0].toFixed(1) + " " + bp[1].toFixed(1) + " " + bp[2].toFixed(1));
        var on = 0; for (var k = 0; k < COMP_TOGGLES.length; k++) if (p[COMP_TOGGLES[k][0]]) on++;
        L.push("mods on: " + on);
        return L.join("\n");
    }
    return null;
}

function compKeys(inst) {
    var q = comp.keys; comp.keys = [];
    for (var i = 0; i < q.length; i++) {
        var st = q[i].s, k = q[i].k;
        if (st === ST_CREDITS) {
            if (k >= 1 && k <= COMP_TOGGLES.length) { var key = COMP_TOGGLES[k - 1][0]; p[key] = !p[key]; comp.cacheKey = ""; }
            else if (k === 0) { p.compColor = COMP_COLOR_NAMES[(COMP_COLOR_NAMES.indexOf(p.compColor) + 1) % COMP_COLOR_NAMES.length]; comp.cacheKey = ""; }
        }
    }
}

function compMaterials(inst, on) {
    var rend = inst.field("computerScreenRenderer").value;
    if (!rend || rend.isNull()) return;
    var arr = rend.method("get_sharedMaterials").invoke();
    var n = arr.length;
    if (on) {
        if (!comp.matSaved) {
            comp.matSaved = [];
            for (var i = 0; i < n; i++) {
                var m = arr.get(i), c = m.method("get_color").invoke();
                comp.matSaved.push({ r: c.field("r").value, g: c.field("g").value, b: c.field("b").value, a: c.field("a").value });
            }
        }
        for (var j = 0; j < n; j++) {
            var mm = arr.get(j);
            mm.method("set_color").invoke([0, 0, 0, 1]);
            try { mm.method("SetColor", 2).invoke(Il2Cpp.string("_BaseColor"), [0, 0, 0, 1]); } catch (e) {}
        }
        comp.black = true;
    } else if (comp.black && comp.matSaved) {
        for (var k = 0; k < n && k < comp.matSaved.length; k++) {
            var s = comp.matSaved[k];
            arr.get(k).method("set_color").invoke([s.r, s.g, s.b, s.a]);
        }
        comp.black = false; comp.matSaved = null;
    }
}

function compRestore() {
    compHookOff();
    try { var inst = compInst(); if (inst && comp.black) compMaterials(inst, false); } catch (e) {}
    comp.cache = ""; comp.cacheKey = "";
}

function computerStep(dt, now) {
    if (dt > 0) comp.fps = comp.fps * 0.9 + (1 / dt) * 0.1;
    if (!p.compOn) { if (comp.hook || comp.tickHook || comp.black) compRestore(); return; }
    var inst = compInst();
    if (!inst) return;
    compHookOn(inst);
    compKeys(inst);

    if (p.compBlack && now - comp.matAt > 500) { comp.matAt = now; compMaterials(inst, true); }
    else if (!p.compBlack && comp.black) compMaterials(inst, false);

    var st = compState(inst);
    comp.lastState = st; comp.inst = inst;
    if (String(st) !== String(comp.logState)) { comp.logState = st; log("computer: page " + st + " (" + (COMP_STATE_NAMES[st] || "?") + ")"); }
    try { compTickHookOn(); } catch (e) { if (!comp.err) { comp.err = "tick hook: " + e; log("computer: " + comp.err); } }
    var key = st + "|" + p.compColor + "|" + p.compTitle + "|" + p.compMsg;
    if (key !== comp.cacheKey || now - comp.cacheAt > 250) {
        comp.cache = compPage(st); comp.cacheKey = key; comp.cacheAt = now;
    }
    compApply();
}

// ---------------------------------------------------------------------------
// join / leave notifications
// ---------------------------------------------------------------------------
var joinSt = { at: 0, room: null, seen: {} };
function netPlayerInfo(np) {
    var o = { id: -1, name: "?", plat: "", master: false, uid: "" };
    o.id = Number(np.method("get_ActorNumber").invoke());
    try { o.name = cstr(np.method("get_SanitizedNickName").invoke()) || cstr(np.method("get_NickName").invoke()) || "?"; } catch (e) { try { o.name = cstr(np.method("get_NickName").invoke()); } catch (e2) {} }
    try { o.plat = cstr(np.method("get_Platform").invoke()); } catch (e) {}
    try { o.master = !!np.method("get_IsMasterClient").invoke(); } catch (e) {}
    try { o.uid = cstr(np.method("get_UserId").invoke()); } catch (e) {}
    return o;
}
function joinDesc(o, count) {
    var bits = [];
    if (o.plat) bits.push(o.plat.toLowerCase());
    if (o.master) bits.push("master");
    if (p.joinIds && o.uid) bits.push("id " + o.uid.slice(0, 10));
    bits.push(count + " in room");
    return bits.join(" | ");
}
function joinStep(now) {
    if (!p.joinNotes) { joinSt.room = null; joinSt.seen = {}; return; }
    if (now - joinSt.at < 1000) return;
    joinSt.at = now;
    var ns = cs().class("NetworkSystem").field("Instance").value;
    if (!ns.method("get_InRoom").invoke()) { joinSt.room = null; joinSt.seen = {}; return; }
    var room = cstr(ns.method("get_RoomName").invoke());
    var arr = ns.method("get_AllNetPlayers").invoke();
    var cur = {}, list = [];
    for (var i = 0; i < arr.length; i++) {
        var np = arr.get(i);
        if (!np || np.isNull()) continue;
        try { if (np.method("get_IsLocal").invoke()) continue; } catch (e) {}
        var o = netPlayerInfo(np);
        cur[o.id] = o; list.push(o);
    }
    var count = list.length + 1;
    if (room !== joinSt.room) {
        joinSt.room = room; joinSt.seen = cur;
        if (room) port.lastRoom = room;
        notify("room " + room + " | " + count + " players" + (list.length ? "\n" + list.map(function (x) { return x.name; }).join(", ") : ""), 6, "success", "Joined Room");
        return;
    }
    for (var id in cur) if (!joinSt.seen[id]) notify(cur[id].name + "\n" + joinDesc(cur[id], count), 5, "success", "Player Joined");
    if (p.leaveNotes) for (var id2 in joinSt.seen) if (!cur[id2]) notify(joinSt.seen[id2].name + "\n" + count + " in room", 4, "warning", "Player Left");
    joinSt.seen = cur;
}

function btnHeld(name) {
    switch (name) {
        case "Right Trigger": return input.trigger(1) > 0.6;
        case "Left Trigger": return input.trigger(0) > 0.6;
        case "A": return !!input.primary(1);
        case "B": return !!input.secondary(1);
        case "X": return !!input.primary(0);
        case "Y": return !!input.secondary(0);
        case "Right Grip": return !!input.grip(1);
        case "Left Grip": return !!input.grip(0);
        case "Right Stick": return !!input.stickClick(1);
        case "Left Stick": return !!input.stickClick(0);
    }
    return false;
}
// the menu's own check also ignores the press that is being bound
function bindDown(name) { return ui.bindHeld ? ui.bindHeld(name) : btnHeld(name); }
function gripHolds(name) { return name !== "Right Grip" && !!input.grip(1); }
function photonNet() { return Il2Cpp.domain.assembly("PhotonUnityNetworking").image.class("Photon.Pun.PhotonNetwork"); }
function norm3(a) { var l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function newGO(name) {
    var go = G.GameObject.alloc();
    pickM(go, G.GameObject, ".ctor", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name));
    return go;
}
function addComp(go, klass) {
    var tries = [
        function () { var m = go.method("AddComponent", 1); if (m.parameters[0].type.name !== "System.Type") throw 0; return m.invoke(klass.type.object); },
        function () { return go.method("AddComponent", 0).inflate(klass).invoke(); },
        function () { return go.method("AddComponent", 1).inflate(klass).invoke(); },
    ];
    var last = null;
    for (var i = 0; i < tries.length; i++) { try { var r = tries[i](); if (r && !r.isNull()) return r; } catch (e) { last = e; } }
    throw new Error("AddComponent failed for " + klass.name + (last ? " (" + last + ")" : ""));
}

// ---- networked calls through your rig's NetworkView (the same RPCs the game sends itself) ----
function boxPrim(className, v) {
    var o = Il2Cpp.corlib.class(className).alloc();
    o.field("m_value").value = v;
    return o;
}
function boxIt(a) {
    if (a && a.i !== undefined) return boxPrim("System.Int32", a.i);
    if (a && a.b !== undefined) return boxPrim("System.Boolean", a.b);
    if (a && a.f !== undefined) return boxPrim("System.Single", a.f);
    if (a && typeof a.box === "function") return a.box();
    return a;
}
function sendRPC(method, args) {
    var nv = G.tagger.method("get_myVRRig").invoke();
    if (!nv || nv.isNull()) throw new Error("not in a room (no networked rig)");
    var arr = Il2Cpp.array(Il2Cpp.corlib.class("System.Object"), args.map(boxIt));
    pickM(nv, nv.class, "SendRPC", 3, function (ps) { return ps[1].type.name === "Photon.Pun.RpcTarget"; }).invoke(Il2Cpp.string(method), 0, arr);
}
var lastSplash = 0;
function splashStep(now) {
    if (now - lastSplash < 300) return;
    var at = null, rot = null;
    var g = input.grip(1) ? G.rightHand : (input.grip(0) ? G.leftHand : null);
    if (p.splash && g) {
        var w = p.splashWhere;
        if (w === "Body") { var bt0 = G.localRig.field("bodyTransform").value; at = pos(bt0); rot = tr(bt0).method("get_rotation").invoke(); }
        else if (w === "Head (Vomit)") { var ht0 = rigTarget("head"); at = ht0.method("get_position").invoke(); rot = ht0.method("get_rotation").invoke(); }
        else if (w === "Aura") {
            at = pos(G.localRig);
            at.field("x").value = at.field("x").value + Math.random() * 3; at.field("y").value = at.field("y").value + Math.random() * 3; at.field("z").value = at.field("z").value + Math.random() * 3;
            rot = euler(Math.random() * 360, Math.random() * 360, Math.random() * 360);
        } else if (w === "Ring" || w === "Halo") {
            var halo = w === "Halo", ang = now / 1000 * 2.5, rad = halo ? 0.4 : 1;
            at = halo ? rigTarget("head").method("get_position").invoke() : pos(G.localRig.field("bodyTransform").value);
            at.field("x").value = at.field("x").value + Math.cos(ang) * rad; at.field("z").value = at.field("z").value + Math.sin(ang) * rad;
            if (halo) at.field("y").value = at.field("y").value + 0.5;
            rot = euler(0, 0, 0);
        } else { at = pos(g); rot = tr(g).method("get_rotation").invoke(); }
    }
    if (!at && p.splashWalk) {
        var h = handTouching(false) ? G.rightHand : (handTouching(true) ? G.leftHand : null);
        if (h) { at = pos(h); rot = tr(h).method("get_rotation").invoke(); }
    }
    if (!at) return;
    lastSplash = now;
    sendRPC("RPC_PlaySplashEffect", [at, rot, { f: 1.0 }, { f: 0.5 }, { b: true }, { b: false }]);
}

// ---- teleport + aim helpers ----
function bodyPos() { return pos3(G.player.field("bodyCollider").value); }
function teleportTo(p3) {
    at.selfAt = Date.now();
    var target = add3(sub3(p3, bodyPos()), pos3(G.tagger));
    var m = pickM(G.player, G.player.class, "TeleportTo", 4, function (ps) { return ps[0].type.name === "UnityEngine.Vector3"; });
    m.invoke(target, tr(G.tagger).method("get_rotation").invoke(), false, false);
    G.rb.method("set_velocity").invoke([0, 0, 0]);
}
function tpRandom(up) {
    if (!init()) throw new Error("not ready");
    var rigs = otherRigs();
    if (!rigs.length) { notify("Nobody else here"); return; }
    teleportTo(add3(rigPos(rigs[Math.floor(Math.random() * rigs.length)]), [0, up, 0]));
}
var aimRigMoved = false, prevTeleTrig = false;
function rayPoint(h) { var r = rayHit(add3(h.from, mul3(h.dir, 0.25)), h.dir, 512); return r && r.point; }
function aimClear() {
    try { if (aimRigMoved) { G.localRig.method("set_enabled").invoke(true); aimRigMoved = false; } } catch (e) {}
}
function gunsStep() {
    var any = (p.teleGun !== "Off" || p.rigGun) && input.grip(1);
    if (!any) {
        prevTeleTrig = false;
        if (aimRigMoved) { G.localRig.method("set_enabled").invoke(true); aimRigMoved = false; }
        return;
    }
    var h = gunHand(), pt = rayPoint(h);
    if (!pt) return;
    var tg = input.trigger(1) > 0.6;
    GUN.draw(h.from, pt, tg ? 2 : 0, h.dir);
    if (p.teleGun === "Fly Towards") {
        if (tg) {
            var fd = sub3(pt, bodyPos());
            if (len3(fd) > 0.4) { tr(G.player).method("set_position").invoke(add3(pos3(G.player), mul3(norm3(fd), p.flySpeed * lastDt))); G.rb.method("set_velocity").invoke([0, 0, 0]); }
        }
    } else if (p.teleGun !== "Off" && tg && !prevTeleTrig) { teleportTo(add3(pt, [0, p.teleGun === "Airstrike" ? 30 : 1, 0])); GUN.fired(); }
    prevTeleTrig = tg;
    if (p.rigGun) {
        if (tg) {
            G.localRig.method("set_enabled").invoke(false);
            tr(G.localRig).method("set_position").invoke(add3(pt, [0, 1, 0]));
            aimRigMoved = true;
        } else if (aimRigMoved) { G.localRig.method("set_enabled").invoke(true); aimRigMoved = false; }
    }
}

// ---- extra movement (from the TS client) ----
var cpObj = null, cpPos = null, hist = [], prevDashBtn = false, slideOn = false, noWindOn = false, punchLast = {};
function extraStep(dt) {
    var pl = G.player;
    if (p.timeWarp !== "Normal") {
        var speed = p.timeWarp === "Slow" ? -0.15 : 0.15;
        var vel = X(G.rb.method("get_velocity").invoke());
        var disp = mul3(add3(vel, [0, -9.81, 0]), dt * speed);
        G.rb.method("MovePosition").invoke(add3(X(G.rb.method("get_position").invoke()), disp));
    }
    if (p.upDown) {
        var t = input.trigger(1) > 0.6, g = input.grip(1);
        if (t && g) G.rb.method("set_velocity").invoke([0, 0, 0]);
        else if (t) G.rb.method("AddForce", 2).invoke([0, 25, 0], 5);
        else if (g) G.rb.method("AddForce", 2).invoke([0, -25, 0], 5);
    }
    if (p.noTagFreeze) pl.field("disableMovement").value = false;
    if (p.slideControl) { pl.field("slideControl").value = 1; slideOn = true; }
    else if (slideOn) { pl.field("slideControl").value = G.base.slide; slideOn = false; }

    var d = btnHeld(p.dashBtn);
    if (p.dash && d && !prevDashBtn) {
        var f = X(tr(pl.field("headCollider").value).method("get_forward").invoke());
        G.rb.method("AddForce", 2).invoke(mul3(f, p.dashPower), 2);
    }
    prevDashBtn = d;

    if (p.checkpoint) {
        var cb = btnHeld(p.cpBtn);
        if (input.grip(1) && !cb) {
            cpPos = pos3(G.rightHand);
            if (!cpObj) {
                cpObj = G.GameObject.method("CreatePrimitive").invoke(3);
                try { if (G.Collider) G.UObject.method("Destroy", 1).invoke(getComp(cpObj, G.Collider)); } catch (e) {}
                try { getComp(cpObj, G.Renderer).method("get_material").invoke().method("set_color").invoke([0.5, 0.2, 0.9, 1]); } catch (e) {}
            }
            tr(cpObj).method("set_position").invoke(cpPos);
            tr(cpObj).method("set_localScale").invoke([0.2, 0.2, 0.2]);
        }
        if (cb && cpPos) teleportTo(cpPos);
    } else if (cpObj) { G.UObject.method("Destroy", 1).invoke(cpObj); cpObj = null; cpPos = null; }

    if (p.rewind) {
        var rb = btnHeld(p.rewindBtn);
        if (rb && hist.length) {
            var h = hist.pop();
            teleportTo(h.body);
            tr(G.leftHand).method("set_position").invoke(h.l);
            tr(G.rightHand).method("set_position").invoke(h.r);
            G.rb.method("set_velocity").invoke(h.v);
        } else if (!rb) {
            hist.push({ body: bodyPos(), l: pos3(G.leftHand), r: pos3(G.rightHand), v: X(G.rb.method("get_velocity").invoke()) });
            if (hist.length > 4320) hist.shift();
        }
    } else if (hist.length) hist = [];

    if (p.punch) {
        var head = pos3(pl.field("headCollider").value);
        var rigs = otherRigs();
        var hands = ["rightHandTransform", "leftHandTransform"];
        for (var i = 0; i < rigs.length; i++) {
            for (var j = 0; j < 2; j++) {
                var hp = pos3(rigs[i].field(hands[j]).value);
                var key = rigs[i].handle.toString() + j;
                var last = punchLast[key];
                if (last && len3(sub3(hp, head)) < 0.25 && len3(sub3(hp, last)) > 0.001) {
                    var cur = X(G.rb.method("get_velocity").invoke());
                    G.rb.method("set_velocity").invoke(add3(mul3(norm3(sub3(hp, last)), p.punchPower), cur));
                }
                punchLast[key] = hp;
            }
        }
    }

    if (p.noWind !== noWindOn) {
        noWindOn = p.noWind;
        var wo = gfind("Environment Objects/LocalObjects_Prefab/Forest/Environment/Forest_ForceVolumes/");
        if (wo && !wo.isNull()) wo.method("SetActive", 1).invoke(!p.noWind);
        else if (p.noWind) notify("Wind volumes not found here (forest only)");
    }
}

// ---- name tags (own text objects, font copied from the game's own name text) ----
var tagPool = {}, tagFont = null, tmpCls = null;
function tmpClass() { if (!tmpCls) tmpCls = Il2Cpp.domain.assembly("Unity.TextMeshPro").image.class("TMPro.TextMeshPro"); return tmpCls; }
function mkTag(sample) {
    var go = newGO("GTNameTag");
    var tmp = addComp(go, tmpClass());
    if (!tagFont && sample && !sample.isNull()) tagFont = sample.method("get_font").invoke();
    if (tagFont) tmp.method("set_font").invoke(tagFont);
    tmp.method("set_alignment").invoke(514);
    try { tmp.method("set_richText").invoke(false); } catch (e) {}
    try { tmp.method("set_enableWordWrapping").invoke(false); } catch (e) {}
    // draw on top of walls where the font shader allows it
    try {
        var fm = tmp.method("get_fontMaterial").invoke(), Mat = core().class("UnityEngine.Material");
        ["unity_GUIZTestMode", "_ZTestMode", "_ZTest"].forEach(function (n) { try { setMatInt(fm, Mat, n, 8); } catch (e) {} });
        try { fm.method("set_renderQueue").invoke(4000); } catch (e) {}
    } catch (e) {}
    keep(tmp);
    return { go: go, tmp: tmp, txt: "", t: keep(go) && keep(tr(go)) };
}
function tagsClear() {
    for (var k in tagPool) { try { G.UObject.method("Destroy", 1).invoke(tagPool[k].go); } catch (e) {} }
    tagPool = {};
}
function nameTagStep() {
    if (!p.nameTags) { if (Object.keys(tagPool).length) tagsClear(); return; }
    var rigs = otherRigs(), now = Date.now();
    var mgr = rigs.length ? tagManager() : null, ctx = rigs.length ? espCtx() : null;
    var head = myHead();
    var seen = {};
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i], key = r.handle.toString();
        seen[key] = 1;
        var t = tagPool[key];
        if (!t) { t = mkTag(r.field("playerText1").value); tagPool[key] = t; }
        var rp = espPos(r);
        if (!(now - t.textAt < 200)) { t.textAt = now; tagText(t, r, rp, head, mgr, ctx); }   // new text makes the game rebuild its letters, 5 times a second is plenty
        var at = add3(rp, [0, 0.6, 0]);
        place(t, at, lookQ(sub3(at, head)));
    }
    for (var k in tagPool) { if (!seen[k]) { try { G.UObject.method("Destroy", 1).invoke(tagPool[k].go); } catch (e) {} delete tagPool[k]; } }
}
function tagText(t, r, rp, head, mgr, ctx) {
    var net = rigNet(r);
    var name = opt(function () { return str(r.field("playerNameVisible").value); }, "");
    if (!name || name === "null") name = opt(function () { return str(net.method("get_NickName").invoke()); }, "player");
    var inf = mgr ? isInfected(mgr, net) : false;
    var txt = name;
    if (p.nameMode === "Name + Distance") txt += "\n" + len3(sub3(rp, head)).toFixed(0) + "m";
    else if (p.nameMode === "Name + Infected" && mgr) txt += inf ? "\n[INFECTED]" : "\n[clear]";
    else if (p.nameMode === "Name + FPS") txt += "\n" + rigFps(r) + " fps";
    else if (p.nameMode === "Name + Platform") txt += "\n" + netPlat(net);
    else if (p.nameMode === "Compact") {
        var bits = [netPlat(net), rigFps(r) + " fps", len3(sub3(rp, head)).toFixed(0) + "m"];
        if (opt(function () { return !!net.method("get_IsMasterClient").invoke(); }, false)) bits.push("master");
        txt += "\n" + bits.join(" | ");
    }
    var role = modeRole(r, ctx);
    if (role) txt += "\n[" + role.txt + "]";
    if (txt !== t.txt) { t.tmp.method("set_text").invoke(Il2Cpp.string(txt)); t.txt = txt; }
    if (t.font !== p.nameSize) { t.tmp.method("set_fontSize").invoke(p.nameSize); t.font = p.nameSize; }
    var col = role ? role.col.concat(1) : inf ? [1, 0.2, 0.2, 1] : [1, 1, 1, 1], ck = col.join();
    if (t.col !== ck) { t.tmp.method("set_color").invoke(col); t.col = ck; }
}

// ---- throwables (networked: this is the same throw call the game makes, so everyone sees them) ----
var thrCache = null;
var HAND_ITEMS = "Player Objects/Local VRRig/Local Gorilla Player/rig/hand.R/palm.01.R/TransferrableItemRightHand";
function throwables() {
    var out = {};
    // same place J0ker takes them from: the anchors under the local rig's right hand
    try {
        var root = gfind(HAND_ITEMS);
        if (root && !root.isNull()) {
            var rt = tr(root), cls = cs().class("SnowballThrowable");
            var nA = rt.method("get_childCount").invoke();
            for (var a = 0; a < nA; a++) {
                var anc = rt.method("GetChild").invoke(a);
                var nC = anc.method("get_childCount").invoke();
                for (var c = 0; c < nC; c++) {
                    var ch = anc.method("GetChild").invoke(c);
                    var nm0 = str(ch.method("get_name").invoke());
                    if (out[nm0]) continue;
                    var comp0 = getComp(ch.method("get_gameObject").invoke(), cls);
                    if (comp0 && !comp0.isNull()) out[nm0] = comp0;
                }
            }
        }
    } catch (e) { safe("throwable lookup", function () { throw e; }); }
    ["get_rightHandInstance", "get_leftHandInstance"].forEach(function (g) {
        var inst = null;
        try { inst = cs().class("SnowballMaker").method(g).invoke(); } catch (e) {}
        if (!inst || inst.isNull()) return;
        var arr = inst.method("get_snowballs").invoke();
        for (var i = 0; arr && !arr.isNull() && i < arr.length; i++) {
            var t = arr.get(i);
            if (!alive(t)) continue;   // leaving a room destroys items but leaves them in this list
            var nm = str(t.method("get_gameObject").invoke().method("get_name").invoke());
            if (!out[nm]) out[nm] = t;
        }
    });
    return out;
}
function dictStrings(d) {
    var out = [];
    if (!d || d.isNull()) return out;
    var n = d.method("get_Count").invoke();
    if (!n) return out;
    var arr = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), n);
    d.method("get_Values").invoke().method("CopyTo").invoke(arr, 0);
    for (var i = 0; i < n; i++) out.push(str(arr.get(i)));
    return out;
}
function preloadThrowables() {
    if (!init()) throw new Error("not ready");
    var reg = G.localRig.field("cosmeticsObjectRegistry").value;
    var ids = [];
    try {
        var sp = cs().class("CosmeticsV2Spawner_Dirty");
        ids = dictStrings(sp.field("materialIndexToSnowballThrowablePlayfabIdStringLeft").value)
            .concat(dictStrings(sp.field("materialIndexToSnowballThrowablePlayfabIdStringRight").value));
    } catch (e) { log("preload: could not read the game's throwable list (" + e + "), using the built-in one"); }
    if (!ids.length) ids = THROW.map(function (t) { return t.n.replace(/ (RIGHT|LEFT)\.$/, ""); });
    var n = 0, seen = {};
    ids.forEach(function (id) {
        if (!id || seen[id]) return;
        seen[id] = 1;
        try { reg.method("Cosmetic").invoke(Il2Cpp.string(id)); n++; } catch (e) { safe("preload", function () { throw e; }); }
    });
    thrCache = null;
    notify("Preloading " + n + " throwables, give it a few seconds");
}
// Other players' games look up which item your hand holds (the synced throwable index) to know what flew, so the item has
// to stay held from a moment before the throw. Held without EquipmentInteractor: that one lets go of it when grip is open.
var thr = null, thrWant = { l: "", at: 0 }, thrSeen = { l: "" }, thrSent = null, thrPaint = null;
function thrColor() {
    var c = p.throwColMode === "Custom" ? p.throwCol : p.throwColMode === "Rainbow" ? hsv((Date.now() / 3000) % 1) : thr.rnd ? hsv(Math.random()) : null;
    thr.th.field("randomizeColor").value = !!c;   // the game only sends the colour with this on
    thr.col = c ? [c[0], c[1], c[2], 1] : null;
    var b = (thr.col || [1, 1, 1, 1]).map(function (x) { return Math.round(x * 255); });
    // Color32 is four bytes in one register
    if (!thrPaint) thrPaint = new NativeFunction(G.localRig.method("SetThrowableProjectileColor").virtualAddress, "void", ["pointer", "uint8", "uint32", "pointer"], { exceptions: "propagate" });
    thrPaint(G.localRig.handle, thr.left ? 1 : 0, (b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24) >>> 0, ptr(0));
}
function thrModels(th) {
    if (!th.field("randomModelSelection").value) return [];
    var list = th.field("localModels").value, n = list && !list.isNull() ? list.method("get_Count").invoke() : 0, out = [];
    for (var i = 0; i < n; i++) {
        var nm = str(list.method("get_Item").invoke(i).method("get_name").invoke()).replace(/\(Clone\)/g, "").trim();
        out.push(out.indexOf(nm) >= 0 || nm === "Random" ? nm + " " + (i + 1) : nm);
    }
    return out;
}
function thrModel() {
    var i = thr.looks.indexOf(p.throwLook);
    return i >= 0 ? i : Number(thr.th.method("GetRandomModelIndex").invoke());
}
// the throw reads the picked model's currentProjectile, which only a model that was switched on has. without it the game's throw crashes
function thrModelOn(th, look) {
    var list = th.field("localModels").value, n = list.method("get_Count").invoke();
    for (var i = 0; i < n; i++) {
        var m = list.method("get_Item").invoke(i), go = m.method("get_gameObject").invoke();
        if (go.method("get_activeSelf").invoke() !== (i === look)) go.method("SetActive", 1).invoke(i === look);
        if (i === look && m.field("currentProjectile").value.isNull()) m.field("currentProjectile").value = m.field("projectilePrefab").value;
    }
}
function thrHold(on) {
    var th = thr.th, look = on && thr.looks.length ? thrModel() : -1;
    if (on) thrColor();
    if (look >= 0) G.localRig.method("SetRandomThrowableModelIndex").invoke(look);
    if (look >= 0) thr.go.method("SetActive", 1).invoke(false);   // it only switches to the picked model while turning on
    thr.go.method("SetActive", 1).invoke(on);
    G.localRig.method(thr.left ? "set_LeftThrowableProjectileIndex" : "set_RightThrowableProjectileIndex").invoke(on ? thr.idx : -1);
    if (look >= 0) { th.field("randModelIndex").value = look; thrModelOn(th, look); }
    if (on && thr.def.g) {
        // enabling the item resets its size. others keep the last one we sent, so only resend it now and then
        var lv = p.throwSize - 1, now = Date.now();
        th.method("SetSizeLevelLocal").invoke(lv);
        if (lv !== thr.size || now - thr.sizeAt > 1000) { th.method("SetSizeLevelAuthority").invoke(lv); thr.size = lv; thr.sizeAt = now; }
    }
}
function thrAway() {
    if (!thr) return;
    var t = thr;
    try { t.th.field("randomizeColor").value = t.rnd; thrHold(false); } finally { thr = null; thrShow(t, true); }
}
function thrShow(t, on) {
    if (t.shown === on) return;
    t.shown = on;
    t.rends.forEach(function (r) { try { r.method("set_enabled").invoke(on); } catch (e) {} });
}
function thrTake(def, th, now) {
    var rig = th.field("targetRig");
    if (!rig.value || rig.value.isNull()) rig.value = G.localRig;   // the game skips the throw without it
    var est = th.field("velocityEstimator");
    if (!est.value || est.value.isNull()) {
        if (!G.velEst) G.velEst = addComp(newGO("GTVelocityEstimator"), cs().class("GorillaVelocityEstimator"));
        est.value = handEstimator() || G.velEst;
    }
    var looks = thrModels(th);
    if (!looks.length) th.field("randomModelSelection").value = false;   // no models to pick from: the throw would error
    thr = { looks: looks, rnd: !!th.field("randomizeColor").value, col: null, shown: true, def: def, th: th, go: th.method("get_gameObject").invoke(), left: !!th.field("isLeftHanded").value, idx: th.field("throwableMakerIndex").value, rends: [], readyAt: now + 300 };
    thrHold(true);
    var rs = p.throwHide ? opt(function () { return th.field("renderers").value; }, null) : null;
    for (var i = 0; rs && !rs.isNull() && i < rs.length; i++) {
        var r = rs.get(i);
        if (r && !r.isNull() && r.method("get_enabled").invoke()) thr.rends.push(r);
    }
}
function thrPick(now) {
    var def = null;
    if (p.throwType === "Random") {
        if (!thrCache || now - thrCache.at > 1500) thrCache = { t: throwables(), at: now };
        var have = THROW.filter(function (t) { return alive(thrCache.t[t.n]); });
        def = have.length ? have[Math.floor(Math.random() * have.length)] : THROW[1];
    } else def = thrDef(p.throwType);
    var th = thrFind(def, now);
    if (th) thrTake(def, th, now);
}
function thrDef(l) { for (var i = 0; i < THROW.length; i++) if (THROW[i].l === l) return THROW[i]; return null; }
function thrFind(def, now) {
    if (thrCache && thrCache.t[def.n] && !alive(thrCache.t[def.n])) thrCache = null;   // gone since you left a room
    if (!thrCache || (!thrCache.t[def.n] && now - thrCache.at > 500)) thrCache = { t: throwables(), at: now };
    var th = thrCache.t[def.n];
    if (th) { thrWant.l = ""; return th; }
    var first = thrWant.l !== def.l;
    if (first) { thrWant = { l: def.l, at: now, told: false }; notify("Loading " + def.l); }
    // asked again and again: the game drops the request without a word while its cosmetics aren't ready
    if (first || now - thrWant.asked > 2000) {
        thrWant.asked = now;
        G.localRig.field("cosmeticsObjectRegistry").value.method("Cosmetic").invoke(Il2Cpp.string(def.n.replace(/ (RIGHT|LEFT)\.$/, "")));
    }
    if (first) return null;
    if (!thrWant.told && now - thrWant.at > 8000) {
        thrWant.told = true;
        notify(def.l + " did not load, try Preload Throwables");
        log("throw: " + def.n + " did not load (" + Object.keys(thrCache.t).join(", ") + ")");
    }
    return null;
}
// fill the Look list when an item is picked
function thrList(now) {
    var d = defOf("throwLook"), def = thrDef(p.throwType);
    if (thrSeen.l !== p.throwType) { thrSeen = { l: p.throwType, at: 0, done: !def }; if (d) d.options = ["Random"]; }
    if (thrSeen.done || now < thrSeen.at) return;
    thrSeen.at = now + 1000;
    var th = thrFind(def, now);
    if (!th) { thrSeen.done = !!thrWant.told; return; }
    thrSeen.done = true;
    var looks = thrModels(th);
    if (d) d.options = ["Random"].concat(looks);
    if (looks.length) log("throw: " + def.l + " looks: " + looks.join(", "));
}
// direction of throw number n. f / r / u = forward, right and up of the hand
function patternDir(kind, n, count, spread, f, r, u) {
    var a = n / count * Math.PI * 2, s = spread * Math.PI / 180;
    if (kind === "Around Me") { var l = Math.hypot(f[0], f[2]) || 1, x = f[0] / l, z = f[2] / l; return norm3([x * Math.cos(a) - z * Math.sin(a), 0.2, x * Math.sin(a) + z * Math.cos(a)]); }
    if (kind === "Fan") { a = 0; s *= 1 - 2 * Math.abs(n / (count - 1) % 2 - 1); }
    if (kind === "Spiral") s *= n % (count * 3) / (count * 3);   // three turns outwards, then again from the middle
    return add3(mul3(f, Math.cos(s)), mul3(add3(mul3(r, Math.cos(a)), mul3(u, Math.sin(a))), Math.sin(s)));
}
var thrN = 0;
function throwStep(now) {
    if (thr && !alive(thr.th)) thr = null;
    var fire = bindDown(p.throwBtn);
    if (p.throwType === "Off" || !(fire || gripHolds(p.throwBtn))) { thrN = 0; thrAway(); if (thrWant.told) thrWant.l = ""; thrList(now); return; }
    if (thr && p.throwType !== "Random" && thr.def.l !== p.throwType) thrAway();
    if (!thr) { thrPick(now); return; }
    thrShow(thr, !fire);
    if (!fire) { thrN = 0; return; }
    if (now < thr.readyAt) return;
    var th = thr.th, go = thr.go;
    var ht = tr(G.rightHand), d = fwdOf(ht);
    if (p.throwPattern !== "Off") d = patternDir(p.throwPattern, thrN++, p.throwCount, p.throwSpread, d, rightOf(ht), upOf(ht));
    var at = add3(pos3(G.rightHand), mul3(d, p.throwDist)), v = mul3(d, p.throwSpeed);   // same aim as projStep
    tr(go).method("set_position").invoke(at);
    if (G.tagRb === undefined) G.tagRb = opt(function () { return getComp(G.tagger.method("get_gameObject").invoke(), physics().class("UnityEngine.Rigidbody")); }, null);
    // the game throws at body speed + limited hand speed: with both set to ours the result is exactly v, without the limit
    var rb = G.tagRb || G.rb, bodyV = rb.method("get_velocity").invoke();
    th.field("velocityEstimator").value.method("set_linearVelocity").invoke(v);
    rb.method("set_velocity").invoke(v);
    try { th.method("PerformSnowballThrowAuthority").invoke(); }
    finally { rb.method("set_velocity").invoke(bodyV); }
    // the game puts the item away when it really threw it. it doesn't outside a room: then only show our own
    var sent = !go.method("get_activeSelf").invoke();
    if (sent !== thrSent) { thrSent = sent; log("throw: " + (sent ? "sent by the game, everyone sees it" : "not in a room (or the game refused), only you see it")); }
    if (!sent) launchLocal(th, at, v, thr.def.g ? opt(function () { return X(th.field("snowballModelTransform").value.method("get_lossyScale").invoke())[0]; }, 1) : 1, thr.col);
    opt(function () { photonNet().method("SendAllOutgoingCommands").invoke(); }, null);
    if (p.throwType === "Random") { thrAway(); thrPick(now); if (thr) thr.readyAt = now + Math.max(300, p.throwRate * 1000); }
    else { thrHold(true); thr.readyAt = now + p.throwRate * 1000; }
}

// ---- projectile prefab lookup: scene path first, then the game's object pools themselves ----
function poolPrefab(n) {
    var c = projCache[n];
    if (c && !c.isNull()) return c;
    var pf = null;
    try { pf = gfind("Environment Objects/05Maze_PersistentObjects/GlobalObjectPools/" + n + "(PoolIndex=0)"); } catch (e) {}
    if (!pf || pf.isNull()) {
        pf = null;
        // lookUp has every pool. the pools list only has the scene's own, cosmetic projectiles are never added to it
        var all = objPools().field("lookUp").value, cnt = all.method("get_Count").invoke(), list = Il2Cpp.array(cs().class("SinglePool"), cnt);
        all.method("get_Values").invoke().method("CopyTo").invoke(list, 0);
        // exact first, then the name without its _Projectile suffix (prefabs get renamed between updates)
        var base = n.replace(/[_ ]?(Sticky)?Projectile.*$/i, "").toLowerCase(), loose = null, names = [];
        for (var i = 0; i < cnt && !pf; i++) {
            var o = list.get(i).field("objectToPool").value;
            if (!o || o.isNull()) continue;
            var nm = str(o.method("get_name").invoke());
            names.push(nm);
            if (nm === n) pf = o;
            else if (!loose && base.length > 3 && !/trail|impact|fx/i.test(nm) && nm.toLowerCase().indexOf(base) >= 0) loose = o;
        }
        if (!pf && loose) { pf = loose; log("projectile: " + n + " not found, using " + str(loose.method("get_name").invoke())); }
        if (!pf && !projCache.listed) { projCache.listed = true; log("projectile pools (" + names.length + "): " + names.filter(function (x) { return /proj/i.test(x); }).join(", ")); }
    }
    if (pf) projCache[n] = pf;
    return pf;
}

// ------------------------------------------------------------------------------------------
// v3.2: ports from the Seralyth Menu and hamburbur sources.
// Only self-affecting movement, rig poses, ESP styles and visuals were taken. Nothing here lags,
// crashes, kicks, reports or moves anybody else.
// ------------------------------------------------------------------------------------------
var FM = { force: 0, impulse: 1, velChange: 2, accel: 5 };
var port = { grap: {}, grapLine: {}, pullWas: {}, colOff: {}, bones: {}, lerpOrig: {} };
function vel() { return X(G.rb.method("get_velocity").invoke()); }
function setVel(v) { G.rb.method("set_velocity").invoke(v); }
function addForce(v, mode) { G.rb.method("AddForce", 2).invoke(v, mode); }
function headT() { return tr(G.tagger.field("headCollider").value); }
function bodyT() { return tr(G.tagger.field("bodyCollider").value); }
function fwdOf(t) { return X(t.method("get_forward").invoke()); }
function rightOf(t) { return X(t.method("get_right").invoke()); }
function upOf(t) { return X(t.method("get_up").invoke()); }
function flatNorm(v) { return norm3([v[0], 0, v[2]]); }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function rigT() { return tr(G.localRig); }
function rigTarget(name) { return G.localRig.field(name).value.field("rigTarget").value; }
// 1.1.155 never fills OwningNetPlayer in anymore, only creator
function rigNet(r) { var n = r.field("OwningNetPlayer").value; return n && !n.isNull() ? n : r.field("creator").value; }
function rigFps(r) { return opt(function () { return Number(r.field("fps").value); }, 0); }
function netPlat(net) { return opt(function () { return cstr(net.method("get_Platform").invoke()).toLowerCase(); }, "") || "?"; }
function actorOf(net) { return opt(function () { return Number(net.method("get_ActorNumber").invoke()); }, -1); }
function bodyScale() { return opt(function () { return Number(G.player.method("get_scale").invoke()) || 1; }, 1); }
function lookRot(dir) { return G.Quaternion.method("LookRotation", 1).invoke(dir); }
function destroyLater(go, s) { G.UObject.method("Destroy", 2).invoke(go, s); }
function destroyNow(go) { try { G.UObject.method("Destroy", 1).invoke(go); } catch (e) {} }
function asRuntime(o) { return (o && !o.isNull()) ? new Il2Cpp.Object(o.handle) : null; }
function locoMask() {
    if (G.locoMask === undefined) G.locoMask = opt(function () { return Number(G.player.field("locomotionEnabledLayers").value.field("m_Mask").value); }, -129);
    return G.locoMask;
}
// nearest hit along a ray: { point, normal, dist } or null
function rayHit(origin, dir, dist, mask) {
    var P = physics().class("UnityEngine.Physics");
    var hits = P.method("RaycastAll", 5).invoke(origin, dir, dist, mask === undefined ? locoMask() : mask, 1);   // only what hands can touch, 1 = no triggers (invisible zones)
    var best = null;
    for (var i = 0; hits && i < hits.length; i++) {
        var h = hits.get(i), d = Number(h.method("get_distance").invoke());
        if (!best || d < best.dist) best = { point: X(h.method("get_point").invoke()), normal: X(h.method("get_normal").invoke()), dist: d };
    }
    return best;
}
var gdCache = { t: 0, d: Infinity };
function groundDist() {
    var now = Date.now();
    if (now - gdCache.t < 16) return gdCache.d;
    gdCache.t = now;
    var h = rayHit(sub3(pos3(G.tagger.field("bodyCollider").value), [0, 0.2, 0]), [0, -1, 0], 512);
    gdCache.d = h ? h.dist : Infinity;
    return gdCache.d;
}
function handTouching(left) { return !!G.player.method("IsHandTouching").invoke(left); }
function lastHit() { var r = G.player.field("lastHitInfoHand").value; return { point: X(r.method("get_point").invoke()), normal: X(r.method("get_normal").invoke()) }; }
function handVel(left) {
    return opt(function () { return X(G.player.method("GetHandVelocityTracker").invoke(left).method("GetAverageVelocity").invoke(true, 0, false)); }, [0, 0, 0]);
}
function ctrlT(left) { return G.player.method("GetControllerTransform").invoke(left); }
function playTap(idx, left, vol) { try { G.localRig.method("PlayHandTapLocal").invoke(idx, left, vol); } catch (e) {} }

// ---- game mode context shared by the esp filters ----
var modeCache2 = { t: 0, m: null };
function activeMode() {
    var now = Date.now();
    if (now - modeCache2.t < 1000) return modeCache2.m;
    modeCache2.t = now;
    var o = { tag: null, hunt: null };
    try {
        var m = cs().class("GorillaGameModes.GameMode").method("get_ActiveGameMode").invoke();
        if (m && !m.isNull()) {
            var n = m.class.name;
            if (isA(m, "GorillaTagManager")) o.tag = m;
            if (n === "GorillaHuntManager") o.hunt = m;
            if (n === "GorillaFreezeTagManager") o.freeze = m;
            if (n === "GorillaGuardianManager") o.guardian = m;
            if (n === "GorillaPropHuntGameManager") o.prop = m;
            if (n === "GorillaPaintbrawlManager") o.paint = m;
        }
    } catch (e) {}
    modeCache2.m = o;
    return o;
}
function espCtx() {
    if (fr.ctx && Date.now() - fr.ctxAt < 100) return fr.ctx;
    var mode = activeMode(), me = null, meInf = false, myTarget = -1;
    try { me = localNet(); } catch (e) {}
    if (me && mode.tag) meInf = isInfected(mode.tag, me);
    if (me && mode.hunt) { try { var t = mode.hunt.method("GetTargetOf").invoke(me); if (t && !t.isNull()) myTarget = actorOf(t); } catch (e) {} }
    fr.ctxAt = Date.now();
    return fr.ctx = { tag: mode.tag, hunt: mode.hunt, me: me, meInf: meInf, myTarget: myTarget, mode: mode };
}
// what a player is in this game mode: { txt, col }, or null for plain infected / not infected
var roleCache = { t: 0, by: {} };
function modeRole(r, ctx) {
    if (!p.espModes || !ctx) return null;
    var now = Date.now(), k = r.handle.toString();
    if (now - roleCache.t > 250) { roleCache.t = now; roleCache.by = {}; }
    if (roleCache.by[k] === undefined) roleCache.by[k] = opt(function () { return modeRoleRaw(rigNet(r), ctx); }, null);
    return roleCache.by[k];
}
function modeRoleRaw(net, ctx) {
    var m = ctx.mode, is = function (o, name) { return !!o.method(name, 1).invoke(net); };
    if (m.freeze && is(m.freeze, "IsFrozen")) return { txt: "FROZEN", col: [0.3, 0.6, 1] };
    if (m.guardian && is(m.guardian, "IsPlayerGuardian")) return { txt: "GUARDIAN", col: [1, 0.8, 0.2] };
    if (m.prop && !isInfected(m.prop, net)) return { txt: "PROP", col: [1, 0.45, 0.8] };
    if (m.hunt) {
        if (ctx.myTarget >= 0 && actorOf(net) === ctx.myTarget) return { txt: "TARGET", col: [1, 0.8, 0.2] };
        if (ctx.me && m.hunt.method("IsTargetOf").invoke(net, ctx.me)) return { txt: "HUNTER", col: [1, 0.25, 0.25] };
    }
    if (m.paint) {
        var n = Number(m.paint.method("GetPlayerLives").invoke(net));
        if (n <= 0) return { txt: "OUT", col: [0.5, 0.5, 0.5] };
        // team bits of the status: 1 red, 2 blue (OnRedTeam has two one-argument overloads, so read the dictionary)
        var st = opt(function () { return m.paint.field("playerStatusDict").value.method("get_Item").invoke(actorOf(net)); }, 0), sn = String(st), sv = Number(st);
        return { txt: n + (n === 1 ? " LIFE" : " LIVES"), col: /Red/.test(sn) || (sv & 1) ? [1, 0.3, 0.3] : /Blue/.test(sn) || (sv & 2) ? [0.3, 0.55, 1] : [1, 1, 1] };
    }
    return null;
}
var ESP_KIND = { box: 0, line: 0.85, soft: 0.6 };
function espMat(kind, es) {
    if (!es.role) return espMats[kind + (es.inf ? "Infected" : "Normal")];
    var c = es.role.col, k = kind + c.join();
    if (espMats[k] === undefined) espMats[k] = overlayMat([c[0], c[1], c[2], ESP_KIND[kind] || p.espAlpha]);
    return espMats[k];
}
function espColOf(es, a) { return es.role ? es.role.col.concat(a) : palCol(es.inf ? p.espInfColor : p.espColor, a); }
// who to draw and whether they count as "the other side" (red colour)
function espShow(r, ctx) {
    if (!ctx) return { show: false, inf: false };
    var k = r.handle.toString(), c = fr.who[k];
    if (c && c.ctx === ctx && c.filter === p.espFilter) return c.e;   // a new ctx comes 10 times a second
    var e = espWho(r, ctx);
    if (e.show) e.role = modeRole(r, ctx);
    fr.who[k] = { ctx: ctx, filter: p.espFilter, e: e };
    return e;
}
function espWho(r, ctx) {
    var net = rigNet(r);
    if (p.espFilter === "Auto" && ctx.hunt && ctx.me) {
        var isT = ctx.myTarget >= 0 && actorOf(net) === ctx.myTarget;
        var huntsMe = !!opt(function () { return ctx.hunt.method("IsTargetOf").invoke(net, ctx.me); }, false);
        return { show: isT || huntsMe, inf: huntsMe };
    }
    var inf = ctx.tag ? isInfected(ctx.tag, net) : false;
    if (p.espFilter === "Everyone" || !ctx.tag) return { show: true, inf: inf };
    if (p.espFilter === "Infected Only") return { show: inf, inf: inf };
    if (p.espFilter === "Not Infected Only") return { show: !inf, inf: inf };
    return { show: inf !== ctx.meInf, inf: inf };   // Auto in an infection mode: the other team
}

// ------------------------------------------------------------------------------------------
// movement ports
// ------------------------------------------------------------------------------------------
function grappleHand(left, dt) {
    var key = left ? "L" : "R", hand = left ? G.leftHand : G.rightHand;
    if (input.grip(left ? 0 : 1)) {
        var hp = pos3(hand), hf = fwdOf(tr(hand));
        if (!port.grap[key]) {
            port.grap[key] = add3(hp, mul3(hf, 16));
            setVel(add3(vel(), mul3(hf, 5)));
            playTap(89, left, 0.5);
        } else setVel(add3(vel(), mul3(norm3(sub3(port.grap[key], hp)), 45 * dt)));
        if (!port.grapLine[key]) port.grapLine[key] = mkEspObj(overlayMat([1, 0.25, 0.25, 1]));
        setLine(port.grapLine[key], hp, port.grap[key]);
        setActive(port.grapLine[key], true);
    } else {
        port.grap[key] = null;
        if (port.grapLine[key]) setActive(port.grapLine[key], false);
    }
}
function grappleClear() {
    for (var k in port.grapLine) { if (port.grapLine[k]) destroyNow(port.grapLine[k].go); }
    port.grapLine = {}; port.grap = {};
}
function pearlClear() {
    if (port.pearl) destroyNow(port.pearl.go);
    port.pearl = null; port.pearlRb = null;
}
function pearlStep(now) {
    var held = input.grip(1) ? 1 : (input.grip(0) ? 0 : -1);
    if (held >= 0) {
        if (!port.pearl) {
            port.pearl = mkEspObj(overlayMat([0.1, 0.35, 0.3, 1]), 0);
            tr(port.pearl.go).method("set_localScale").invoke([0.08, 0.08, 0.08]);
        }
        if (port.pearlRb) { destroyNow(port.pearlRb); port.pearlRb = null; }
        port.pearlLeft = held === 0;
        tr(port.pearl.go).method("set_position").invoke(pos3(held === 0 ? G.leftHand : G.rightHand));
        return;
    }
    if (!port.pearl) return;
    if (!port.pearlRb) {
        port.pearlRb = addComp(port.pearl.go, physics().class("UnityEngine.Rigidbody"));
        port.pearlRb.method("set_velocity").invoke(handVel(port.pearlLeft));
        port.pearlAt = now;
    }
    var pv = X(port.pearlRb.method("get_velocity").invoke());
    var pp = pos3(port.pearl.go);
    var hit = len3(pv) > 0.01 ? rayHit(pp, norm3(pv), 0.25) : null;
    if (hit || now - port.pearlAt > 8000 || pp[1] < -500) {
        if (hit) { teleportTo(pp); playTap(84, port.pearlLeft, 1); }
        pearlClear();
        return;
    }
    port.pearlRb.method("AddForce", 2).invoke([0, 6.66, 0], FM.accel);   // Seralyth: the pearl falls slower than a rock
}
function frozPlat(left) {
    var ct = ctrlT(left);
    var go = G.GameObject.method("CreatePrimitive").invoke(3);
    var t = tr(go);
    t.method("set_position").invoke(add3(pos3(ct), mul3(rightOf(ct), left ? 0.05 : -0.05)));
    t.method("set_rotation").invoke(ct.method("get_rotation").invoke());
    t.method("set_localScale").invoke([0.015, 0.28, 0.28]);
    try { getComp(go, G.Renderer).method("get_material").invoke().method("set_color").invoke([0.6, 0.85, 1, 1]); } catch (e) {}
    addComp(go, cs().class("GorillaSurfaceOverride")).field("overrideIndex").value = 61;   // 61 = ice
    destroyLater(go, 1.0);
}
function pullHand(left) {
    if (!input.grip(left ? 0 : 1)) return;
    var touching = handTouching(left), was = !!port.pullWas[left];
    if (!touching && was) {
        var n = lastHit().normal, d = vel(); d = [d[0], 0, d[2]];
        var mag = len3(d);
        if (mag > 0.01) {
            var proj = sub3(d, mul3(n, dot3(d, n)));
            var amt = mag / (G.player.field("maxJumpSpeed").value || 6.5) * (p.pullPower * 5) * bodyScale();
            tr(G.player).method("set_position").invoke(add3(pos3(G.player), mul3(norm3(proj), amt)));
        }
    }
    port.pullWas[left] = touching;
}
function colToggle(name, off) {
    var was = !!port.colOff[name];
    if (off === was) return;
    G.tagger.field(name).value.method("set_enabled").invoke(!off);
    port.colOff[name] = off;
}
function bouncySet(on) {
    var mat = G.tagger.field("bodyCollider").value.method("get_material").invoke();
    if (on) {
        if (!port.bouncyOrig) port.bouncyOrig = { b: mat.method("get_bounciness").invoke(), c: mat.method("get_bounceCombine").invoke(), f: mat.method("get_dynamicFriction").invoke() };
        mat.method("set_bounciness").invoke(1); mat.method("set_bounceCombine").invoke(3); mat.method("set_dynamicFriction").invoke(0);
    } else if (port.bouncyOrig) {
        var o = port.bouncyOrig; port.bouncyOrig = null;
        mat.method("set_bounciness").invoke(o.b); mat.method("set_bounceCombine").invoke(o.c); mat.method("set_dynamicFriction").invoke(o.f);
    }
    port.bouncyOn = on;
}
function airSwimStep() {
    if (!p.airSwim) { if (port.swim) { destroyNow(port.swim); port.swim = null; } return; }
    if (!port.swim) {
        var src = gfind("Environment Objects/LocalObjects_Prefab/ForestToBeach/ForestToBeach_Prefab_V4/ForestToBeach_Geo/CaveWaterVolume");
        if (!src || src.isNull()) {
            if (!seenErr.airswim) { seenErr.airswim = "cave water volume not found"; notify("Air Swim: cave water not found, walk towards the beach once and try again"); }
            return;
        }
        var inst = pickM(G.UObject, G.UObject, "Instantiate", 1, function (ps) { return ps[0].type.name === "UnityEngine.Object"; }).invoke(src);
        var go = asRuntime(inst);
        if (!go) throw new Error("Instantiate returned nothing");
        tr(go).method("set_localScale").invoke([5, 5, 5]);
        try { var rd = getComp(go, G.Renderer); if (rd) rd.method("set_enabled").invoke(false); } catch (e) {}
        port.swim = go;
    }
    tr(port.swim).method("set_position").invoke(add3(pos3(G.tagger.field("headCollider").value), [0, 2.5, 0]));
}

function portMovementStep(dt, now) {
    var pl = G.player, head = headT();

    if (p.joyFly) {   // Seralyth JoystickFly
        var js = input.stick(0);
        if (Math.abs(js[0]) > 0.3 || Math.abs(js[1]) > 0.3) {
            var mv = add3(mul3(fwdOf(head), dt * js[1] * p.flySpeed), mul3(rightOf(head), dt * js[0] * p.flySpeed));
            tr(pl).method("set_position").invoke(add3(pos3(pl), mv));
            setVel([0, 0, 0]);
        }
    }
    if (p.barkFly) {   // hamburbur BarkFly
        addForce([0, 9.81, 0], FM.accel);
        var xz = input.stick(0), ry = input.stick(1)[1];
        var bt = bodyT(), bf = flatNorm(fwdOf(bt)), br = flatNorm(rightOf(bt));
        var bob = (Math.abs(xz[0]) < 0.05 && Math.abs(xz[1]) < 0.05) ? Math.sin(now / 400) * 0.03 : 0;
        var want = mul3(add3(add3(mul3(br, xz[0]), [0, ry + bob, 0]), mul3(bf, xz[1])), p.flySpeed);
        var cur = vel();
        setVel(add3(cur, mul3(sub3(want, cur), 0.125)));
    }
    if (p.drive) {   // Seralyth Drive / hamburbur Car
        var j = input.stick(0), dd = port.driveDir || [0, 0];
        dd = [dd[0] + (j[0] - dd[0]) * 0.05, dd[1] + (j[1] - dd[1]) * 0.05];
        port.driveDir = dd;
        if ((Math.abs(dd[0]) > 0.05 || Math.abs(dd[1]) > 0.05) && groundDist() < 0.2) {
            var bt2 = bodyT();
            var tv = mul3(add3(mul3(fwdOf(bt2), dd[1]), mul3(rightOf(bt2), dd[0])), p.driveSpeed), cv = vel();
            setVel([tv[0], cv[1], tv[2]]);
        }
    } else port.driveDir = null;
    if (p.drStrange && input.grip(0) && input.grip(1)) {   // hamburbur DrStrangeFly
        addForce(mul3(sub3(pos3(G.rightHand), pos3(G.leftHand)), p.flySpeed / 20), FM.velChange);
        addForce([0, 9.81, 0], FM.accel);
    }
    if (p.grapple) { grappleHand(true, dt); grappleHand(false, dt); }
    else if (port.grap.L || port.grap.R || port.grapLine.L || port.grapLine.R) grappleClear();
    if (p.enderPearl) pearlStep(now); else if (port.pearl) pearlClear();

    if (p.reverseVel) {
        var rv = btnHeld(p.reverseBtn);
        if (rv && !port.revPrev && now - (port.revAt || 0) > 500) { port.revAt = now; setVel(mul3(vel(), -1)); }
        port.revPrev = rv;
    }
    if (p.longJump && btnHeld(p.longJumpBtn)) {   // Seralyth PlayspaceAbuse
        if (!port.lj) { var v0 = vel(); port.lj = { until: now + 500, v: v0, step: [v0[0] * 0.004, 0, v0[2] * 0.004] }; }
        if (now < port.lj.until) setVel(port.lj.v);
        tr(pl).method("set_position").invoke(add3(pos3(pl), mul3(port.lj.step, dt * 90)));
    } else port.lj = null;
    if (p.flickJump && btnHeld(p.flickBtn)) ctrlT(false).method("set_position").invoke(add3(pos3(G.rightHand), [0, -1.5, 0]));
    if (p.bunnyHop && groundDist() < 0.15) {
        var cb = vel();
        setVel([cb[0], Number(pl.method("get_jumpMultiplier").invoke()) * 2.727272727, cb[2]]);
    }
    if (p.strafe && groundDist() > 0.3) {
        var sv = mul3(flatNorm(fwdOf(bodyT())), pl.field("maxJumpSpeed").value), cs2 = vel();
        setVel([sv[0], cs2[1], sv[2]]);
    }
    if (p.featherFall) {
        var fv = vel();
        if (len3(fv) > 0.1 || groundDist() > 0.2) {
            fv = sub3(fv, mul3(fv, 4 * dt));
            if (groundDist() < 0.15 && fv[1] < 0) fv[1] = Math.max(fv[1], -2);
            setVel(fv);
        }
    }
    if (p.bouncy !== !!port.bouncyOn) bouncySet(p.bouncy);
    if (p.pullMod) { pullHand(true); pullHand(false); } else port.pullWas = {};
    if (p.groundHelper && input.grip(1)) { var gv = vel(); if (gv[1] > 0) setVel([gv[0], 0, gv[2]]); }
    if (p.wallAssist) {   // hamburbur WallAssist
        if (handTouching(true) || handTouching(false)) port.wallHit = lastHit();
        if (port.wallHit && input.grip(0)) addForce(mul3(port.wallHit.normal, -p.wallAssistPow), FM.accel);
    } else port.wallHit = null;
    if (p.frozone && now - (port.frozAt || 0) > 50) {
        port.frozAt = now;
        if (input.grip(1)) frozPlat(false);
        if (input.grip(0)) frozPlat(true);
    }
    airSwimStep();
    colToggle("bodyCollider", !!p.noBodyCol);
    colToggle("headCollider", !!p.noHeadCol);
}

// ------------------------------------------------------------------------------------------
// rig poses (the rig is switched off and posed by hand, like Seralyth's Movement.*Rig mods)
// ------------------------------------------------------------------------------------------
var RIG_POSES = { "Helicopter": 1, "Beyblade": 1, "Still Beyblade": 1, "Fan": 1, "Dance": 1, "Griddy": 1, "Chicken": 1, "Paralyze": 1, "Minecraft": 1, "Ghost Animations": 1, "Bees": 1 };
function setP(t, v) { t.method("set_position").invoke(v); }
function setR(t, q) { t.method("set_rotation").invoke(q); }
function getP(t) { return X(t.method("get_position").invoke()); }
function getR(t) { return t.method("get_rotation").invoke(); }
function rigPose(m, now, dt) {
    var rt = rigT(), bc = bodyT();
    var bpos = getP(bc), brot = getR(bc), bup = upOf(bc), bright = rightOf(bc), bfwd = fwdOf(bc);
    var lh = rigTarget("leftHand"), rh = rigTarget("rightHand"), hd = rigTarget("head");
    var t = now / 1000;
    function wideArms(spread) {
        var rp = getP(rt), rr = rightOf(rt), rrot = getR(rt);
        setP(lh, add3(rp, mul3(rr, -spread))); setP(rh, add3(rp, mul3(rr, spread)));
        setR(hd, rrot); setR(lh, rrot); setR(rh, rrot);
    }
    function spinY(deg) { setR(rt, qmul(getR(rt), euler(0, deg, 0))); }
    switch (m) {
        case "Helicopter":
            setP(rt, add3(getP(rt), [0, 3 * dt, 0])); spinY(600 * dt); wideArms(1); break;
        case "Beyblade":
            setP(rt, add3(bpos, [0, 0.15, 0])); spinY(600 * dt); wideArms(1); break;
        case "Still Beyblade":
            if (!port.stillPos) port.stillPos = add3(bpos, [0, 0.15, 0]);
            setP(rt, port.stillPos); spinY(600 * dt); wideArms(1); break;
        case "Fan": {
            setP(rt, add3(bpos, [0, 0.15, 0])); setR(rt, brot);
            var rp = getP(rt), rr = rightOf(rt), ru = upOf(rt), rrot = getR(rt);
            var sw = add3(mul3(ru, Math.cos(t * 15) * 2), mul3(rr, Math.sin(t * 15) * 2));
            setP(lh, add3(rp, sw)); setP(rh, sub3(rp, sw));
            setR(hd, rrot); setR(lh, rrot); setR(rh, rrot);
            break;
        }
        case "Dance": {
            var ph = t * 4.5;
            var off = add3(mul3(bright, Math.cos(ph) * 0.3), [0, Math.abs(Math.sin(ph) * 0.2), 0]);
            setP(rt, add3(add3(bpos, [0, 0.15, 0]), off)); setR(rt, brot); setR(hd, brot);
            var rp2 = getP(rt), rf = fwdOf(rt), rr2 = rightOf(rt), ru2 = upOf(rt);
            setP(lh, add3(add3(add3(rp2, mul3(rf, 0.2)), mul3(rr2, -0.4)), mul3(ru2, 0.3 + Math.sin(ph) * 0.2)));
            setP(rh, add3(add3(add3(rp2, mul3(rf, 0.2)), mul3(rr2, 0.4)), mul3(ru2, 0.3 - Math.sin(ph) * 0.2)));
            setR(lh, brot); setR(rh, brot);
            break;
        }
        case "Griddy": {
            var ph2 = t * 9;
            setP(rt, add3(getP(rt), mul3(fwdOf(rt), 5 * dt)));
            var rrot3 = getR(rt), rp3 = getP(rt), rf3 = fwdOf(rt), rr3 = rightOf(rt), ru3 = upOf(rt);
            setR(hd, rrot3);
            var swing = add3(mul3(rf3, 0.5 * Math.cos(ph2)), mul3(ru3, -0.5 * Math.abs(Math.sin(ph2))));
            setP(lh, add3(add3(rp3, mul3(rr3, -0.33)), swing)); setP(rh, add3(add3(rp3, mul3(rr3, 0.33)), swing));
            setR(lh, rrot3); setR(rh, rrot3);
            break;
        }
        case "Chicken":
            setP(rt, add3(bpos, [0, 0.15, 0])); setR(rt, brot); setR(hd, getR(headT()));
            setP(lh, add3(add3(bpos, mul3(bright, 0.2)), mul3(bup, -0.2)));
            setP(rh, add3(add3(bpos, mul3(bright, -0.2)), mul3(bup, -0.2)));
            setR(lh, brot); setR(rh, brot);
            break;
        case "Paralyze": {
            setP(rt, add3(bpos, [0, 0.15, 0])); setR(rt, brot); setR(hd, getR(headT()));
            setP(lh, add3(add3(bpos, mul3(bright, -0.08)), mul3(bup, 0.12)));
            setP(rh, add3(add3(bpos, mul3(bright, 0.08)), mul3(bup, 0.12)));
            var flip = qmul(brot, euler(0, 180, 180));
            setR(lh, flip); setR(rh, flip);
            break;
        }
        case "Minecraft": {
            setP(rt, add3(bpos, [0, 0.15, 0])); setR(rt, brot); setR(hd, brot); setR(lh, brot); setR(rh, brot);
            var down = mul3(bup, -1), sw2 = input.trigger(1) > 0.6 ? Math.sin(t * 9) : 0;
            setP(lh, add3(add3(add3(bpos, mul3(bright, -0.25)), down), mul3(bfwd, sw2)));
            setP(rh, add3(add3(add3(bpos, mul3(bright, 0.25)), down), mul3(bfwd, -sw2)));
            if (input.secondary(1)) {
                var rhT = tr(G.rightHand), aim = norm3(add3(fwdOf(rhT), mul3(upOf(rhT), -1)));
                setP(rh, add3(add3(bpos, mul3(bright, 0.25)), mul3(aim, 2)));
                setR(rh, getR(rhT));
            }
            break;
        }
        case "Ghost Animations": ghostAnim(dt); break;
        case "Bees": {   // J0ker Bees: your rig hops between random players like the bees ghost
            if (now - (port.beesAt || 0) < 777) break;
            port.beesAt = now;
            var others = otherRigs();
            if (!others.length) break;
            var tp = rigPos(others[Math.floor(Math.random() * others.length)]);
            setP(rt, add3(tp, [0, 1, 0])); setP(lh, tp); setP(rh, tp);
            break;
        }
    }
}
// backflip / frontflip / cartwheels / spin: the rig copies your real pose, hops and turns over once around its middle
var fl = { dir: null, at: 0, held: false }, TRICKS = [["backflipBtn", [-1, 0, 0]], ["frontflipBtn", [1, 0, 0]], ["cartLBtn", [0, 0, 1]], ["cartRBtn", [0, 0, -1]], ["spinBtn", [0, 1, 0]]];
function flipAnimStep(now) {
    var dir = (TRICKS.filter(function (k) { return bindDown(p[k[0]]); })[0] || [])[1] || null, press = dir && !fl.held, taken = gunRigMoved || selfMoved || aimRigMoved || pg.moved;
    fl.held = !!dir;
    // a rig that's already off belongs to ghost / invisible / another mod
    if (press && !fl.dir && !taken && !sp.on && p.rigMode === "Normal" && !p.grabRig && G.localRig.method("get_enabled").invoke()) { fl.dir = dir; fl.at = now; }
    if (!fl.dir) return;
    if (taken) { fl.dir = null; return; }   // a gun has the rig now and switches it back on itself
    var u = (now - fl.at) / 700;
    if (u >= 1) { fl.dir = null; G.localRig.method("set_enabled").invoke(true); return; }
    G.localRig.method("set_enabled").invoke(false);
    var t = rigT(), rot = getR(bodyT()), hop = [0, Math.sin(Math.PI * u) * 0.8, 0];
    setP(t, add3(bodyPos(), add3(hop, [0, 0.15, 0]))); setR(t, rot);
    setR(rigTarget("head"), getR(headT()));
    [["leftHand", G.leftHand], ["rightHand", G.rightHand]].forEach(function (h) { var o = rigTarget(h[0]), src = tr(h[1]); setP(o, add3(getP(src), hop)); setR(o, getR(src)); });
    var turn = mul3(fl.dir, 360 * u * u * (3 - 2 * u));
    setR(t, qmul(rot, euler(turn[0], turn[1], turn[2])));   // head and hands are children of the rig, they turn with it
}
// the rig trails behind your real head and hands, snappy and slow like the ghost
function ghostAnim(dt) {
    var hc = headT(), lt = tr(G.leftHand), rtT = tr(G.rightHand);
    var cur = { hp: getP(hc), hr: getR(hc), lp: getP(lt), lr: getR(lt), rp: getP(rtT), rr: getR(rtT) };
    var g = port.ghost;
    if (!g) { g = port.ghost = cur; return; }
    var Q = G.Quaternion, posStep = 0.9 * dt, rotStep = 180 * dt;
    function chasePos(k) { var d = sub3(cur[k], g[k]); if (len3(d) > 0.05) g[k] = add3(g[k], mul3(norm3(d), Math.min(posStep, len3(d)))); }
    function chaseRot(k) {
        var ang = Number(Q.method("Angle").invoke(g[k], cur[k]));
        if (ang > 11.5) g[k] = Q.method("RotateTowards").invoke(g[k], cur[k], rotStep);
    }
    chasePos("hp"); chasePos("lp"); chasePos("rp"); chaseRot("hr"); chaseRot("lr"); chaseRot("rr");
    var rt = rigT();
    var yaw = X(g.hr.method("get_eulerAngles").invoke())[1];
    setP(rt, sub3(g.hp, [0, 0.15, 0])); setR(rt, euler(0, yaw, 0));
    setR(rigTarget("head"), g.hr);
    setP(rigTarget("leftHand"), g.lp); setP(rigTarget("rightHand"), g.rp);
    setR(rigTarget("leftHand"), g.lr); setR(rigTarget("rightHand"), g.rr);
}

// ------------------------------------------------------------------------------------------
// player gun: orbit / follow / piggyback a player you aim at
// ------------------------------------------------------------------------------------------
var pg = { target: null, moved: false };
function pgRelease() { if (pg.moved) { G.localRig.method("set_enabled").invoke(true); pg.moved = false; } }
function pgClear() {
    pg.target = null;
    try { pgRelease(); } catch (e) {}
}
function playerGunStep(now, dt) {
    if (p.playerGun === "Off" || !lk) { pgRelease(); pg.target = null; return; }
    if (lk.newLock) { GUN.fired(); pg.target = lk.hit.rig; }
    var rigs = otherRigs();
    if (!pg.target) return;
    var still = false;
    for (var i = 0; i < rigs.length; i++) if (rigs[i].handle.equals(pg.target.handle)) still = true;
    if (!still) { pg.target = null; pgRelease(); return; }
    var tpos = rigPos(pg.target);
    if (p.playerGun === "Piggyback") { teleportTo(add3(tpos, [0, 0.5, 0])); return; }
    if (p.playerGun === "Stare") {
        pgRelease();
        var hd = rigTarget("head");
        pickM(hd, hd.class, "LookAt", 1, function (ps) { return ps[0].type.name === "UnityEngine.Vector3"; }).invoke(rigPart(pg.target, "head"));
        return;
    }
    if (p.playerGun === "Copy") {   // J0ker CopyMovementGun: your rig mirrors theirs
        G.localRig.method("set_enabled").invoke(false); pg.moved = true;
        var trt = tr(pg.target), th2 = pg.target.field("head").value.field("rigTarget").value;
        setP(rigT(), getP(trt)); setR(rigT(), getR(trt));
        setP(rigTarget("head"), getP(th2)); setR(rigTarget("head"), getR(th2));
        var tl = tr(pg.target.field("leftHandTransform").value), trh = tr(pg.target.field("rightHandTransform").value);
        setP(rigTarget("leftHand"), getP(tl)); setR(rigTarget("leftHand"), getR(tl));
        setP(rigTarget("rightHand"), getP(trh)); setR(rigTarget("rightHand"), getR(trh));
        return;
    }
    if (p.playerGun === "Vomit") {   // J0ker VomitGun
        G.localRig.method("set_enabled").invoke(false); pg.moved = true;
        setP(rigT(), tpos); setR(rigT(), getR(tr(pg.target)));
        if (now - lastSplash > 300) {
            lastSplash = now;
            var hh = rigTarget("head");
            sendRPC("RPC_PlaySplashEffect", [hh.method("get_position").invoke(), hh.method("get_rotation").invoke(), { f: 1.0 }, { f: 0.5 }, { b: true }, { b: false }]);
        }
        return;
    }
    G.localRig.method("set_enabled").invoke(false); pg.moved = true;
    var rt = rigT();
    if (p.playerGun === "Orbit") {
        var ang = now / 1000 * 4.5;
        setP(rt, add3(tpos, [Math.cos(ang), 0.5, Math.sin(ang)]));
        setR(rt, lookRot(sub3(tpos, getP(rt))));
        var rp = getP(rt), rr = rightOf(rt), rrot = getR(rt);
        setP(rigTarget("leftHand"), add3(rp, mul3(rr, -1))); setP(rigTarget("rightHand"), add3(rp, rr));
        setR(rigTarget("head"), rrot); setR(rigTarget("leftHand"), rrot); setR(rigTarget("rightHand"), rrot);
    } else {   // Follow: the rig flies over to them and hovers at their side
        var goal = add3(tpos, [0, 0.3, 0]), rp2 = getP(rt), d = sub3(goal, rp2), L = len3(d);
        if (L > 0.6) setP(rt, add3(rp2, mul3(norm3(d), Math.min(L - 0.5, 6 * dt))));
        var face = flatNorm(sub3(tpos, getP(rt)));
        if (len3(face) > 0.01) setR(rt, lookRot(face));
        var rp3 = getP(rt), rrot3 = getR(rt), rf = fwdOf(rt), rr3 = rightOf(rt);
        setR(rigTarget("head"), rrot3);
        setP(rigTarget("leftHand"), add3(add3(rp3, mul3(rf, 0.3)), mul3(rr3, -0.2))); setP(rigTarget("rightHand"), add3(add3(rp3, mul3(rf, 0.3)), mul3(rr3, 0.2)));
        setR(rigTarget("leftHand"), rrot3); setR(rigTarget("rightHand"), rrot3);
    }
}

// ------------------------------------------------------------------------------------------
// player ports: tap volume, flip hands, auto clicker
// ------------------------------------------------------------------------------------------
function portPlayerStep(now) {
    if (p.tapVol !== (port.tapMode || "Normal")) {
        if (port.tapBase === undefined) port.tapBase = G.tagger.field("handTapVolume").value;
        G.tagger.field("handTapVolume").value = p.tapVol === "Loud" ? 99999 : (p.tapVol === "Silent" ? 0 : port.tapBase);
        port.tapMode = p.tapVol;
    }
    if (p.flipHands) {
        var lp = pos3(G.leftHand), rp = pos3(G.rightHand), lr = getR(tr(G.leftHand)), rr = getR(tr(G.rightHand));
        var cl = ctrlT(true), cr = ctrlT(false);
        setP(cr, lp); setP(cl, rp); setR(cr, lr); setR(cl, rr);
    }
    if (p.autoClick) {
        port.click = !port.click;
        var cp = cs().class("ControllerInputPoller").field("instance").value, v = port.click ? 1 : 0;
        if (input.trigger(0) > 0.5) { cp.field("leftControllerIndexFloat").value = v; var lm = G.localRig.field("leftHand").value; lm.field("calcT").value = v; lm.method("MapMyFinger").invoke(1); }
        if (input.trigger(1) > 0.5) { cp.field("rightControllerIndexFloat").value = v; var rm = G.localRig.field("rightHand").value; rm.field("calcT").value = v; rm.method("MapMyFinger").invoke(1); }
    }
}

// ------------------------------------------------------------------------------------------
// extra esp: hollow boxes, beacons, breadcrumbs, jump + hitbox predictions, bone esp, voice esp
// ------------------------------------------------------------------------------------------
var ex = { hollow: {}, beacon: {}, trail: {}, jump: {}, hit: {}, voice: {}, live: false };
function exObj(map, key, make) { var o = map[key]; if (!o) { o = make(); map[key] = o; } return o; }
function exPrune(map, seen, kill) {
    for (var k in map) if (!seen[k]) { try { kill(map[k]); } catch (e) {} delete map[k]; }
}
function killEsp(o) { destroyNow(o.go); }
function mkHollow(mat) { var ls = []; for (var i = 0; i < 4; i++) ls.push(mkEspObj(mat)); return { lines: ls }; }
function killHollow(h) { for (var i = 0; i < h.lines.length; i++) destroyNow(h.lines[i].go); }
function mkTrail(r, mat) {
    var go = newGO("GTTrail");
    var ht = r.field("head").value.field("rigTarget").value;
    tr(go).method("SetParent", 2).invoke(ht, false);
    tr(go).method("set_localPosition").invoke([0, 0, 0]);
    var tl = addComp(go, core().class("UnityEngine.TrailRenderer"));
    tl.method("set_time").invoke(5.0);
    tl.method("set_minVertexDistance").invoke(0.05);
    tl.method("set_startWidth").invoke(0.025); tl.method("set_endWidth").invoke(0.01);
    if (mat) tl.method("set_sharedMaterial").invoke(mat);
    return { go: go, tl: tl, mat: mat };
}
function mkArc(mat) {
    var go = newGO("GTArc");
    var lr = addComp(go, core().class("UnityEngine.LineRenderer"));
    lr.method("set_useWorldSpace").invoke(true);
    lr.method("set_positionCount").invoke(12);
    lr.method("set_startWidth").invoke(0.02); lr.method("set_endWidth").invoke(0.02);
    if (mat) lr.method("set_sharedMaterial").invoke(mat);
    return { go: go, lr: lr, mat: mat, at: 0 };
}
function trailColor(o, mat) { if (mat && o.mat !== mat) { try { o.tl.method("set_sharedMaterial").invoke(mat); } catch (e) {} o.mat = mat; } }
function arcColor(o, mat) { if (mat && o.mat !== mat) { try { o.lr.method("set_sharedMaterial").invoke(mat); } catch (e) {} o.mat = mat; } }
function bonesSet(r, on, col) {
    var key = r.handle.toString();
    var sk = r.field("skeleton").value;
    if (!sk || sk.isNull()) return;
    var rend = sk.field("renderer").value;
    if (!rend || rend.isNull()) return;
    if (on) {
        if (!port.bones[key]) {
            if (!guiShader) guiShader = core().class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("GUI/Text Shader"));
            var mat = rend.method("get_material").invoke();
            port.bones[key] = { sk: sk, rend: rend, mat: mat, shader: mat.method("get_shader").invoke(), en: !!sk.method("get_enabled").invoke(), ren: !!rend.method("get_enabled").invoke() };
            mat.method("set_shader").invoke(guiShader);
            sk.method("set_enabled").invoke(true); rend.method("set_enabled").invoke(true);
        }
        port.bones[key].mat.method("set_color").invoke(col);
    } else if (port.bones[key]) {
        var b = port.bones[key]; delete port.bones[key];
        try { b.mat.method("set_shader").invoke(b.shader); b.sk.method("set_enabled").invoke(b.en); b.rend.method("set_enabled").invoke(b.ren); } catch (e) {}
    }
}
function bonesClear() { for (var k in port.bones) { var b = port.bones[k]; try { b.mat.method("set_shader").invoke(b.shader); b.sk.method("set_enabled").invoke(b.en); b.rend.method("set_enabled").invoke(b.ren); } catch (e) {} } port.bones = {}; }
function exClear() {
    exPrune(ex.hollow, {}, killHollow); exPrune(ex.beacon, {}, killEsp); exPrune(ex.trail, {}, killEsp);
    exPrune(ex.jump, {}, killEsp); exPrune(ex.hit, {}, killEsp); exPrune(ex.voice, {}, killEsp);
    bonesClear();
    ex.live = false;
}
function espExtraStep(now, dt) {
    var any = p.espHollow || p.espBeacons || p.espTrails || p.espJump || p.espHitbox || p.espBones || p.voiceEsp;
    if (!any) { if (ex.live) exClear(); return; }
    ex.live = true;
    espInit();
    var rigs = otherRigs(), ctx = espCtx(), head = myHead();
    var seen = { hollow: {}, beacon: {}, trail: {}, jump: {}, hit: {}, voice: {} };
    for (var i = 0; i < rigs.length && i < ESP_MAX; i++) {
        var r = rigs[i], key = r.handle.toString();
        var es = espShow(r, ctx);
        if (p.espBones) bonesSet(r, true, espColOf(es, 1));
        if (!es.show) continue;
        var bpos = espPos(r);
        var line = espMat("line", es), soft = espMat("soft", es);

        if (p.espHollow) {
            seen.hollow[key] = 1;
            var hb = exObj(ex.hollow, key, function () { return mkHollow(line); });
            var toHead = norm3(sub3(head, bpos)), rgt = norm3(cross3([0, 1, 0], toHead)), up = norm3(cross3(toHead, rgt));
            if (len3(rgt) < 0.01) rgt = [1, 0, 0];
            var c = [add3(add3(bpos, mul3(rgt, -0.25)), mul3(up, 0.3)), add3(add3(bpos, mul3(rgt, 0.25)), mul3(up, 0.3)),
                     add3(add3(bpos, mul3(rgt, 0.25)), mul3(up, -0.3)), add3(add3(bpos, mul3(rgt, -0.25)), mul3(up, -0.3))];
            for (var e = 0; e < 4; e++) { espMatFor(hb.lines[e], line); setLine(hb.lines[e], c[e], c[(e + 1) % 4]); setActive(hb.lines[e], true); }
        }
        if (p.espBeacons) {
            seen.beacon[key] = 1;
            var bc = exObj(ex.beacon, key, function () { return mkEspObj(line); });
            espMatFor(bc, line); setLine(bc, sub3(bpos, [0, 60, 0]), add3(bpos, [0, 60, 0])); setActive(bc, true);
        }
        if (p.espTrails) {
            seen.trail[key] = 1;
            var tl = exObj(ex.trail, key, function () { return mkTrail(r, soft); });
            trailColor(tl, soft);
        }
        if (p.espJump || p.espHitbox) {
            var v = opt(function () { return X(r.method("LatestVelocity").invoke()); }, [0, 0, 0]), spd = len3(v);
            if (p.espJump) {
                seen.jump[key] = 1;
                var arc = exObj(ex.jump, key, function () { return mkArc(line); });
                arcColor(arc, line);
                if (spd < 1.5) arc.lr.method("set_enabled").invoke(false);
                else if (now - arc.at > 50) {
                    arc.at = now;
                    arc.lr.method("set_enabled").invoke(true);
                    var pp = opt(function () { return X(r.method("get_syncPos").invoke()); }, bpos), pv = v.slice();
                    for (var k = 0; k < 12; k++) {
                        arc.lr.method("SetPosition").invoke(k, pp);
                        pp = add3(pp, mul3(pv, 0.08)); pv = add3(pv, [0, -9.81 * 0.08, 0]);
                    }
                }
            }
            if (p.espHitbox) {
                seen.hit[key] = 1;
                var hx = exObj(ex.hit, key, function () { return mkEspObj(soft, 1); });
                espMatFor(hx, soft);
                if (spd > 1) {
                    place(hx, add3(bpos, mul3(v, 0.5)), null, [0.4, 0.45, 0.4]);
                    setActive(hx, true);
                } else setActive(hx, false);
            }
        }
        if (p.voiceEsp) {
            var loud = opt(function () { return Number(r.field("mySpeakerLoudness").value.field("loudness").value); }, 0);
            var size = clamp(loud * 3, 0, 0.5);
            if (size > 0.03) {
                seen.voice[key] = 1;
                var vo = exObj(ex.voice, key, function () { return mkEspObj(soft, 0); });
                espMatFor(vo, soft);
                place(vo, add3(espPos(r, "head"), [0, 0.3, 0]), null, [size, size, size]);
                setActive(vo, true);
            }
        }
    }
    exPrune(ex.hollow, seen.hollow, killHollow); exPrune(ex.beacon, seen.beacon, killEsp); exPrune(ex.trail, seen.trail, killEsp);
    exPrune(ex.jump, seen.jump, killEsp); exPrune(ex.hit, seen.hit, killEsp); exPrune(ex.voice, seen.voice, killEsp);
    if (!p.espBones && Object.keys(port.bones).length) bonesClear();
    else if (p.espBones) { var live = {}; for (var j = 0; j < rigs.length; j++) live[rigs[j].handle.toString()] = 1; for (var bk in port.bones) if (!live[bk]) delete port.bones[bk]; }
}

// ---- x-ray: hide every scene renderer while the button is held ----
var xr = { off: [], held: false };
function xrayStep() {
    var want = p.xray && btnHeld(p.xrayBtn);
    if (want === xr.held) return;
    xr.held = want;
    if (want) {
        var arr = findObjs(G.Renderer);
        if (!arr) return;
        xr.off = [];
        for (var i = 0; i < arr.length; i++) {
            var rd = arr.get(i);
            try {
                if (rd.class.name === "SkinnedMeshRenderer") continue;
                if (!rd.method("get_enabled").invoke()) continue;
                var m = rd.method("get_sharedMaterial").invoke();
                if (m && !m.isNull() && Number(m.method("get_renderQueue").invoke()) >= 4000) continue;   // our own esp objects
                rd.method("set_enabled").invoke(false);
                xr.off.push(rd);
            } catch (e) {}
        }
        log("x-ray: hid " + xr.off.length + " renderers");
    } else xrayRestore();
}
function xrayRestore() {
    for (var i = 0; i < xr.off.length; i++) { try { xr.off[i].method("set_enabled").invoke(true); } catch (e) {} }
    xr.off = []; xr.held = false;
}

// ------------------------------------------------------------------------------------------
// world + misc ports: time of day, fullbright, smooth rig, no rig lerp, rope reach
// ------------------------------------------------------------------------------------------
var TOD = { "Morning": 1, "Day": 3, "Evening": 7, "Night": 0 };
function portWorldStep(now) {
    if (p.timeOfDay !== (port.tod || "Game")) {
        var m = cs().class("BetterDayNightManager").field("instance").value;
        if (p.timeOfDay === "Game") { try { m.method("SetOverrideIndex").invoke(-1); } catch (e) {} }
        else m.method("SetTimeOfDay").invoke(TOD[p.timeOfDay], true);
        port.tod = p.timeOfDay;
    }
    if (!!p.fullbright !== !!port.fullbright) {
        var lm = cs().class("GameLightingManager").field("instance").value;
        if (lm && !lm.isNull()) {
            if (p.fullbright) { port.fbPrev = !!lm.field("customVertexLightingEnabled").value; lm.method("SetCustomDynamicLightingEnabled").invoke(false); }
            else if (port.fbPrev) lm.method("SetCustomDynamicLightingEnabled").invoke(true);
        }
        port.fullbright = !!p.fullbright;
    }
    if (!!p.smoothRig !== !!port.smooth) {
        var PN = photonNet();
        if (p.smoothRig) { port.serRate = Number(PN.method("get_SerializationRate").invoke()); PN.method("set_SerializationRate").invoke(30); }
        else if (port.serRate) PN.method("set_SerializationRate").invoke(port.serRate);
        port.smooth = !!p.smoothRig;
    }
    if (p.noRigLerp) {
        if (now - (port.lerpAt || 0) > 1000) {
            port.lerpAt = now;
            var rigs = otherRigs();
            for (var i = 0; i < rigs.length; i++) {
                var r = rigs[i], k = r.handle.toString();
                if (!port.lerpOrig[k]) port.lerpOrig[k] = { r: r, b: r.field("lerpValueBody").value, f: r.field("lerpValueFingers").value };
                r.field("lerpValueBody").value = 2; r.field("lerpValueFingers").value = 1;
            }
        }
    } else if (Object.keys(port.lerpOrig).length) lerpRestore();
    if (!!p.ropeReach !== !!port.rope) {
        var ei = cs().class("EquipmentInteractor").field("instance").value;
        if (ei && !ei.isNull()) {
            ["leftClimber", "rightClimber"].forEach(function (n) {
                var cl = ei.field(n).value; if (!cl || cl.isNull()) return;
                var col = asRuntime(cl.field("col").value); if (!col) return;
                if (p.ropeReach) { if (port.ropeOrig === undefined) port.ropeOrig = col.method("get_radius").invoke(); col.method("set_radius").invoke(0.5); }
                else if (port.ropeOrig !== undefined) col.method("set_radius").invoke(port.ropeOrig);
            });
        }
        port.rope = !!p.ropeReach;
    }
}
function lerpRestore() {
    for (var k in port.lerpOrig) { var o = port.lerpOrig[k]; try { o.r.field("lerpValueBody").value = o.b; o.r.field("lerpValueFingers").value = o.f; } catch (e) {} }
    port.lerpOrig = {};
}

// ---- hand labels: your speed + distance to the nearest player on the other side ----
var hl = { tag: null, at: 0 };
function handLabelStep(now) {
    if (!p.handLabels) { if (hl.tag) { destroyNow(hl.tag.go); hl.tag = null; } return; }
    if (!hl.tag) hl.tag = mkTag(G.localRig.field("playerText1").value);
    var lt = tr(G.leftHand), at = add3(pos3(G.leftHand), mul3(upOf(lt), 0.08));
    tr(hl.tag.go).method("set_position").invoke(at);
    tr(hl.tag.go).method("set_rotation").invoke(lookRot(sub3(at, pos3(G.tagger.field("headCollider").value))));
    if (now - hl.at < 100) return;
    hl.at = now;
    var spd = len3(vel());
    var txt = spd.toFixed(1) + " m/s";
    var ctx = espCtx(), rigs = otherRigs(), head = pos3(G.tagger.field("headCollider").value), best = Infinity;
    for (var i = 0; i < rigs.length; i++) {
        var es = espShow(rigs[i], ctx);
        var other = ctx.tag ? (es.inf !== ctx.meInf) : true;
        if (!other) continue;
        var d = len3(sub3(rigPos(rigs[i]), head));
        if (d < best) best = d;
    }
    if (best < Infinity) txt += "\n" + best.toFixed(1) + "m " + (ctx.tag ? (ctx.meInf ? "to a runner" : "to a tagger") : "to nearest");
    if (txt !== hl.tag.txt) { hl.tag.tmp.method("set_text").invoke(Il2Cpp.string(txt)); hl.tag.txt = txt; }
    hl.tag.tmp.method("set_fontSize").invoke(1.2);
    hl.tag.tmp.method("set_color").invoke(spd >= (G.player.field("maxJumpSpeed").value || 6.5) ? [0.4, 1, 0.5, 1] : [1, 1, 1, 1]);
}

// ---- put everything from this block back ----
function portClear() {
    grappleClear(); pearlClear(); exClear(); pgClear(); xrayRestore(); lerpRestore();
    if (port.swim) { destroyNow(port.swim); port.swim = null; }
    if (hl.tag) { destroyNow(hl.tag.go); hl.tag = null; }
    if (port.bouncyOn) { try { bouncySet(false); } catch (e) {} }
    for (var n in port.colOff) if (port.colOff[n]) { try { G.tagger.field(n).value.method("set_enabled").invoke(true); } catch (e) {} }
    port.colOff = {};
    if (port.tapBase !== undefined && port.tapMode && port.tapMode !== "Normal") { try { G.tagger.field("handTapVolume").value = port.tapBase; } catch (e) {} }
    port.tapMode = "Normal";
    if (port.fullbright && port.fbPrev) { try { cs().class("GameLightingManager").field("instance").value.method("SetCustomDynamicLightingEnabled").invoke(true); } catch (e) {} }
    port.fullbright = false;
    if (port.smooth && port.serRate) { try { photonNet().method("set_SerializationRate").invoke(port.serRate); } catch (e) {} }
    port.smooth = false;
    if (port.rope && port.ropeOrig !== undefined) {
        try {
            var ei = cs().class("EquipmentInteractor").field("instance").value;
            ["leftClimber", "rightClimber"].forEach(function (n) { var col = asRuntime(ei.field(n).value.field("col").value); if (col) col.method("set_radius").invoke(port.ropeOrig); });
        } catch (e) {}
    }
    port.rope = false;
    port.ghost = null; port.stillPos = null; port.lj = null; port.wallHit = null; port.driveDir = null;
}

// ------------------------------------------------------------------------------------------
// v3.2 batch 2: more Seralyth / hamburbur ports (auto climb, auto walk, arm styles, noclip fly,
// safety bubble, solid players, throw controllers, game speed, color fx, creature esp, tagger ping,
// blindfold, near clip, fps cap, room code)
// ------------------------------------------------------------------------------------------
var lastDt = 0.016;
var p2 = { solid: {}, thrown: {}, creatures: [], nc: false, ts: 1, fps: "Game", color: "Off", lavaAt: 0, blindAt: 0, creatAt: 0 };

function setHandPos(left, v) { tr(left ? G.leftHand : G.rightHand).method("set_position").invoke(v); }
function headBasis() { var h = headT(); return { p: getP(h), f: fwdOf(h), r: rightOf(h), u: upOf(h) }; }

function autoClimbStep(now) {
    if (p.autoClimb === "Off" || !input.grip(1)) return;
    var t = now / 1000 * 30, h = headBasis();
    var swing = 0.4 + Math.cos(t) * 0.4, lift = Math.sin(t) * 0.6;
    setHandPos(false, add3(add3(add3(h.p, mul3(h.r, swing)), mul3(h.u, lift)), mul3(h.f, 0.75)));
    if (p.autoClimb === "Pinch Climb") setHandPos(true, add3(add3(add3(h.p, mul3(h.r, -swing)), mul3(h.u, lift)), mul3(h.f, 0.75)));
}
function autoWalkStep(now) {
    if (!p.autoWalk) return;
    var joy = input.stick(0);
    if (Math.abs(joy[0]) < 0.05 && Math.abs(joy[1]) < 0.05) return;
    var speed = input.stickClick(0) ? 13.5 : 9, T = now / 1000 * speed, arm = 0.45;
    var bt = bodyT(), bp = getP(bt), bf = fwdOf(bt), br = rightOf(bt), s = Math.sin(T), c = Math.cos(T);
    setHandPos(true, add3(add3(add3(bp, mul3(bf, s * joy[1] * arm)), mul3(br, s * joy[0] * arm - 0.2)), [0, -0.3 + c * 0.2, 0]));
    setHandPos(false, add3(add3(add3(bp, mul3(bf, -s * joy[1] * arm)), mul3(br, -s * joy[0] * arm + 0.2)), [0, -0.3 - c * 0.2, 0]));
}
function axisFlyStep(dt) {
    var t = input.trigger(1) > 0.5, g = input.grip(1);
    if (!(t || g)) return;
    var bt = bodyT();
    if (p.leftRight) {
        addForce([0, 9.81, 0], FM.accel);
        var r = rightOf(bt);
        if (t) setVel(add3(vel(), mul3(r, dt * p.flySpeed * -3)));
        if (g) setVel(add3(vel(), mul3(r, dt * p.flySpeed * 3)));
    }
    if (p.fwdBack) {
        addForce([0, 9.81, 0], FM.accel);
        var f = fwdOf(bt);
        if (t) setVel(add3(vel(), mul3(f, dt * p.flySpeed * 3)));
        if (g) setVel(add3(vel(), mul3(f, dt * p.flySpeed * -3)));
    }
}
function armStyleStep() {
    if (p.armStyle === "Normal") return;
    var hp = pos3(G.tagger.field("headCollider").value), s = p.longArmSize;
    [true, false].forEach(function (left) {
        var ct = ctrlT(left);
        if (p.armStyle === "Velocity") { setP(ct, add3(getP(ct), mul3(handVel(left), p.velArmPow))); return; }
        var d = sub3(hp, pos3(left ? G.leftHand : G.rightHand));
        if (p.armStyle === "Vertical") d = [d[0], d[1] * s, d[2]];
        else d = [d[0] * s, d[1], d[2] * s];
        setP(ct, sub3(hp, d));
    });
}
function noclipFlyStep(dt) {
    var on = p.noclipFly && btnHeld(p.noclipFlyBtn);
    if (on) {
        if (!p2.ncOn) { setColliders(false); p2.ncOn = true; }
        p2.ncDir = fwdOf(headT());
        tr(G.player).method("set_position").invoke(add3(pos3(G.player), mul3(p2.ncDir, p.flySpeed * dt)));
        setVel([0, 0, 0]);
    } else if (p2.ncOn) {
        setColliders(true); p2.ncOn = false;
        if (p2.ncDir) setVel(mul3(p2.ncDir, p.flySpeed));
    }
}
function safetyBubbleStep() {
    if (!p.safetyBubble) return;
    var me = bodyPos(), rigs = otherRigs(), best = null, bd = 2;
    for (var i = 0; i < rigs.length; i++) { var d = len3(sub3(rigPos(rigs[i]), me)); if (d < bd) { bd = d; best = rigs[i]; } }
    if (!best) return;
    var dir = flatNorm(sub3(me, rigPos(best)));
    if (len3(dir) < 0.01) dir = [1, 0, 0];
    teleportTo(add3(me, mul3(dir, 2)));
}
// ---- solid players: hidden cubes with colliders on every other rig ----
function mkSolid(scale) {
    var go = G.GameObject.method("CreatePrimitive").invoke(3);
    try { getComp(go, G.Renderer).method("set_enabled").invoke(false); } catch (e) {}
    tr(go).method("set_localScale").invoke(scale);
    return go;
}
function solidStep() {
    if (!p.solidPlayers) { if (Object.keys(p2.solid).length) solidClear(); return; }
    var rigs = otherRigs(), seen = {};
    for (var i = 0; i < rigs.length && i < 12; i++) {
        var r = rigs[i], key = r.handle.toString();
        seen[key] = 1;
        var s = p2.solid[key];
        if (!s) s = p2.solid[key] = { body: mkSolid([0.3, 0.55, 0.3]), head: mkSolid([0.25, 0.25, 0.25]), lh: mkSolid([0.15, 0.15, 0.15]), rh: mkSolid([0.15, 0.15, 0.15]) };
        var hp = rigPart(r, "head");
        var bt = tr(s.body);
        bt.method("set_position").invoke(sub3(hp, [0, 0.12, 0]));
        bt.method("set_rotation").invoke(getR(rigT()));
        tr(s.head).method("set_position").invoke(hp);
        tr(s.lh).method("set_position").invoke(rigPart(r, "leftHand"));
        tr(s.rh).method("set_position").invoke(rigPart(r, "rightHand"));
    }
    for (var k in p2.solid) if (!seen[k]) { solidKill(p2.solid[k]); delete p2.solid[k]; }
}
function solidKill(s) { destroyNow(s.body); destroyNow(s.head); destroyNow(s.lh); destroyNow(s.rh); }
function solidClear() { for (var k in p2.solid) solidKill(p2.solid[k]); p2.solid = {}; }
// ---- throw controllers ----
function throwHand(left) {
    var key = left ? "L" : "R", held = input.primary(left ? 0 : 1), ct = ctrlT(left);
    if (held) {
        var t = p2.thrown[key];
        if (!t) {
            var go = G.GameObject.method("CreatePrimitive").invoke(3);
            try { getComp(go, G.Renderer).method("set_enabled").invoke(false); } catch (e) {}
            try { if (G.Collider) destroyNow(getComp(go, G.Collider)); } catch (e) {}
            tr(go).method("set_position").invoke(getP(ct)); tr(go).method("set_rotation").invoke(getR(ct));
            var rb = addComp(go, physics().class("UnityEngine.Rigidbody"));
            rb.method("set_velocity").invoke(handVel(left));
            rb.method("set_angularVelocity").invoke([Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3]);
            p2.thrown[key] = t = { go: go };
        }
        setP(ct, getP(tr(t.go))); setR(ct, getR(tr(t.go)));
    } else if (p2.thrown[key]) { destroyNow(p2.thrown[key].go); delete p2.thrown[key]; }
}
function throwClear() { for (var k in p2.thrown) destroyNow(p2.thrown[k].go); p2.thrown = {}; }
// Time.set_timeScale is stripped from the managed side in this build, so the engine's icall is called directly
function timeScaleFn() {
    if (p2.tsFn !== undefined) return p2.tsFn;
    p2.tsFn = null;
    try {
        var exp = findExport("libil2cpp.so", "il2cpp_resolve_icall");
        if (!exp) throw new Error("il2cpp_resolve_icall export not found");
        var resolve = new NativeFunction(exp, "pointer", ["pointer"]);
        var addr = resolve(Memory.allocUtf8String("UnityEngine.Time::set_timeScale"));
        if (!addr.isNull()) p2.tsFn = new NativeFunction(addr, "void", ["float"]);
    } catch (e) { log("game speed: " + e); }
    if (!p2.tsFn) log("game speed: Time.set_timeScale icall not found, the slider does nothing");
    return p2.tsFn;
}
function setTimeScale(v) { var fn = timeScaleFn(); if (fn) fn(v); }
function gameSpeedStep() {
    var want = p.gameSpeed || 1;
    if (Math.abs(want - p2.ts) < 0.001) return;
    setTimeScale(want);
    try { G.player.field("debugMovement").value = Math.abs(want - 1) > 0.001; } catch (e) {}
    p2.ts = want;
}
// ---- colour effects (flash / strobe), real colour restored when turned off ----
function setMyColor(r, g, b) {
    G.tagger.method("UpdateColor").invoke(r, g, b);
    G.localRig.method("InitializeNoobMaterialLocal").invoke(r, g, b);
}
// others only take a colour change while your rig is inside the computer's friend collider, which they check about once a second
var sp = { zone: null, on: false, at: 0, until: 0, told: false };
function stumpZone() {
    var z = opt(function () {
        var fc = compInst().field("friendJoinCollider").value;
        return { at: pos3(fc), r: Number(fc.field("thisCapsule").value.method("get_radius").invoke()) };
    }, null);
    if (z) sp.zone = z;   // kept for when the stump's map is unloaded
    return sp.zone;
}
function inStump() { var z = stumpZone(); return !!z && len3(sub3(bodyPos(), z.at)) < z.r * 0.9; }
// holds your rig in the stump, true once everyone has had time to notice it there
function parkStep(now) {
    var z = stumpZone();
    if (!z) { if (!sp.told) { sp.told = true; notify("Stump not found yet, only you see the color. Visit it once"); } return false; }
    if (gunRigMoved || selfMoved || aimRigMoved || pg.moved) { sp.at = now; return false; }   // a gun needs the rig right now
    if (!sp.on) {
        if (!G.localRig.method("get_enabled").invoke()) return false;   // ghost / invisible / a rig mode has it
        sp.on = true; sp.at = now;
    }
    G.localRig.method("set_enabled").invoke(false);
    var t = rigT(), b = bodyT(), off = sub3(z.at, bodyPos());
    setP(t, z.at); setR(t, getR(b));
    setR(rigTarget("head"), getR(headT()));
    [["leftHand", G.leftHand], ["rightHand", G.rightHand]].forEach(function (h) { var o = rigTarget(h[0]), src = tr(h[1]); setP(o, add3(getP(src), off)); setR(o, getR(src)); });
    return now - sp.at > 1600;
}
function parkEnd() { sp.until = 0; if (sp.on) { sp.on = false; G.localRig.method("set_enabled").invoke(true); } }
function sendColor(c) { sendRPC("RPC_InitializeNoobMaterial", [{ f: c[0] }, { f: c[1] }, { f: c[2] }]); }
function fxColor(now) {
    var o = p2.origColor;
    switch (p.colorFx) {
        case "Flash": p2.flash = !p2.flash; return p2.flash ? [1, 1, 1] : [0, 0, 0];
        case "Rainbow": return hsv(now / 5000 % 1);
        case "Pulse": return mul3(o, 0.55 + 0.45 * Math.sin(now / 400));
        case "Copy Nearest":
            var me = bodyPos(), best = null, bd = Infinity;
            otherRigs().forEach(function (r) { var d = len3(sub3(rigPos(r), me)); if (d < bd) { bd = d; best = r; } });
            if (!best) return o;
            var c = best.field("playerColor").value;
            return [c.field("r").value, c.field("g").value, c.field("b").value];
    }
    return [Math.random(), Math.random(), Math.random()];
}
function colorFxStep(now) {
    var on = p.colorFx !== "Off";
    if (!on && p2.color !== "Off") { if (p2.origColor) setMyColor(p2.origColor[0], p2.origColor[1], p2.origColor[2]); p2.color = "Off"; }
    if (!on && !p2.colorSent && !sp.on) return;
    var room = netInfo().n > 0;
    if (!room) p2.colorSent = null;   // the next room gets your real colour from the game
    var share = on && p.colorNet && room, ready = false;
    if (room && inStump()) { parkEnd(); ready = true; }
    else if (share || p2.colorSent || now < sp.until) ready = parkStep(now);
    else parkEnd();
    // everyone else is stuck on the last colour you sent: give them the real one, then keep the rig there until it arrived
    if (p2.colorSent && !share && ready) { sendColor(p2.origColor); p2.colorSent = null; if (sp.on) sp.until = now + 900; }
    if (!on) return;
    if (p2.color === "Off" && !p2.colorSent) p2.origColor = myColor();
    p2.color = p.colorFx;
    share = share && ready;
    if (now - (p2.colorAt || 0) < (share ? p.colorNetRate * 1000 : 50)) return;
    p2.colorAt = now;
    var c = fxColor(now), key = c.join();
    setMyColor(c[0], c[1], c[2]);
    if (share && key !== p2.colorSent) { sendColor(c); p2.colorSent = key; }
}
// ---- creature esp: bugs, bats, fireflies ----
function creatureStep(now) {
    if (!p.creatureEsp) { if (p2.creatures.length) creatureClear(); return; }
    if (now - p2.creatAt < 150) return;
    p2.creatAt = now;
    espInit();
    var arr = findObjs(cs().class("ThrowableBug"));
    var n = arr ? Math.min(arr.length, 16) : 0;
    for (var i = 0; i < 16; i++) {
        if (i < n) {
            var bug = arr.get(i);
            if (!p2.creatures[i]) p2.creatures[i] = mkEspObj(espMats.softNormal, 0);
            var o = p2.creatures[i];
            espMatFor(o, espMats.softNormal);
            tr(o.go).method("set_position").invoke(pos3(bug));
            tr(o.go).method("set_localScale").invoke([0.25, 0.25, 0.25]);
            setActive(o, true);
        } else if (p2.creatures[i]) setActive(p2.creatures[i], false);
    }
}
function creatureClear() { for (var i = 0; i < p2.creatures.length; i++) if (p2.creatures[i]) destroyNow(p2.creatures[i].go); p2.creatures = []; }
// ---- tagger ping ----
function lavaPingStep(now) {
    if (!p.lavaPing || now - p2.lavaAt < 2500) return;
    var ctx = espCtx();
    if (!ctx.tag || ctx.meInf) return;
    var rigs = otherRigs(), me = bodyPos(), best = Infinity;
    for (var i = 0; i < rigs.length; i++) {
        if (!isInfected(ctx.tag, rigNet(rigs[i]))) continue;
        var d = len3(sub3(rigPos(rigs[i]), me));
        if (d < best) best = d;
    }
    if (best <= p.lavaDist) { p2.lavaAt = now; notify("tagger " + best.toFixed(1) + "m away", 2, best <= p.lavaDist / 3 ? "error" : "warning", "Tagger Nearby"); }
}
function blindfoldStep(now) {
    if (!p.noBlindfold || now - p2.blindAt < 500) return;
    p2.blindAt = now;
    var cam = G.player.field("mainCamera").value;
    if (!cam || cam.isNull()) return;
    var ct = tr(cam), n = ct.method("get_childCount").invoke();
    for (var i = n - 1; i >= 0; i--) {
        var ch = ct.method("GetChild").invoke(i).method("get_gameObject").invoke();
        if (str(ch.method("get_name").invoke()).indexOf("Blindfold") >= 0) destroyNow(ch);
    }
}
function nearClipStep() {
    if (!!p.nearClip === p2.nc) return;
    var cam = core().class("UnityEngine.Camera").method("get_main").invoke();
    if (!cam || cam.isNull()) return;
    if (p.nearClip) { p2.ncOrig = cam.method("get_nearClipPlane").invoke(); cam.method("set_nearClipPlane").invoke(0.1); }
    else if (p2.ncOrig !== undefined) cam.method("set_nearClipPlane").invoke(p2.ncOrig);
    p2.nc = !!p.nearClip;
}
function fpsCapStep() {
    if (p.fpsCap === p2.fps) return;
    var A = core().class("UnityEngine.Application");
    if (p2.fpsOrig === undefined) p2.fpsOrig = Number(A.method("get_targetFrameRate").invoke());
    var v = p.fpsCap === "Game" ? p2.fpsOrig : (p.fpsCap === "Unlocked" ? -1 : parseInt(p.fpsCap, 10));
    A.method("set_targetFrameRate").invoke(v);
    p2.fps = p.fpsCap;
}
// ---- rooms ----
function pnc() { return cs().class("GorillaNetworking.PhotonNetworkController").field("Instance").value; }
function joinRoomCode() {
    var code = String(p.roomCode || "").trim().toUpperCase();
    if (!code) { notify("Type a room code first"); return; }
    pnc().method("AttemptToJoinSpecificRoom").invoke(Il2Cpp.string(code), 0);
    notify("Joining " + code);
}
function rejoinLast() {
    if (!port.lastRoom) { notify("No room remembered yet"); return; }
    pnc().method("AttemptToJoinSpecificRoom").invoke(Il2Cpp.string(port.lastRoom), 0);
    notify("Rejoining " + port.lastRoom);
}

function port2Step(dt, now) {
    autoClimbStep(now);
    autoWalkStep(now);
    axisFlyStep(dt);
    armStyleStep();
    noclipFlyStep(dt);
    safetyBubbleStep();
    solidStep();
    if (p.throwCtrl) { throwHand(true); throwHand(false); } else if (Object.keys(p2.thrown).length) throwClear();
    gameSpeedStep();
    colorFxStep(now);
    creatureStep(now);
    lavaPingStep(now);
    blindfoldStep(now);
    nearClipStep();
    fpsCapStep();
}
function port2Clear() {
    solidClear(); throwClear(); creatureClear();
    if (p2.ncOn) { try { setColliders(true); } catch (e) {} p2.ncOn = false; }
    if (Math.abs(p2.ts - 1) > 0.001) { try { setTimeScale(1); G.player.field("debugMovement").value = false; } catch (e) {} p2.ts = 1; }
    if (p2.color !== "Off" && p2.origColor) { try { setMyColor(p2.origColor[0], p2.origColor[1], p2.origColor[2]); } catch (e) {} p2.color = "Off"; }
    if (p2.colorSent) { try { if (sp.on || inStump()) sendColor(p2.origColor); } catch (e) {} p2.colorSent = null; }
    try { parkEnd(); } catch (e) {}
    if (p2.nc && p2.ncOrig !== undefined) { try { core().class("UnityEngine.Camera").method("get_main").invoke().method("set_nearClipPlane").invoke(p2.ncOrig); } catch (e) {} p2.nc = false; }
    if (p2.fps !== "Game" && p2.fpsOrig !== undefined) { try { core().class("UnityEngine.Application").method("set_targetFrameRate").invoke(p2.fpsOrig); } catch (e) {} p2.fps = "Game"; }
}

// ------------------------------------------------------------------------------------------
// v3.2 batch 3: J0ker Client ports. Throwable visibility, effects, master-only spawns, critters,
// paintbrawl helpers, party bracelet, guardian, cosmetics extras. Kick / lag / destroy mods left out.
// ------------------------------------------------------------------------------------------
var jk = { impactAt: 0, rockAt: 0, pbAt: 0, pbFire: false, spawnAt: 0, bugs: null, bugsAt: 0, bat: null, ride: false, bugSpeed: "Game", prevTrig: false };
// J0ker EnableAllProjs: wake the game's own projectile object for this item so you can see it fly,
// and put away every other throwable still sitting active in the hand

function roomSys() { return cs().class("RoomSystem"); }
function myColor() { var c = G.localRig.field("playerColor").value; return [c.field("r").value, c.field("g").value, c.field("b").value]; }
function isMaster() { return !!opt(function () { return cs().class("NetworkSystem").field("Instance").value.method("get_IsMasterClient").invoke(); }, false); }
function needMaster() { if (isMaster()) return true; notify("You are not the master client"); return false; }

function playTagSound() {
    if (!needMaster()) return;
    var idx = TAG_SOUNDS.indexOf(p.tagSound) + 1;
    roomSys().method("SendSoundEffectAll", 3).invoke(idx, 0.25, false);
}
function impactStep(now) {
    if (!p.impactHands || now - jk.impactAt < 100) return;
    var h = input.grip(1) ? G.rightHand : (input.grip(0) ? G.leftHand : null);
    if (!h) return;
    jk.impactAt = now;
    var c = myColor();
    roomSys().method("SendImpactEffect").invoke(pos3(h), c[0], c[1], c[2], 1.0, 1);
}

// ---- aim guns that share one picker: rock gun, revive gun, critter gun, GR gun ----
var jg = { prev: false };
function paintbrawlMgr() {
    var m = opt(function () { return cs().class("GorillaGameModes.GameMode").method("get_ActiveGameMode").invoke(); }, null);
    return (m && !m.isNull() && m.class.name.indexOf("GorillaPaintbrawlManager") >= 0) ? m : null;
}
function reviveAll() {
    if (!needMaster()) return;
    var pb = paintbrawlMgr();
    if (!pb) { notify("Not in a paintbrawl room"); return; }
    var lives = pb.field("playerLives").value;
    var arr = cs().class("NetworkSystem").field("Instance").value.method("get_AllNetPlayers").invoke();
    var n = 0;
    for (var i = 0; i < arr.length; i++) { var np = arr.get(i); if (!np || np.isNull()) continue; lives.method("set_Item").invoke(actorOf(np), 3); n++; }
    notify("Revived " + n + " players");
}
function playerGunFire(net) {
    GUN.fired();
    if (p.rockGun) {   // J0ker RockGun
        if (!needMaster()) return;
        var ctx = espCtx();
        if (!ctx.tag) { notify("Not an infection room"); return; }
        ctx.tag.method("ChangeCurrentIt").invoke(net, true);
        notify("Made " + opt(function () { return cstr(net.method("get_NickName").invoke()); }, "them") + " it");
    }
    if (p.reviveGun) {
        if (!needMaster()) return;
        var pb = paintbrawlMgr();
        if (!pb) { notify("Not in a paintbrawl room"); return; }
        pb.field("playerLives").value.method("set_Item").invoke(actorOf(net), 3);
        notify("Revived");
    }
}
function playerGunsStep(now) {
    var any = p.rockGun || p.reviveGun;
    var grGun = p.grGun !== "Off", critter = p.critterGun !== "Off";
    if (any && lk && lk.newLock) playerGunFire(rigNet(lk.hit.rig));
    if (any || !(grGun || critter) || !input.grip(1)) { jg.prev = false; return; }
    var trig = input.trigger(1) > 0.6, fired = trig && !jg.prev;
    jg.prev = trig;
    var h = gunHand(), pt = rayPoint(h);
    if (!pt) return;
    GUN.draw(h.from, pt, trig ? 2 : 0, h.dir);
    if (!trig) return;
    if (fired) GUN.fired();
    if (critter && now - jk.spawnAt > 150) {
        jk.spawnAt = now;
        if (p.critterGun === "Beach Ball") moveBall(pt);
        else { bugCache(now); var list = p.critterGun === "Bat" ? (jk.bat ? [jk.bat] : []) : (jk.bugs || []); for (var i = 0; i < list.length; i++) tr(list[i]).method("set_position").invoke(pt); }
    }
    if (grGun && now - jk.spawnAt > 250) {
        jk.spawnAt = now;
        var pool = GR_GUN[p.grGun];
        grCreate(pool[Math.floor(Math.random() * pool.length)], pt, G.Quaternion.field("identityQuaternion").value, false);
    }
}

// ---- paintbrawl ----
function paintbrawlStep(now) {
    if (!(p.pbAimbot || p.pbAutoFire) || !input.grip(1)) return;
    if (!paintbrawlMgr()) return;
    if (p.pbAutoFire) {   // J0ker AutoFire: flicker the grip and pulse the trigger so the slingshot fires itself
        var cp = cs().class("ControllerInputPoller").field("instance").value;
        cp.field("rightControllerGripFloat").value = jk.pbFire ? 1 : 0;
        jk.pbFire = !jk.pbFire;
        if (now - jk.pbAt > 200) { jk.pbAt = now; cp.field("rightControllerIndexFloat").value = 0; }
        else cp.field("rightControllerIndexFloat").value = 1;
    }
    if (p.pbAimbot && now - (jk.aimAt || 0) > 100) {   // J0ker Aimbot: your own paintballs land on a random other player
        jk.aimAt = now;
        var rigs = otherRigs();
        if (!rigs.length) return;
        var me = actorOf(localNet());
        var arr = findObjs(cs().class("SlingshotProjectile"));
        for (var i = 0; arr && i < arr.length; i++) {
            var pr = arr.get(i);
            var own = opt(function () { return pr.field("projectileOwner").value; }, null);
            if (!own || own.isNull() || actorOf(own) !== me) continue;
            if (!pr.method("get_gameObject").invoke().method("get_activeSelf").invoke()) continue;
            tr(pr).method("set_position").invoke(rigPos(rigs[Math.floor(Math.random() * rigs.length)]));
        }
    }
}

// ---- party ----
function bracelet(on) {
    sendRPC("EnableNonCosmeticHandItemRPC", [{ b: on }, { b: false }]);
    if (p.braceletBoth) sendRPC("EnableNonCosmeticHandItemRPC", [{ b: on }, { b: true }]);
    notify(on ? "Bracelet on" : "Bracelet off");
}
function leaveParty() {
    var f = staticInstance(cs().class("GorillaTagScripts.FriendshipGroupDetection"));
    if (!f) { notify("Party system not found"); return; }
    if (!f.method("get_IsInParty").invoke()) { notify("You are not in a party"); return; }
    f.method("LeaveParty").invoke();
    notify("Left the party");
}

// ---- ghost reactor / super infection item spawning (the game's own RequestCreateItem) ----
var GR_TOOLS = [-175001459, -298662477, 1115277044, 1989693521, 1165678479, -1495476618, -531028875, 166197108, -2120233750, -1949194188, 418765863, -830469733, -1235906457, 225241881, 400631847, 252997812, -502169320];
var GR_GUN = {
    "Items": GR_TOOLS,
    "Monsters": [-2080328249, 838042303, 233456889, 46876848, 1664696841, -1539148131, 1348009914, 1534537551, 48354877, 2048125970, 1359966940, 1766079971, 1360328403, -719315317, -1330344804, 644438574, 544609760, -1716223397, -144412770, 2125246458, 1328155875, -412173355, -509453360, 1173205218, 618507822],
    "Door": [-735557236],
    "Kiosks": [57788176, -423281236, 804105887, 1748938408, 1567140275, -474777485, 1673949486, 148123282],
};
function entityManager(si) {
    var key = si ? "siMgr" : "grMgr";
    if (jk[key] && !jk[key].isNull()) return jk[key];
    var arr = findObjs(cs().class(si ? "SuperInfectionManager" : "GhostReactorManager"));
    if (!arr || !arr.length) return null;
    var gem = arr.get(0).field("gameEntityManager").value;
    if (!gem || gem.isNull()) return null;
    jk[key] = gem;
    return gem;
}
function grCreate(hash, at, rot, si) {
    if (!needMaster()) return;
    var gem = entityManager(si);
    if (!gem) { notify(si ? "Not in a super infection room" : "Ghost Reactor not loaded, go down there first"); return; }
    gem.method("RequestCreateItem", 4).invoke(hash, at, rot, int64(0));
}
function randRot() { return euler(Math.random() * 360, Math.random() * 360, Math.random() * 360); }
function spawnStep(now) {
    if (!input.grip(1) || now - jk.spawnAt < 250) return;
    if (p.grSpawn !== "Off") {
        jk.spawnAt = now;
        var h = GR_ITEMS[p.grSpawn];
        if (!h) h = GR_TOOLS[Math.floor(Math.random() * GR_TOOLS.length)];
        grCreate(h, pos3(G.rightHand), randRot(), false);
    }
    if (p.siSpawn !== "Off") {
        jk.spawnAt = now;
        grCreate(SI_ITEMS[p.siSpawn], pos3(G.rightHand), randRot(), true);
    }
}

// ---- critters + beach ball ----
function bugCache(now) {
    if (jk.bugs && now - jk.bugsAt < 5000) return;
    jk.bugsAt = now;
    var out = [], arr = findObjs(cs().class("ThrowableBug"));
    jk.bat = null;
    for (var i = 0; arr && i < arr.length; i++) {
        var b = arr.get(i), nm = str(b.method("get_gameObject").invoke().method("get_name").invoke());
        if (nm.indexOf("Floating Bug Holdable") >= 0) out.push(b);
        else if (nm.indexOf("Cave Bat Holdable") >= 0) jk.bat = b;
    }
    jk.bugs = out;
}
function moveBall(at) {
    ["BeachBall", "Ball"].forEach(function (n) { var go = gfind(n); if (go && !go.isNull()) tr(go).method("set_position").invoke(at); });
}
function critterStep(now) {
    var ride = (p.rideBug || p.rideBat) && input.grip(1);
    if (ride) {
        bugCache(now);
        var target = p.rideBat ? jk.bat : (jk.bugs && jk.bugs[0]);
        if (target) {
            if (!jk.ride) { setColliders(false); jk.ride = true; }
            tr(G.player).method("set_position").invoke(add3(pos3(target), [0, 0.1, 0]));
        }
    } else if (jk.ride) { setColliders(true); jk.ride = false; }
    if (p.bugSpeed !== jk.bugSpeed) {
        bugCache(now);
        var all = (jk.bugs || []).slice(); if (jk.bat) all.push(jk.bat);
        if (p.bugSpeed === "Game") {
            for (var i = 0; i < all.length; i++) { var o = jk.bugOrig && jk.bugOrig[all[i].handle.toString()]; if (o) { all[i].field("bobingSpeed").value = o[0]; all[i].field("maxNaturalSpeed").value = o[1]; all[i].field("startingSpeed").value = o[2]; } }
        } else {
            var v = p.bugSpeed === "Fast" ? 9 : 2;
            jk.bugOrig = jk.bugOrig || {};
            for (var j = 0; j < all.length; j++) {
                var b = all[j], k = b.handle.toString();
                if (!jk.bugOrig[k]) jk.bugOrig[k] = [b.field("bobingSpeed").value, b.field("maxNaturalSpeed").value, b.field("startingSpeed").value];
                b.field("bobingSpeed").value = v; b.field("maxNaturalSpeed").value = v; b.field("startingSpeed").value = v;
            }
        }
        jk.bugSpeed = p.bugSpeed;
    }
    if (p.grabBall && input.grip(1)) moveBall(pos3(G.rightHand));
}

// ---- guardian ----
function setGuardian(random) {
    if (!needMaster()) return;
    var list = cs().class("GorillaGuardianZoneManager").field("zoneManagers").value;
    if (!list || list.isNull()) { notify("No guardian zones loaded"); return; }
    var who = null;
    if (random) {
        var rigs = otherRigs();
        if (!rigs.length) { notify("Nobody else here"); return; }
        who = rigNet(rigs[Math.floor(Math.random() * rigs.length)]);
    } else who = localNet();
    var n = list.method("get_Count").invoke(), done = 0;
    for (var i = 0; i < n; i++) {
        var zm = list.method("get_Item").invoke(i);
        if (!zm || zm.isNull() || !zm.method("get_enabled").invoke()) continue;
        zm.method("SetGuardian").invoke(who); done++;
    }
    notify(done ? "Guardian set" : "No active guardian zone, are you in the guardian game mode?");
}

// ---- cosmetics + misc buttons ----
function buyAllFree() {
    var ctrl = cosmeticsCtrl();
    if (!ctrl) { notify("Cosmetics not loaded yet"); return; }
    var list = ctrl.method("get_allCosmetics").invoke(), owned = ctrl.field("unlockedCosmetics").value;
    var n = list.method("get_Count").invoke(), bought = 0;
    for (var i = 0; i < n && bought < 40; i++) {
        var it = list.method("get_Item").invoke(i);
        if (!it.field("canTryOn").value || Number(it.field("cost").value) !== 0) continue;
        if (owned.method("Contains").invoke(it)) continue;
        ctrl.field("itemToBuy").value = it;
        ctrl.method("PurchaseItem").invoke();
        bought++;
    }
    notify(bought ? "Bought " + bought + " free items" : "Nothing free left to buy");
}
function unlimitedRocks() {
    var ctrl = cosmeticsCtrl();
    if (!ctrl) { notify("Cosmetics not loaded yet"); return; }
    ctrl.field("currencyBalance").value = 2147483647;
    ctrl.method("UpdateCurrencyBoards").invoke();
    notify("Boards now show unlimited shiny rocks (display only)");
}
function unlockComp() {
    var gc = compInst();
    if (!gc) { notify("Computer not loaded"); return; }
    gc.field("allowedInCompetitive").value = true;
    try { var PP = core().class("UnityEngine.PlayerPrefs"); PP.method("SetInt").invoke(Il2Cpp.string("allowedInCompetitive"), 1); PP.method("Save").invoke(); } catch (e) {}
    notify("Competitive queue unlocked");
}
function disableBlockColliders() {
    var arr = findObjs(physics().class("UnityEngine.MeshCollider")), n = 0;
    for (var i = 0; arr && i < arr.length; i++) {
        var c = arr.get(i);
        try { if (str(c.method("get_gameObject").invoke().method("get_name").invoke()) === "SnapPieceRock2x2") { destroyNow(c); n++; } } catch (e) {}
    }
    notify("Removed " + n + " block colliders");
}

function jokerStep(dt, now) {
    impactStep(now);
    playerGunsStep(now);
    paintbrawlStep(now);
    spawnStep(now);
    critterStep(now);
}
function jokerClear() {
    if (jk.ride) { try { setColliders(true); } catch (e) {} jk.ride = false; }
    if (jk.bugSpeed !== "Game" && jk.bugOrig) {
        var all = (jk.bugs || []).slice(); if (jk.bat) all.push(jk.bat);
        for (var i = 0; i < all.length; i++) { var o = jk.bugOrig[all[i].handle.toString()]; if (o) { try { all[i].field("bobingSpeed").value = o[0]; all[i].field("maxNaturalSpeed").value = o[1]; all[i].field("startingSpeed").value = o[2]; } catch (e) {} } }
        jk.bugSpeed = "Game";
    }
}

// ------------------------------------------------------------------------------------------
// v3.3: throw fix, defensive mods, player volumes, wrist room info, tag feed, ambush reveal,
// follow / orbit
// ------------------------------------------------------------------------------------------
var d4 = { at: 0 };
function defOf(key) { for (var i = 0; i < DEFS.length; i++) if (DEFS[i].key === key) return DEFS[i]; return null; }
// an export lookup that works on both old and new Frida
function findExport(modName, name) {
    var tries = [
        function () { return Process.getModuleByName(modName).findExportByName(name); },
        function () { return Module.findExportByName(modName, name); },
        function () { return Module.findGlobalExportByName(name); },
        function () { return Il2Cpp.module.findExportByName(name); },
        function () { return Il2Cpp.module.getExportByName(name); },
    ];
    for (var i = 0; i < tries.length; i++) { try { var r = tries[i](); if (r && !r.isNull()) return r; } catch (e) {} }
    return null;
}
// find a class in any loaded assembly
function anyClass(name) {
    var asms = Il2Cpp.domain.assemblies;
    for (var i = 0; i < asms.length; i++) { try { var c = asms[i].image.tryClass(name); if (c) return c; } catch (e) {} }
    throw new Error("class not found: " + name);
}
function netSys() { return cs().class("NetworkSystem").field("Instance").value; }
function netName(np) {
    if (!np || np.isNull()) return "?";
    return opt(function () { return cstr(np.method("get_SanitizedNickName").invoke()); }, "") || opt(function () { return cstr(np.method("get_NickName").invoke()); }, "") || "?";
}
function rigName(r) { return opt(function () { var n = str(r.field("playerNameVisible").value); return (n && n !== "null") ? n : ""; }, "") || netName(rigNet(r)); }
function byActor(a, b) { return actorOf(rigNet(a)) - actorOf(rigNet(b)); }
function myHead() { return (fr.head || (fr.head = pos3(G.tagger.field("headCollider").value))).slice(); }

// ---- throw: watch the game's projectile launcher so we know whether a throw spawned locally ----
// LaunchSnowballLocal's parameter list differs between game builds, so build the call from the live signature
function launchLocal(th, spawn, vel, scale, col) {
    var m = th.method("LaunchSnowballLocal"), ps = m.parameters, args = [], nv = 0;
    for (var i = 0; i < ps.length; i++) {
        var t = ps[i].type.name;
        if (t === "UnityEngine.Vector3") args.push(nv++ === 0 ? spawn : vel);
        else if (t === "System.Single") args.push(scale);
        else if (t === "System.Boolean") args.push(!!col);
        else if (t === "UnityEngine.Color") args.push(col || [1, 1, 1, 1]);
        else if (t === "UnityEngine.Color32") args.push([255, 255, 255, 255]);
        else if (t === "System.Int32") args.push(0);
        else args.push(NULL);
    }
    return m.invoke.apply(m, args);
}
// the game's own right-hand velocity estimator, the one the real snowball code reads
function handEstimator() {
    return opt(function () {
        var mk = cs().class("SnowballMaker").method("get_rightHandInstance").invoke();
        if (!mk || mk.isNull()) return null;
        var est = mk.field("velocityEstimator").value;
        return (est && !est.isNull()) ? est : null;
    }, null);
}

// ---- defensive: event rate limiter + freeze watchdog + snap-back ----
var rl = { on: false, m: null, cnt: {}, win: 0, dropped: 0, droppedBy: {}, ring: [], ringN: 0, me: -1, lastTold: 0, told: 0 };
function rpcHookOn() {
    if (rl.on || rl.failed) return;
    var tries = [
        { n: "PhotonNetwork.OnEvent", m: function () { return photonNet().method("OnEvent"); } },
        { n: "LoadBalancingClient.OnEvent", m: function () { return anyClass("Photon.Realtime.LoadBalancingClient").method("OnEvent"); } },
    ];
    var errs = [];
    for (var i = 0; i < tries.length && !rl.on; i++) {
        try { rpcHookInstall(tries[i].m()); log("rate limiter: hooked " + tries[i].n); }
        catch (e) { errs.push(tries[i].n + ": " + e); }
    }
    if (!rl.on) { rl.failed = true; log("rate limiter + watchdog unavailable, cannot hook the event handler (" + errs.join(" | ") + ")"); }
}
function rpcHookInstall(m) {
    m.implementation = function (ev) {
        var drop = false;
        try {
            var code = Number(ev.field("Code").value), sender = Number(ev.field("sender").value), now = Date.now();
            if (p.crashWatch) { rl.ring[rl.ringN % 16] = { c: code, s: sender, t: now }; rl.ringN++; }
            if (code === PROJ_EV || code === COS_EV) { if (sender > 0 && sender !== rl.me) safe(code === PROJ_EV ? "projectile recv" : "cosmetics recv", function () { (code === PROJ_EV ? projRecv : cosRecv)(ev, sender); }); return; }
            // 201 / 206 are rig serialization and >= 220 are Photon's own room events: never touch those
            if (p.rpcLimit && sender > 0 && sender !== rl.me && code !== 201 && code !== 206 && code < 220) {
                if (now - rl.win > 1000) { rl.win = now; rl.cnt = {}; }
                var n = (rl.cnt[sender] || 0) + 1; rl.cnt[sender] = n;
                if (n > p.rpcMax) { drop = true; rl.dropped++; rl.droppedBy[sender] = (rl.droppedBy[sender] || 0) + 1; }
            }
        } catch (e) {}
        if (drop) return;
        return this.method("OnEvent").invoke(ev);
    };
    rl.on = true; rl.m = m;
}
function rpcHookOff() { if (rl.on) { try { rl.m.revert(); } catch (e) {} rl.on = false; rl.m = null; } }
function actorName(actor) {
    return opt(function () { return netName(netSys().method("GetNetPlayerByID").invoke(actor)); }, "") || ("#" + actor);
}
var wd = { lastNow: 0 };
var at = { last: null, selfAt: 0, inRoom: false, joinAt: 0 };
function defenseStep(dt, now) {
    var want = !!(p.rpcLimit || p.crashWatch || p.projSync || p.cosSync);
    if (want !== rl.on) { if (want) rpcHookOn(); else rpcHookOff(); }
    if (rl.on && now - d4.at > 1000) { d4.at = now; rl.me = opt(function () { return Number(netSys().method("get_LocalPlayerID").invoke()); }, -1); }
    if (p.rpcLimit && rl.dropped > rl.told && now - rl.lastTold > 5000) {
        var who = [];
        for (var k in rl.droppedBy) who.push(actorName(Number(k)) + " x" + rl.droppedBy[k]);
        notify("Blocked " + (rl.dropped - rl.told) + " flooded events: " + who.join(", "), 4, "warn", "Rate limiter");
        rl.told = rl.dropped; rl.lastTold = now; rl.droppedBy = {};
    }
    // watchdog: a frame that took way too long means the game froze. say who was talking to us right before
    if (p.crashWatch) {
        if (wd.lastNow && now - wd.lastNow > 1500) {
            var secs = ((now - wd.lastNow) / 1000).toFixed(1), by = {}, n = Math.min(rl.ring.length, 16);
            for (var i = 0; i < n; i++) { var e = rl.ring[i]; if (!e) continue; var key = e.s; by[key] = by[key] || {}; by[key][e.c] = (by[key][e.c] || 0) + 1; }
            var parts = [];
            for (var s in by) { var codes = []; for (var c in by[s]) codes.push("ev" + c + "x" + by[s][c]); parts.push(actorName(Number(s)) + " (" + codes.join(" ") + ")"); }
            var msg = "froze " + secs + "s. last events from: " + (parts.join("; ") || "nobody");
            log("watchdog: " + msg);
            notify(msg, 8, "warn", "Watchdog");
        }
        wd.lastNow = now;
    } else wd.lastNow = 0;
    // snap-back: a jump bigger than anything physics could do in one frame gets undone
    if (p.antiTp) {
        var inRoom = opt(function () { return !!netSys().method("get_InRoom").invoke(); }, false);
        if (inRoom !== at.inRoom) { at.inRoom = inRoom; at.joinAt = now; }
        var b = bodyPos();
        if (at.last && now - at.selfAt > 1500 && now - at.joinAt > 8000) {
            var jump = len3(sub3(b, at.last)), could = len3(vel()) * Math.max(dt, 0.05) * 3 + 4;
            if (jump > Math.max(p.antiTpDist, could)) {
                teleportTo(at.last);
                try { G.rb.method("set_velocity").invoke([0, 0, 0]); } catch (e) {}
                notify("Snapped back from a " + jump.toFixed(0) + "m jump", 3, "warn", "Anti teleport");
                at.selfAt = now; b = at.last;
            }
        }
        at.last = b;
    } else at.last = null;
}

// ---- per-player voice volumes ----
var VOL_SLOTS = 8;
var vc = { at: 0, touched: {}, names: [] };
function volumeStep(now) {
    if (!p.voiceCtl) { if (Object.keys(vc.touched).length) volumeClear(); return; }
    if (now - vc.at < 500) return;
    vc.at = now;
    var rigs = otherRigs().sort(byActor), seen = {};
    for (var i = 0; i < VOL_SLOTS; i++) {
        var d = defOf("vol" + (i + 1)), r = rigs[i];
        var nm = r ? rigName(r) : "(empty)";
        var lbl = "Vol " + (i + 1) + ": " + nm;
        if (d && d.label !== lbl) d.label = lbl;
        if (!r) continue;
        var key = r.handle.toString(); seen[key] = 1;
        var v = p.muteAll ? 0 : Math.max(0, p["vol" + (i + 1)] * p.voiceBoost);
        var cur = vc.touched[key];
        if (cur && cur.v === v) continue;
        if (setVoiceVolume(r, v)) vc.touched[key] = { r: r, v: v };
    }
    for (var k in vc.touched) if (!seen[k]) { try { setVoiceVolume(vc.touched[k].r, 1); } catch (e) {} delete vc.touched[k]; }
}
function setVoiceVolume(r, v) {
    var ok = false;
    ["voiceAudio"].forEach(function (f) { try { var a = r.field(f).value; if (a && !a.isNull()) { a.method("set_volume").invoke(v); ok = true; } } catch (e) {} });
    try { var rc = r.field("rigContainer").value; if (rc && !rc.isNull()) { var a2 = rc.field("replacementVoiceSource").value; if (a2 && !a2.isNull()) a2.method("set_volume").invoke(v); } } catch (e) {}
    return ok;
}
function volumeClear() {
    for (var k in vc.touched) { try { setVoiceVolume(vc.touched[k].r, 1); } catch (e) {} }
    vc.touched = {};
    for (var i = 0; i < VOL_SLOTS; i++) { var d = defOf("vol" + (i + 1)); if (d) d.label = "Vol " + (i + 1) + ": (empty)"; }
}
function resetVolumes() { for (var i = 0; i < VOL_SLOTS; i++) p["vol" + (i + 1)] = 1; p.voiceBoost = 1; p.muteAll = false; vc.at = 0; }

// ---- room info on the wrist ----
var ri = { tag: null, at: 0, fps: 0 };
function roomInfoStep(now, dt) {
    if (!p.roomInfo) { if (ri.tag) { destroyNow(ri.tag.go); ri.tag = null; } return; }
    if (!ri.tag) ri.tag = mkTag(G.localRig.field("playerText1").value);
    if (dt > 0) ri.fps = ri.fps ? ri.fps * 0.95 + (1 / dt) * 0.05 : 1 / dt;
    var lt = tr(G.leftHand), lift = 0.08 + (p.handLabels ? 0.075 : 0);
    var atp = add3(pos3(G.leftHand), mul3(upOf(lt), lift));
    tr(ri.tag.go).method("set_position").invoke(atp);
    tr(ri.tag.go).method("set_rotation").invoke(lookRot(sub3(atp, myHead())));
    if (now - ri.at < 500) return;
    ri.at = now;
    var ns = netSys(), lines = [];
    var inRoom = opt(function () { return !!ns.method("get_InRoom").invoke(); }, false);
    if (!inRoom) lines.push("not in a room");
    else {
        var code = opt(function () { return cstr(ns.method("get_RoomName").invoke()); }, "?");
        var region = opt(function () { return cstr(ns.method("get_CurrentRegion").invoke()); }, "?");
        var mode = opt(function () { return cstr(ns.method("get_GameModeString").invoke()); }, "");
        var cnt = opt(function () { return Number(ns.method("get_RoomPlayerCount").invoke()); }, 0);
        var master = opt(function () { return netName(ns.method("get_MasterClient").invoke()); }, "?");
        var ping = opt(function () { return Number(photonNet().method("GetPing").invoke()); }, -1);
        lines.push(code + "  " + region.toUpperCase() + "  " + cnt + "p");
        if (mode) lines.push(mode.replace(/^DEFAULT/i, "").replace(/^(.{14}).+/, "$1"));
        lines.push("host " + master.replace(/^(.{12}).+/, "$1…"));
        lines.push((ping >= 0 ? ping + "ms  " : "") + Math.round(ri.fps) + "fps");
    }
    var txt = lines.join("\n");
    if (txt !== ri.tag.txt) { ri.tag.tmp.method("set_text").invoke(Il2Cpp.string(txt)); ri.tag.txt = txt; }
    ri.tag.tmp.method("set_fontSize").invoke(0.9);
    ri.tag.tmp.method("set_color").invoke([0.8, 0.9, 1, 1]);
}

// ---- tag feed: who tagged who, straight from the game's tag broadcast handler ----
var tf = { hooks: [], q: [], on: false, lastKey: "", lastAt: 0 };
function netInfoPtr(ptr) {
    if (!ptr || ptr.isNull()) return null;
    var o = new Il2Cpp.Object(ptr);
    return { name: netName(o), actor: actorOf(o), local: !!opt(function () { return o.method("get_IsLocal").invoke(); }, false) };
}
function tagFeedOn() {
    if (tf.on) return;
    tf.on = true;
    var done = {}, errs = [];
    ["GorillaGameManager", "GorillaTagManager"].forEach(function (cn) {
        var cls = opt(function () { return cs().class(cn); }, null);
        if (!cls) return;
        cls.methods.forEach(function (m) {
            if (m.name !== "HandleTagBroadcast" || m.parameters.length < 2) return;
            var key = m.virtualAddress.toString();
            if (done[key]) return;
            done[key] = 1;
            try {
                tf.hooks.push(Interceptor.attach(m.virtualAddress, {
                    onEnter: function (args) {
                        try { tf.q.push({ tagged: netInfoPtr(args[1]), tagger: netInfoPtr(args[2]), at: Date.now() }); } catch (e) {}
                    },
                }));
            } catch (e) { errs.push(cn + "." + m.name + "/" + m.parameters.length + ": " + e); }
        });
    });
    if (!tf.hooks.length) log("tag feed unavailable, no tag handler could be hooked (" + errs.join(" | ") + ")");
    else if (errs.length) log("tag feed: hooked " + tf.hooks.length + " handler(s), skipped " + errs.join(" | "));
}
function tagFeedOff() { tf.hooks.forEach(function (h) { try { h.detach(); } catch (e) {} }); tf.hooks = []; tf.on = false; tf.q = []; }
function tagFeedStep(now) {
    if (!!p.tagFeed !== tf.on) { if (p.tagFeed) tagFeedOn(); else tagFeedOff(); }
    if (!tf.on || !tf.q.length) return;
    var q = tf.q; tf.q = [];
    for (var i = 0; i < q.length; i++) {
        var e = q[i];
        if (!e.tagged || !e.tagger) continue;
        var key = e.tagger.actor + ">" + e.tagged.actor;
        if (key === tf.lastKey && now - tf.lastAt < 500) continue;   // both overloads fire for one tag
        tf.lastKey = key; tf.lastAt = now;
        var me = e.tagged.local, byMe = e.tagger.local;
        if (p.tagFeedMe && !me && !byMe) continue;
        var dist = "";
        if (me) {
            var rigs = otherRigs();
            for (var j = 0; j < rigs.length; j++) if (actorOf(rigNet(rigs[j])) === e.tagger.actor) { dist = " from " + len3(sub3(rigPos(rigs[j]), myHead())).toFixed(1) + "m"; break; }
        }
        var who = (byMe ? "You" : e.tagger.name) + " tagged " + (me ? "YOU" : e.tagged.name) + dist;
        notify(who, 3, me ? "warn" : "info", "Tag");
        if (me && p.tagFeedBuzz) { try { G.tagger.method("StartVibration").invoke(true, 0.8, 0.3); G.tagger.method("StartVibration").invoke(false, 0.8, 0.3); } catch (e2) {} }
    }
}

// ---- ambush reveal: taggers in Ambush are hidden client side, so un-hide them ----
var am = { at: 0, fixed: {} };
function ambushStep(now) {
    if (!p.ambushReveal) { if (Object.keys(am.fixed).length) ambushClear(); return; }
    if (now - am.at < 250) return;
    am.at = now;
    var rigs = otherRigs(), seen = {};
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i], key = r.handle.toString();
        var invis = !!opt(function () { return r.field("IsInvisibleToLocalPlayer").value; }, false);
        var mat = opt(function () { return Number(r.field("setMatIndex").value); }, 0);
        if (!invis && mat !== 13) { if (am.fixed[key]) { ambushRestore(r); delete am.fixed[key]; } continue; }
        seen[key] = 1;
        if (invis) { try { r.method("SetInvisibleToLocalPlayer").invoke(false); } catch (e) {} }
        var skin = r.field("mainSkin").value;
        if (skin && !skin.isNull()) {
            try { if (!skin.method("get_enabled").invoke()) skin.method("set_enabled").invoke(true); } catch (e) {}
            if (mat === 13) {
                var mats = r.field("materialsToChangeTo").value;
                var m = (mats && !mats.isNull() && mats.length > 2) ? mats.get(2) : null;
                if (m && !m.isNull()) {
                    var cur = skin.method("get_sharedMaterial").invoke();
                    if (!cur || cur.isNull() || !cur.handle.equals(m.handle)) skin.method("set_material").invoke(m);
                }
            }
        }
        am.fixed[key] = r;
    }
    for (var k in am.fixed) if (!seen[k]) { ambushRestore(am.fixed[k]); delete am.fixed[k]; }
}
function ambushRestore(r) { try { r.method("ChangeMaterialLocal").invoke(Number(r.field("setMatIndex").value)); } catch (e) {} }
function ambushClear() { for (var k in am.fixed) ambushRestore(am.fixed[k]); am.fixed = {}; }

// ---- follow / orbit a chosen player ----
var fo = { ang: 0, at: 0, name: "" };
function targetRig() {
    var rigs = otherRigs();
    if (!rigs.length) return null;
    var sel = p.targetSel;
    if (sel.indexOf("Slot ") === 0) { rigs.sort(byActor); return rigs[parseInt(sel.slice(5), 10) - 1] || null; }
    var ctx = espCtx(), head = myHead(), best = null, bd = Infinity;
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i];
        if (sel !== "Nearest") {
            var inf = ctx.tag ? isInfected(ctx.tag, rigNet(r)) : false;
            if (sel === "Nearest Tagger" && !inf) continue;
            if (sel === "Nearest Runner" && inf) continue;
        }
        var d = len3(sub3(rigPos(r), head));
        if (d < bd) { bd = d; best = r; }
    }
    return best;
}
function steerTo(desired) {
    var d = sub3(desired, bodyPos());
    var v = mul3(d, 6), m = len3(v), max = p.followMax;
    if (m > max) v = mul3(v, max / m);
    G.rb.method("set_velocity").invoke(v);
}
function followStep(dt, now) {
    var want = p.follow || p.orbit;
    var d = defOf("targetSel");
    if (!want) { if (d && fo.name) { d.label = "Target Player"; fo.name = ""; } return; }
    var r = targetRig();
    if (now - fo.at > 1000) {
        fo.at = now;
        var nm = r ? rigName(r) : "none";
        if (nm !== fo.name && d) { d.label = "Target Player  (" + nm + ")"; fo.name = nm; }
    }
    if (!r) return;
    if (p.followBtn !== "Always" && !btnHeld(p.followBtn)) return;
    var tp = rigPos(r), desired;
    if (p.orbit) {
        fo.ang += p.orbitSpeed * Math.PI / 180 * dt;
        desired = add3(tp, [Math.cos(fo.ang) * p.orbitRadius, 0.3, Math.sin(fo.ang) * p.orbitRadius]);
    } else {
        var fwd = opt(function () { return fwdOf(r.field("head").value.field("rigTarget").value); }, null) || [0, 0, 1];
        fwd[1] = 0; var l = len3(fwd) || 1; fwd = mul3(fwd, 1 / l);
        desired = add3(sub3(tp, mul3(fwd, p.followDist)), [0, 0.3, 0]);
    }
    steerTo(desired);
}

// ---- report board alert: someone's hand on the report button next to your name (hamburbur's check, notify only) ----
var ra = { at: 0, seen: {} };
function reportStep(now) {
    if (!p.reportAlert || now - ra.at < 100) return;
    ra.at = now;
    var lines = cs().class("GorillaScoreboardTotalUpdater").field("allScoreboardLines").value;
    if (!lines || lines.isNull()) return;
    var me = opt(function () { return Number(netSys().method("get_LocalPlayerID").invoke()); }, -1);
    if (me < 0) return;
    var n = lines.method("get_Count").invoke(), buttons = [];
    for (var i = 0; i < n; i++) {
        var line = lines.method("get_Item").invoke(i);
        if (!line || line.isNull()) continue;
        var lp = line.field("linePlayer").value;
        if (!lp || lp.isNull() || actorOf(lp) !== me) continue;
        var btn = line.field("reportButton").value;
        if (!btn || btn.isNull()) continue;
        try { if (!btn.method("get_gameObject").invoke().method("get_activeInHierarchy").invoke()) continue; } catch (e) {}
        buttons.push(pos3(btn));
    }
    if (!buttons.length) return;
    var rigs = otherRigs();
    for (var r = 0; r < rigs.length; r++) {
        var rig = rigs[r], key = rig.handle.toString();
        if (ra.seen[key] && now - ra.seen[key] < 2500) continue;
        var hands = [];
        try { hands.push(pos3(rig.field("leftHandTransform").value)); } catch (e) {}
        try { hands.push(pos3(rig.field("rightHandTransform").value)); } catch (e) {}
        var hit = false;
        for (var b = 0; b < buttons.length && !hit; b++)
            for (var h = 0; h < hands.length; h++) if (len3(sub3(hands[h], buttons[b])) < p.reportRange) { hit = true; break; }
        if (!hit) continue;
        ra.seen[key] = now;
        notify(rigName(rig) + " has a hand on your report button", 5, "warn", "Report board");
    }
}

// ---- toys: portal gun, rocket jump, wingsuit, slingshot yourself (all just your own body's position / velocity) ----
var toy = { portals: [null, null], trig: [false, false], portAt: 0, boom: null, boomAt: 0, rocket: false, pull: null, line: null, web: [null, null], webGrip: [false, false], jump: true, jumped: false, wp: {}, radar: null };
var PORTAL_COL = [[0.2, 0.55, 1, 0.8], [1, 0.55, 0.1, 0.8]];
function portalsClear() { toy.portals.forEach(function (o) { if (o) destroyNow(o.vis.go); }); toy.portals = [null, null]; }
function portalPut(i, hit) {
    var o = toy.portals[i] || (toy.portals[i] = { vis: mkEspObj(overlayMat(PORTAL_COL[i]), 0) });
    o.at = hit.point; o.n = norm3(hit.normal);
    var t = tr(o.vis.go);
    t.method("set_position").invoke(add3(o.at, mul3(o.n, 0.03)));
    t.method("set_rotation").invoke(lookRot(o.n));
    t.method("set_localScale").invoke([1.2, 1.2, 0.04]);
}
function inPortal(o, b) {
    var d = sub3(b, o.at), depth = dot3(d, o.n);
    return depth > -0.3 && depth < 0.6 && len3(sub3(d, mul3(o.n, depth))) < 0.65;
}
function portalStep(now) {
    if (!p.portalGun) { if (toy.portals[0] || toy.portals[1]) portalsClear(); return; }
    var trig = [input.trigger(1) > 0.6, input.trigger(0) > 0.6];
    if (input.grip(1)) {
        var h = gunHand(), from = h.from, dir = h.dir, hit = rayHit(from, dir, 200);
        GUN.draw(from, hit ? hit.point : add3(from, mul3(dir, 30)), hit ? 1 : 0, dir);
        [0, 1].forEach(function (i) { if (hit && trig[i] && !toy.trig[i]) { portalPut(i, hit); GUN.fired(); } });
    }
    toy.trig = trig;
    if (!toy.portals[0] || !toy.portals[1] || now - toy.portAt < 400) return;
    var b = bodyPos();
    for (var i = 0; i < 2; i++) {
        if (!inPortal(toy.portals[i], b)) continue;
        var out = toy.portals[1 - i], speed = Math.max(3, len3(vel()));
        toy.portAt = now;
        teleportTo(add3(out.at, mul3(out.n, 1)));   // teleportTo zeroes the velocity, so it goes back in after
        setVel(mul3(out.n, speed));
        return;
    }
}
function rocketStep(now) {
    if (toy.boom && now - toy.boomAt > 200) { destroyNow(toy.boom.go); toy.boom = null; }
    var held = p.rocketJump && btnHeld(p.rocketBtn), fire = held && !toy.rocket;
    toy.rocket = held;
    if (!fire) return;
    var hit = rayHit(pos3(G.rightHand), fwdOf(tr(G.rightHand)), 60);
    if (!hit) return;
    if (!toy.boom) toy.boom = mkEspObj(overlayMat([1, 0.5, 0.1, 0.5]), 0);
    toy.boomAt = now;
    tr(toy.boom.go).method("set_position").invoke(hit.point); tr(toy.boom.go).method("set_localScale").invoke([1.5, 1.5, 1.5]);
    playTap(84, false, 1);
    var away = sub3(bodyPos(), hit.point), d = len3(away), R = 6;
    if (d < R) setVel(add3(vel(), mul3(norm3(away), p.rocketPow * (1 - d / R))));
}
// turns your speed towards where you look without adding any: height and speed only trade through gravity
function wingVel(v, look, dt) {
    var s = len3(v), k = Math.min(1, 2.5 * dt), d = norm3(add3(mul3(norm3(v), 1 - k), mul3(look, k)));
    var lift = 9.81 * 0.8 * Math.min(1, s / 10) * dt;
    return add3(mul3(d, s), [0, lift, 0]);
}
function wingStep(dt) {
    if (!p.wingsuit || handTouching(true) || handTouching(false)) return;
    if (len3(sub3(pos3(G.leftHand), pos3(G.rightHand))) < 0.9 || groundDist() < 1) return;
    var v = vel(); if (len3(v) < 2) return;
    setVel(wingVel(v, norm3(fwdOf(headT())), dt));
}
function slingStep() {
    var held = p.slingSelf && btnHeld(p.slingBtn);
    if (!held && !toy.pull) return;
    var hand = pos3(G.rightHand), body = bodyPos();
    if (held) {
        if (!toy.pull) toy.pull = sub3(hand, body);   // relative to the body, so falling doesn't count as pulling
        if (!toy.line) toy.line = mkEspObj(overlayMat([1, 0.9, 0.3, 1]));
        setLine(toy.line, hand, add3(body, toy.pull)); setActive(toy.line, true);
        return;
    }
    var shot = sub3(add3(body, toy.pull), hand);
    toy.pull = null; if (toy.line) setActive(toy.line, false);
    if (p.slingSelf && len3(shot) > 0.08) setVel(mul3(shot, p.slingPow));
}
// a rope only pulls: speed away from the anchor is removed once it is tight, sideways speed stays, that is the swing
function webVel(v, from, at, len) {
    var d = sub3(from, at), dist = len3(d);
    if (dist <= len) return v;
    var out = norm3(d), most = -Math.min(12, (dist - len) * 5), away = dot3(v, out);
    return away > most ? add3(v, mul3(out, most - away)) : v;
}
function webStep(i, dt) {
    var hand = i ? G.rightHand : G.leftHand, held = p.spider && input.grip(i), w = toy.web[i];
    if (!held) { toy.webGrip[i] = false; if (w) { destroyNow(w.vis.go); toy.web[i] = null; } return; }
    var from = pos3(hand);
    if (!toy.webGrip[i]) {
        toy.webGrip[i] = true;
        var hit = rayHit(from, fwdOf(tr(hand)), p.webRange);
        if (!hit) return;
        // a bit shorter than the distance, so it lifts you off the ground
        w = toy.web[i] = { at: hit.point, len: hit.dist * 0.85, vis: mkEspObj(overlayMat([0.95, 0.95, 1, 0.9])) };
        playTap(84, !i, 0.5);
    }
    if (!w) return;
    if (input.trigger(i) > 0.6) w.len = Math.max(1.5, w.len - p.webReel * dt);
    setVel(webVel(vel(), from, w.at, w.len));
    setLine(w.vis, from, w.at); setActive(w.vis, true);
}
function jetpackStep(dt) {
    if (!p.jetpack || !btnHeld(p.jetBtn)) return;
    setVel(add3(vel(), mul3(add3([0, 1.2, 0], mul3(fwdOf(headT()), 0.8)), p.jetPow * dt)));
}
function airJumpStep() {
    if (p.airJump === "Off") { toy.jump = true; toy.jumped = false; return; }
    var held = btnHeld(p.airJumpBtn), grounded = handTouching(true) || handTouching(false);
    if (grounded) toy.jumped = false;
    if (held && !toy.jump && !grounded && (p.airJump === "Infinite" || !toy.jumped)) {
        var v = vel();
        setVel([v[0], p.airJumpPow, v[2]]);
        toy.jumped = true;
    }
    toy.jump = held;
}
function wpDrop(i) { var w = toy.wp[i]; if (w && w.vis) { destroyNow(w.vis.go); w.vis = null; } }
function waypointStep() {
    for (var i in toy.wp) {
        var w = toy.wp[i];
        if (!p.wpShow) { wpDrop(i); continue; }
        if (w.vis) continue;
        w.vis = mkEspObj(overlayMat(hsv((i - 1) / 5).concat(0.7)));
        setLine(w.vis, sub3(w.at, [0, 1, 0]), add3(w.at, [0, 40, 0]));
    }
}
// offset from you in the world -> offset from the radar's middle, never further than its edge
function radarDot(d, range, size) { var l = len3(d); return mul3(d, size / Math.max(range, l)); }
function radarClear() {
    if (!toy.radar) return;
    [toy.radar.disc, toy.radar.me].concat(toy.radar.dots).forEach(function (o) { destroyNow(o.go); });
    toy.radar = null;
}
function radarStep() {
    if (!p.radar) { radarClear(); return; }
    espInit();
    var k = bodyScale(), size = 0.12 * k, mid = add3(pos3(G.leftHand), [0, 0.2 * k, 0]), rd = toy.radar;
    function put(o, at, scale) { place(o, at, null, scale); setActive(o, true); }
    if (!rd) rd = toy.radar = { disc: mkEspObj(overlayMat([0.1, 0.1, 0.15, 0.45]), 2), me: mkEspObj(overlayMat([1, 1, 1, 0.9]), 0), dots: [] };
    put(rd.disc, mid, [size * 2, 0.001 * k, size * 2]);
    put(rd.me, mid, [0.012 * k, 0.012 * k, 0.012 * k]);
    var rigs = otherRigs(), ctx = rigs.length ? espCtx() : null, me = bodyPos(), n = 0;
    rigs.forEach(function (r) {
        var es = espShow(r, ctx);
        if (!es.show) return;
        var mat = espMat("line", es), o = rd.dots[n] || (rd.dots[n] = mkEspObj(mat, 0));
        n++;
        espMatFor(o, mat);
        put(o, add3(mid, radarDot(sub3(espPos(r), me), p.radarRange, size)), [0.018 * k, 0.018 * k, 0.018 * k]);
    });
    for (; n < rd.dots.length; n++) setActive(rd.dots[n], false);
}
function toysClear() {
    radarClear();
    for (var i in toy.wp) wpDrop(i);
    toy.web.forEach(function (w) { if (w) destroyNow(w.vis.go); });
    toy.web = [null, null];
    portalsClear();
    if (toy.boom) destroyNow(toy.boom.go);
    if (toy.line) destroyNow(toy.line.go);
    toy.boom = null; toy.line = null; toy.pull = null;
}
function port4Step(dt, now) {
    safe("portal gun", function () { portalStep(now); });
    safe("rocket jump", function () { rocketStep(now); });
    safe("wingsuit", function () { wingStep(dt); });
    safe("slingshot self", slingStep);
    safe("spider left", function () { webStep(0, dt); });
    safe("spider right", function () { webStep(1, dt); });
    safe("jetpack", function () { jetpackStep(dt); });
    safe("air jump", airJumpStep);
    safe("waypoints", waypointStep);
    safe("radar", radarStep);
    safe("defense", function () { defenseStep(dt, now); });
    safe("report alert", function () { reportStep(now); });
    safe("volumes", function () { volumeStep(now); });
    safe("room info", function () { roomInfoStep(now, dt); });
    safe("tag feed", function () { tagFeedStep(now); });
    safe("ambush", function () { ambushStep(now); });
    safe("follow", function () { followStep(dt, now); });
}
function port4Clear() {
    rpcHookOff(); tagFeedOff(); volumeClear(); ambushClear();
    if (ri.tag) { destroyNow(ri.tag.go); ri.tag = null; }
    var d = defOf("targetSel"); if (d) d.label = "Target Player";
    at.last = null; wd.lastNow = 0;
}

// ------------------------------------------------------------------------------------------
// frame loop
// ------------------------------------------------------------------------------------------
var last = Date.now();
onFrame(function () {
    var now = Date.now(); var dt = Math.min(0.1, (now - last) / 1000); last = now; lastDt = dt;
    frameStart(now);
    if (!init()) return;

    safe("movement", function () { movementStep(dt); });
    wrStep(now);
    safe("sound", function () { soundStep(now); });
    safe("rig", rigStep);
    safe("rigmode", function () { rigModeStep(now, dt); });
    safe("upside down", function () { try { flipStep(); } catch (e) { p.flipMe = false; flipStep(); notify("Upside down failed, see Status"); throw e; } });
    safe("player", function () { playerStep(now); });
    safe("board", function () { boardStep(now); });
    safe("esp", espStep);
    safe("esp arrows", function () { arrowStep(now); });
    safe("chams", chamsStep);
    safe("tag", function () { tagStep(now); });
    safe("gun lock", lockStep);
    safe("taggun", function () { gunStep(now); });
    safe("tagself", tagSelfStep);
    safe("projectile", function () { projStep(now); });
    safe("projectile sync", function () { projSyncStep(now); });
    safe("cosmetics sync", function () { cosSyncStep(now); });
    safe("throwable", function () { throwStep(now); });
    safe("guns", gunsStep);
    safe("extra", function () { extraStep(dt); });
    safe("splash", function () { splashStep(now); });
    safe("nametags", nameTagStep);
    safe("computer", function () { computerStep(dt, now); });
    safe("joins", function () { joinStep(now); });
    safe("world", worldStep);
    safe("misc", miscStep);
    safe("port-move", function () { portMovementStep(dt, now); });
    safe("port-player", function () { portPlayerStep(now); });
    safe("playergun", function () { playerGunStep(now, dt); });
    safe("flip", function () { flipAnimStep(now); });
    safe("esp+", function () { espExtraStep(now, dt); });
    safe("xray", xrayStep);
    safe("port-world", function () { portWorldStep(now); });
    safe("handlabels", function () { handLabelStep(now); });
    safe("port2", function () { port2Step(dt, now); });
    safe("joker", function () { jokerStep(dt, now); });
    safe("port4", function () { port4Step(dt, now); });
    safe("cosmetics", function () {
        stepUnlock();
        if (p.keepUnlocked && !unlockQ && now - lastReapply > 15000) {
            lastReapply = now;
            if (needsReapply()) startUnlock();
        }
    });
});

// the menu's own search can pick a cosmetics palm when it runs before the controllers are there: give it the real ones
globalThis.__pluginHands = function () {
    var pl = opt(function () { return cs().class("GorillaLocomotion.GTPlayer").method("get_Instance").invoke(); }, null);
    if (!pl || pl.isNull()) return null;
    var h = [true, false].map(function (left) { return pl.method("GetControllerTransform").invoke(left); });
    return h[0].isNull() || h[1].isNull() ? null : h;
};
onDisable(function () { delete globalThis.__pluginHands; });
onDisable(function () {
    if (!G.ok) return;
    var pl = G.player;
    // one step each: a field a game update removed must not skip the restores after it
    function undo(fn) { try { fn(); } catch (e) { log("cleanup: " + e); } }
    undo(function () { dropPlat("L"); dropPlat("R"); });
    undo(function () { if (clipped) setColliders(true); });
    undo(toysClear);
    undo(espClear);
    undo(arrowsClear);
    undo(gunClear);
    undo(chamsRestore);
    undo(aimClear);
    undo(tagsClear);
    undo(compRestore);
    undo(allowHookOff);
    try { portClear(); } catch (e) { log("port cleanup: " + e); }
    try { port2Clear(); } catch (e) { log("port2 cleanup: " + e); }
    try { jokerClear(); } catch (e) { log("joker cleanup: " + e); }
    try { port4Clear(); } catch (e) { log("port4 cleanup: " + e); }
    undo(function () { if (handClip) { pl.field("leftHandHolding").value = false; pl.field("rightHandHolding").value = false; handClip = false; } });
    undo(function () { if (cpObj) { G.UObject.method("Destroy", 1).invoke(cpObj); cpObj = null; } });
    undo(function () { if (slideOn) pl.field("slideControl").value = G.base.slide; });
    undo(function () { if (noWindOn) { var wo = gfind("Environment Objects/LocalObjects_Prefab/Forest/Environment/Forest_ForceVolumes/"); if (wo && !wo.isNull()) wo.method("SetActive", 1).invoke(true); } });
    undo(thrAway);
    undo(projDrop);
    undo(function () { if (speedOn) { pl.field("maxJumpSpeed").value = G.base.maxJump; pl.method("set_jumpMultiplier").invoke(G.base.jump); } });
    undo(function () { if (velOn) { pl.field("velocityLimit").value = G.base.velLimit; pl.field("slideVelocityLimit").value = G.base.slideLimit; } });
    undo(function () { if (armsOn) tr(pl).method("set_localScale").invoke([1, 1, 1]); });
    undo(function () { if (lastSize !== 1) pl.method("SetScaleMultiplier").invoke(1.0); });
    undo(function () { if (tapsOn) G.tagger.field("tapCoolDown").value = G.base.tapCool; });
    undo(function () { if (reachOn) G.tagger.field("maxTagDistance").value = G.base.tagDist; });
    undo(function () { if (coolOn) G.tagger.field("tagCooldown").value = G.base.tagCool; });
    undo(function () {
        if (lastBoardSpeed !== "Normal") {
            var v = BOARD.Normal;
            pl.field("hoverboardPaddleBoostMultiplier").value = v[0]; pl.field("hoverboardBoostGracePeriod").value = v[1];
            pl.field("hoverboardPaddleBoostMax").value = v[2]; pl.field("hoverTiltAdjustsForwardFactor").value = v[3];
        }
    });
    undo(function () { if (lastBody !== "Default") { var g = bodyRenderer(); g.method("SetCosmeticBodyType").invoke(0); g.method("SetMaterialIndex").invoke(0); } });
    undo(function () { if (afkOn) { try { var pc = staticInstance(cs().class("GorillaNetworking.PhotonNetworkController")); pc.field("disableAFKKick").value = false; } catch (e) {} } });
    undo(function () { G.localRig.method("set_enabled").invoke(true); });
    undo(flipFree);
    undo(function () { var w = headWas || [0, 0, 0]; setHead(w[0], w[1], w[2]); });
});

// ------------------------------------------------------------------------------------------
// cosmetics switcher (the same block is in gtag_pcbots.js and gorilla_tag.js; WA is what differs):
// item pictures by category and a live picture of whoever wears them, worn through the game's CosmeticsController
// ------------------------------------------------------------------------------------------
var WR = { key: "", items: [], i: 0, cats: [], cat: { v: 0 }, sel: { v: -1 }, turn: { v: 0 }, left: { v: false }, worn: {}, wornAt: 0, pics: {}, ring: [], cam: null, rt: null, go: null, want: 0, at: 0, err: "" };
function wrOk(o) { return !!o && !(o.isNull && o.isNull()); }
function wrNum(v) { return typeof v === "number" ? v : Number(v.field("value__").value); }
// only JS holds these, so they're pinned or the game's GC would take them
function wrTexture(size, depth) {
    var K = core().class("UnityEngine.RenderTexture"), t = K.alloc(), ctor = null, pin = t.ref(true);
    K.methods.forEach(function (m) { if (!ctor && m.name === ".ctor" && m.parameterCount === 3 && m.parameters.every(function (q) { return q.type.name === "System.Int32"; })) ctor = m; });
    ctor.bind(t).invoke(size, size, depth);
    t.method("set_hideFlags").invoke(32); // DontUnloadUnusedAsset: survives map loads
    t.method("Create").invoke();
    return { t: t, pin: pin };
}
function wrKill(o) { try { core().class("UnityEngine.Object").method("Destroy", 1).invoke(o); } catch (e) {} }
function wrFree() {
    if (WR.go) wrKill(WR.go);
    Object.keys(WR.pics).map(function (k) { return WR.pics[k]; }).concat([WR.rt]).forEach(function (x) { if (x) { try { x.t.method("Release").invoke(); } catch (e) {} wrKill(x.t); x.pin.free(); } });
    WR.go = WR.cam = WR.rt = null; WR.pics = {}; WR.ring = []; WR.at = 0;
}
// an item's picture. most sit together in one big atlas, so its part is copied out; the last 40 are kept
function wrPic(e) {
    if (WR.pics[e.id] !== undefined) return WR.pics[e.id] && WR.pics[e.id].t;
    var it = wrItem(e), sp = it && it.field("itemPicture").value;
    if (!wrOk(sp)) return null;
    WR.pics[e.id] = null;
    safe("item picture", function () {
        var tex = sp.method("get_texture").invoke(), r = sp.method("get_textureRect").invoke(), w = tex.method("get_width").invoke(), h = tex.method("get_height").invoke();
        var f = function (n) { return r.field(n).value; }, RT = core().class("UnityEngine.RenderTexture"), blit = null;
        core().class("UnityEngine.Graphics").methods.forEach(function (m) { if (m.name === "Blit" && m.parameterCount === 4 && m.parameters[2].type.name === "UnityEngine.Vector2") blit = m; });
        var x = WR.ring.length >= 40 ? WR.ring.shift() : null, pic = x ? WR.pics[x] : wrTexture(128, 0), was = RT.method("get_active").invoke();
        if (x) delete WR.pics[x];
        WR.pics[e.id] = pic; WR.ring.push(e.id);
        try { blit.invoke(tex, pic.t, [f("m_Width") / w, f("m_Height") / h], [f("m_XMin") / w, f("m_YMin") / h]); }
        finally { RT.method("set_active").invoke(was); }
    });
    return WR.pics[e.id] && WR.pics[e.id].t;
}
// the game's own item. null when its list changed since it was read (it's read again then)
function wrItem(e) {
    var it = opt(function () { return WA.list().method("get_Item").invoke(e.i); }, null);
    if (it && str(it.field("itemName").value) === e.id) return it;
    WR.key = ""; return null;
}
// reads the item list a bit at a time (thousands of items would freeze a frame). true = done
function wrScan(ctrl, list) {
    var n = list.method("get_Count").invoke(), key = WA.who() + ":" + n;
    if (WR.key !== key) { WR.key = key; WR.items = []; WR.i = 0; WR.cats = []; WR.sel.v = -1; WR.wornAt = 0; }
    if (WR.i >= n) return true;
    for (var k = 0; k < 100 && WR.i < n; k++, WR.i++) {
        var it = list.method("get_Item").invoke(WR.i), id = str(it.field("itemName").value);
        if (!id || id === "null" || id === "NOTHING" || it.field("isNullItem").value) continue;
        WR.items.push({ i: WR.i, id: id, c: wrNum(it.field("itemCategory").value), n: str(it.field("overrideDisplayName").value) || str(it.field("displayName").value) || id });
    }
    if (WR.i < n) return false;
    var names = {}, by = {};
    opt(function () { ctrl.class.nested("CosmeticCategory").fields.forEach(function (f) { if (f.isStatic) names[wrNum(f.value)] = f.name; }); }, null);
    WR.items.sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; }).forEach(function (e) {
        var nm = names[e.c] || "Category " + e.c; if (["None", "Count", "Set", "Collectable"].indexOf(nm) >= 0) return;
        if (!by[e.c]) WR.cats.push(by[e.c] = { c: e.c, n: nm, items: [], rows: [] });
        by[e.c].items.push(e);
        // getters: only the rows on screen load a picture
        by[e.c].rows.push({ label: e.n, get sub() { return WR.worn[e.id] ? "wearing it, tap to take off" : "tap to wear"; }, get icon() { return opt(function () { return wrPic(e); }, null); } });
    });
    WR.cats.sort(function (a, b) { return a.c - b.c; });
    return true;
}
function wrNames(set) { var a = set.field("items").value, out = []; for (var i = 0; i < a.length; i++) out.push(str(a.get(i).field("itemName").value) || "null"); return out; }
function wrDraw(ui) {
    var ctrl = opt(function () { return WA.ctrl(); }, null), list = ctrl && opt(function () { return WA.list(); }, null), now = Date.now();
    if (!wrOk(ctrl) || !wrOk(list)) { ui.textDisabled("cosmetics aren't loaded yet"); return; }
    try { if (!wrScan(ctrl, list)) { ui.textDisabled("loading items... " + WR.i); return; } }
    catch (x) { ui.textDisabled("can't read this copy's cosmetics: " + String(x).slice(0, 80)); return; }
    if (!WR.cats.length) { ui.textDisabled("no items here yet"); return; }
    if (now - WR.wornAt > 500) { WR.wornAt = now; WR.worn = {}; opt(function () { WA.worn().forEach(function (n) { WR.worn[n] = 1; }); }, null); }
    WR.want = now;
    if (WR.cat.v >= WR.cats.length) WR.cat.v = 0;
    if (ui.chips("##wrcat", WR.cat, WR.cats.map(function (c) { return c.n + " " + c.items.length; }), { multi: false })) WR.sel.v = -1;
    var cat = WR.cats[WR.cat.v], e = cat.items[WR.sel.v];
    if (WR.at && WR.rt) { ui.image(WR.rt.t, 240, 240); if (e) { ui.sameLine(); ui.image(opt(function () { return wrPic(e); }, null), 120, 120); } }
    else ui.textDisabled(WR.err || "preview loading...");
    ui.sliderFloat("Turn##wr", WR.turn, -180, 180);
    ui.checkbox("Left Hand (held items)##wr", WR.left);
    if (ui.listBox("##wrlist", WR.sel, cat.rows, { rows: 6 }) && cat.items[WR.sel.v]) {
        e = cat.items[WR.sel.v];
        run(function () { var it = wrItem(e); if (!it) throw new Error("the item list changed, tap it again"); WA.press(it, WR.left.v); WR.wornAt = 0; });
    }
}
// the picture of whoever wears it: a switched off camera, drawn by hand 5 times a second while the page is open. it only
// sees from 0.55 m in front of them to a bit behind, so the menu and walls don't get in the way
function wrStep(now) {
    if (now - WR.want > 400 || now - WR.at < 200) return;
    try {
        var rig = WA.rig(); if (!wrOk(rig)) { WR.at = 0; WR.err = WA.norig; return; }
        if (!wrOk(WR.cam) || !opt(function () { return !WR.go.field("m_CachedPtr").value.isNull(); }, true)) {
            if (WR.go) wrKill(WR.go);
            WR.rt = WR.rt || wrTexture(256, 16);
            var GO = core().class("UnityEngine.GameObject"), go = GO.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gt_wardrobe"));
            WR.go = go;
            core().class("UnityEngine.Object").method("DontDestroyOnLoad").invoke(go);
            var cam = go.method("AddComponent", 1).invoke(core().class("UnityEngine.Camera").type.object);
            cam.method("set_enabled").invoke(false);
            opt(function () { cam.method("set_stereoTargetEye").invoke(0); }, null); // None: never draws to the headset
            cam.method("set_targetTexture").invoke(WR.rt.t);
            cam.method("set_clearFlags").invoke(2); // SolidColor
            cam.method("set_backgroundColor").invoke([0.12, 0.12, 0.15, 1]);
            cam.method("set_fieldOfView").invoke(30);
            cam.method("set_nearClipPlane").invoke(1.65);
            cam.method("set_farClipPlane").invoke(3.2);
            WR.cam = cam;
        }
        var hd = opt(function () { return rig.field("head").value.field("rigTarget").value; }, null); if (!wrOk(hd)) hd = rig;
        var h = pos3(hd), f = X(tr(hd).method("get_forward").invoke()), a = Math.atan2(f[0], f[2]) + WR.turn.v * Math.PI / 180, d = [Math.sin(a), 0, Math.cos(a)], t = tr(WR.go);
        t.method("set_position").invoke([h[0] + d[0] * 2.2, h[1] - 0.2, h[2] + d[2] * 2.2]);
        t.method("set_rotation").invoke(core().class("UnityEngine.Quaternion").method("LookRotation", 1).invoke([-d[0], 0, -d[2]]));
        WR.cam.method("Render").invoke();
        WR.at = now; WR.err = "";
    } catch (e) { WR.at = 0; WR.want = 0; WR.err = "no preview: " + String(e).slice(0, 80); safe("wardrobe preview", function () { throw e; }); }
}
var WA = {
    who: function () { return 0; },
    norig: "your gorilla isn't loaded yet",
    ctrl: cosmeticsCtrl,
    list: function () { return cosmeticsCtrl().field("unlockedCosmetics").value; },
    worn: function () { return wrNames(cosmeticsCtrl().field("currentWornSet").value); },
    rig: function () { return G.localRig; },
    press: function (it, left) { cosmeticsCtrl().method("PressWardrobeItemButton", 2).invoke(it, left); },
};
onDisable(wrFree);

function rigTree(ui, pick, roots) {
    var hit = ui.objectTree("Players##rigtree", roots, pick);
    if (!hit) { ui.textDisabled("open a player, then pick an object, component or value"); return; }
    var shown = !!hit.object.method("get_activeSelf").invoke();
    ui.text(hit.field ? hit.component.class.name + "." + hit.field : hit.name);
    if (ui.button(shown ? "Hide For Me##rigtree" : "Show##rigtree")) hit.object.method("SetActive").invoke(!shown);
    if (hit.component && !hit.field && hit.component.tryMethod("get_enabled", 0)) {
        var on = !!hit.component.method("get_enabled", 0).invoke();
        ui.sameLine(); if (ui.button(on ? "Turn Component Off##rigtree" : "Turn Component On##rigtree")) hit.component.method("set_enabled", 1).invoke(!on);
    }
    ui.sameLine(); if (ui.button("Copy Name##rigtree")) { ui.setClipboard(pick.v); notify("copied"); }
}
// live tree of you and everyone in the room: rigs, their components, the values inside them, child objects
var rigPick = { v: "" };
function playerTree(ui) {
    if (!G.ok || !ui.objectTree || !ui.collapsingHeader("Player Components", false)) return;
    rigTree(ui, rigPick, function () {
        var out = [{ label: "You", object: G.localRig }, { label: "Your Body (GTPlayer)", object: G.player }];
        otherRigs().forEach(function (r) { out.push({ label: rigName(r) || "player", object: r }); });
        return out;
    });
}

tab(function (ui) {
    playerTree(ui);
    if (G.ok && ui.collapsingHeader("Cosmetics Switcher", false)) wrDraw(ui);
    ui.separator();
    ui.text("Status");
    ui.text("init: " + (G.ok ? "ok" : ("not ready" + (G.initErr ? " - " + G.initErr : ""))));
    if (G.ok) {
        var mgr = null, rigsN = -1;
        try { mgr = tagManager(); } catch (e) {}
        try { rigsN = otherRigs().length; } catch (e) {}
        ui.text("tag manager: " + (mgr ? mgr.class.name : "none (not an infection room)") + "   other rigs: " + rigsN);
    }
    var keys = Object.keys(seenErr);
    if (keys.length) { ui.text("errors (first time each):"); keys.slice(0, 8).forEach(function (k) { ui.text(" " + k + ": " + String(seenErr[k]).slice(0, 70)); }); }
    else ui.text("errors: none so far");
    if (p.compOn) ui.text("computer: page " + comp.lastState + "  text writes " + comp.applied + "  hooks " + (comp.hook ? "keys " : "") + (comp.tickHook ? "tick" : "") + (comp.err ? "  err " + comp.err.slice(0, 50) : ""));
});

log("gorilla tag plugin v3.4 loaded");

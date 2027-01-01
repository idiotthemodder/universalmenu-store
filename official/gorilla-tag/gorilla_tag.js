// gorilla_tag.js - Gorilla Tag plugin for the universal menu (v3.5).
// game: com.AnotherAxiom.GorillaTag, com.tacticalV28
// Ported from the J0ker Client source plus the il2cpp dump. v3.2 adds mods ported from the
// Seralyth Menu and hamburbur sources (self-only movement, rig poses, ESP styles, visuals). Drop it in Mods/imgui_plugins,
// turn the plugin on in the Plugins tab, tick what you want. The Status block at the bottom
// of the page shows whether setup worked and the first error of each feature.
//
// Inputs: [G] = right grip, [G + T] = aim with right grip and fire with right trigger.
// Mods that need their own button have a button picker next to them.
// Left out on purpose: lag, kick, destroy, tag all, vibrate/slow all, big lobbies, anti report /
// anti staff / auto mod bypass, report all, fling/freeze/grab all, spawn spam, master-only chaos,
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
var COMP_WALLS = { "Night": [[0.13, 0.10, 0.27], [0.02, 0.02, 0.07]], "Calm": [[0.12, 0.26, 0.34], [0.03, 0.06, 0.13]], "Blue": [[0.06, 0.24, 0.62], [0.02, 0.06, 0.24]], "Sunset": [[0.50, 0.19, 0.33], [0.10, 0.04, 0.17]], "Forest": [[0.07, 0.29, 0.18], [0.02, 0.08, 0.07]], "Black": [[0, 0, 0], [0, 0, 0]] };
var COMP_WALL_NAMES = Object.keys(COMP_WALLS);
// leaderboards: fonts every Quest has, and button shapes as distance from the middle at an angle (or a rounded box: width, height, corner)
var LB_FONTS = { "Game": "", "Meta": "/product/fonts/Optimistic_A_Bold.ttf", "Clean": "/system/fonts/SourceSansPro-Bold.ttf", "Roboto": "/system/fonts/RobotoStatic-Regular.ttf", "Small Caps": "/system/fonts/CarroisGothicSC-Regular.ttf",
    "Handwritten": "/system/fonts/ComingSoon.ttf", "Fancy": "/system/fonts/DancingScript-Regular.ttf", "Typewriter": "/system/fonts/CutiveMono.ttf", "Serif": "/system/fonts/NotoSerif-Bold.ttf", "Code": "/system/fonts/DroidSansMono.ttf" };
var LB_SHAPES = { "Rounded": [1, 1, 0.3], "Square": [1, 1, 0.08], "Circle": [1, 1, 0.5], "Pill": [1, 0.64, 0.32],
    "Cookie": function (a) { return 0.462 + 0.038 * Math.cos(8 * a); }, "Clover": function (a) { return 0.44 - 0.07 * Math.cos(4 * a); },
    "Hexagon": function (a) { var s = Math.PI / 3, q = ((a % s) + s) % s - s / 2; return Math.min(0.5, 0.45 / Math.cos(q)); } };
var ESP_PAL = { "Cyan": [0.35, 0.8, 0.95], "Green": [0.4, 0.9, 0.5], "Pink": [1, 0.5, 0.75], "Purple": [0.7, 0.5, 1], "White": [0.95, 0.95, 0.95], "Orange": [1, 0.65, 0.3], "Yellow": [0.95, 0.9, 0.4], "Soft Red": [0.95, 0.4, 0.42], "Rainbow": null };
var ESP_PAL_NAMES = Object.keys(ESP_PAL);
// modes that run on every map, by the game's own names
var MOD_MODES = { "Same As Game": "", "Casual": "Casual", "Infection": "Infection", "Freeze Tag": "FreezeTag", "Hunt": "HuntDown", "Paintbrawl": "Paintbrawl", "Ambush": "Ambush" };
var TAG_COLS = ["Status", "Their Colour", "Custom"].concat(ESP_PAL_NAMES);   // name tag colours
// the game's own map numbers (GTZone)
var MAPS = { "Forest": 0, "City": 1, "Canyon": 3, "Beach": 4, "Mountain": 5, "Clouds": 6, "Cave": 7, "Metropolis": 12, "Arcade": 15, "Bayou": 16, "Monke Blocks": 18, "Mall": 19, "Mines": 20, "Arena": 21, "Hoverboard": 22, "Critters": 23, "Ghost Reactor": 24, "Space": 38 };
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

// needs: "fly" = the menu only shows the row while fly is on, "head=Head Bang" = while head is on that, a list = any of them.
// menus from before 2026-12-24 ignore it and show every row
var DEFS = [
    { type: "label", label: "Fly", section: true },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "hold the chosen button to fly where you look" },
    { type: "select", needs: "fly", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "select", needs: "fly", key: "flyStyle", label: "Fly Style", options: ["Teleport", "Slingshot", "Zero-G Slingshot"], default: "Teleport", desc: "teleport is the classic fly. slingshot adds velocity instead, so it feels elastic. zero-g also cancels gravity while you hold the button" },
    { type: "bool", needs: "fly", key: "handFly", label: "Hand Fly", default: false, desc: "fly where your right hand points instead of where you look" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 40, default: 10, decimals: 1 },
    { type: "bool", key: "joyFly", label: "Joystick Fly [J]", default: false, desc: "left stick moves you relative to where you look, no button needed" },
    { type: "bool", key: "barkFly", label: "Bark Fly [J]", default: false, desc: "left stick moves, right stick goes up and down, gravity is off. the fly from the Bark menu" },
    { type: "bool", key: "noclipFly", label: "Noclip Fly", default: false, desc: "hold the chosen button to fly where you look through everything, you keep the speed when you let go" },
    { type: "select", needs: "noclipFly", key: "noclipFlyBtn", label: "Noclip Fly Button", options: BTNS, default: "X" },
    { type: "bool", key: "drStrange", label: "Dr Strange Fly [G + G]", default: false, desc: "hold both grips, you fly along the line from your left hand to your right hand" },
    { type: "bool", key: "ironMonke", label: "Iron Monke [G]", default: false, desc: "grip pushes you off the side of that hand" },
    { type: "bool", key: "jetpack", label: "Jetpack", default: false, desc: "hold the button to thrust up and towards where you look" },
    { type: "select", needs: "jetpack", key: "jetBtn", label: "Jetpack Button", options: BTNS, default: "Left Trigger" },
    { type: "float", needs: "jetpack", key: "jetPow", label: "Jetpack Power", min: 10, max: 60, default: 20, decimals: 0 },
    { type: "bool", key: "drive", label: "Drive [J]", default: false, desc: "left stick drives you along the ground like an invisible car" },
    { type: "float", needs: "drive", key: "driveSpeed", label: "Drive Speed", min: 1, max: 30, default: 8, decimals: 1 },
    { type: "bool", key: "wingsuit", label: "Wingsuit", default: false, desc: "spread your arms in the air and steer by looking. dive to pick up speed, look up to trade it for height" },
    { type: "bool", key: "upDown", label: "Up And Down [T / G]", default: false, desc: "right trigger goes up, right grip goes down, both together freeze you" },
    { type: "bool", key: "leftRight", label: "Left And Right [T / G]", default: false, desc: "right trigger slides you left, right grip slides you right, gravity is off while held" },
    { type: "bool", key: "fwdBack", label: "Forwards And Backwards [T / G]", default: false, desc: "right trigger pushes you forward, right grip pulls you back, gravity is off while held" },

    { type: "label", label: "Speed & Jumps", section: true },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", needs: "speed", key: "maxJumpSpeed", label: "Max Jump Speed", min: 6.5, max: 20, default: 9, decimals: 1 },
    { type: "float", needs: "speed", key: "jumpMult", label: "Jump Multiplier", min: 1.1, max: 20, default: 1.6, decimals: 1 },
    { type: "bool", needs: "speed", key: "gripSpeed", label: "Speed Boost: Right Grip Only", default: false, desc: "the speed boost above only applies while right grip is held" },
    { type: "bool", key: "noVelLimit", label: "No Velocity Limit", default: false },
    { type: "bool", key: "alwaysMax", label: "Always Max Velocity", default: false, desc: "every touch sends you off at the velocity limit" },
    { type: "bool", key: "dash", label: "Dash", default: false, desc: "the chosen button flings you forward" },
    { type: "select", needs: "dash", key: "dashBtn", label: "Dash Button", options: BTNS, default: "A" },
    { type: "float", needs: "dash", key: "dashPower", label: "Dash Power", min: 2, max: 40, default: 10, decimals: 0 },
    { type: "bool", key: "pullMod", label: "Pull Mod [G]", default: false, desc: "a small pull forward every time a gripped hand leaves the ground, speed without touching the speed values" },
    { type: "float", needs: "pullMod", key: "pullPower", label: "Pull Power", min: 0.01, max: 0.5, default: 0.1, decimals: 2 },
    { type: "bool", key: "strafe", label: "Strafe", default: false, desc: "keeps you moving forward at max jump speed while you are in the air" },
    { type: "bool", key: "slideControl", label: "Slide Control", default: false, desc: "full control on ice" },
    { type: "bool", key: "frozone", label: "Frozone [G]", default: false, desc: "grip leaves a trail of slippery ice platforms under that hand" },
    { type: "bool", key: "funnyRun", label: "Auto Funny Run", default: false, desc: "hold the chosen button" },
    { type: "select", needs: "funnyRun", key: "funnyBtn", label: "Funny Run Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "autoWalk", label: "Auto Walk [J]", default: false, desc: "push the left stick and your hands walk for you. click the stick to go faster" },
    { type: "bool", key: "reverseVel", label: "Reverse Velocity", default: false, desc: "the chosen button flips your velocity (half a second cooldown)" },
    { type: "select", needs: "reverseVel", key: "reverseBtn", label: "Reverse Velocity Button", options: BTNS, default: "A" },
    { type: "label", label: "Jumps" },
    { type: "select", key: "airJump", label: "Air Jump", options: ["Off", "Double", "Infinite"], default: "Off", desc: "press the button in the air to jump again. double = once until a hand touches something" },
    { type: "select", needs: "airJump", key: "airJumpBtn", label: "Air Jump Button", options: BTNS, default: "A" },
    { type: "float", needs: "airJump", key: "airJumpPow", label: "Air Jump Power", min: 4, max: 25, default: 9, decimals: 0 },
    { type: "bool", key: "longJump", label: "Long Jump", default: false, desc: "hold the chosen button in the air to keep sliding forward, looks like a legit long jump" },
    { type: "select", needs: "longJump", key: "longJumpBtn", label: "Long Jump Button", options: BTNS, default: "A" },
    { type: "bool", key: "flickJump", label: "Flick Jump", default: false, desc: "the chosen button snaps your right hand 1.5m down for a huge push" },
    { type: "select", needs: "flickJump", key: "flickBtn", label: "Flick Jump Button", options: BTNS, default: "A" },
    { type: "bool", key: "rocketJump", label: "Rocket Jump", default: false, desc: "press the button to blast where your right hand points. aim at the ground or a wall close to you to get launched" },
    { type: "select", needs: "rocketJump", key: "rocketBtn", label: "Rocket Button", options: BTNS, default: "B" },
    { type: "float", needs: "rocketJump", key: "rocketPow", label: "Rocket Power", min: 5, max: 40, default: 16, decimals: 0 },
    { type: "bool", key: "slingSelf", label: "Slingshot Yourself", default: false, desc: "hold the button, pull your right hand back, let go" },
    { type: "select", needs: "slingSelf", key: "slingBtn", label: "Slingshot Button", options: BTNS, default: "A" },
    { type: "float", needs: "slingSelf", key: "slingPow", label: "Slingshot Power", min: 10, max: 80, default: 35, decimals: 0 },
    { type: "bool", key: "bunnyHop", label: "Bunny Hop", default: false, desc: "you jump again every time you touch the ground" },
    { type: "bool", key: "bouncy", label: "Bouncy", default: false, desc: "your body bounces off the ground" },
    { type: "bool", key: "featherFall", label: "Feather Falling", default: false, desc: "you drift down slowly instead of dropping" },
    { type: "bool", key: "airGrab", label: "Air Grab [G]", default: false, desc: "hold grip and pull yourself through the air with that hand, let go to throw yourself" },
    { type: "float", needs: "airGrab", key: "airGrabPow", label: "Air Grab Power", min: 0.5, max: 5, default: 1.5, decimals: 1 },
    { type: "bool", key: "birdFly", label: "Bird Fly", default: false, desc: "flap both arms down to fly up and forward, keep them stretched out to glide" },
    { type: "float", needs: "birdFly", key: "birdPow", label: "Flap Power", min: 1, max: 15, default: 5, decimals: 1 },
    { type: "bool", key: "airStuck", label: "Air Stuck", default: false, desc: "hold the chosen button to stop dead in mid-air" },
    { type: "select", style: "bind", needs: "airStuck", key: "airStuckBtn", label: "Air Stuck Button", options: BINDS, default: "A" },
    { type: "bool", key: "lockHeight", label: "Lock Height", default: false, desc: "you stay at the height you turned it on at" },
    { type: "bool", key: "fastSwim", label: "Fast Swim", default: false, desc: "real water only, Air Swim counts too" },
    { type: "float", needs: "fastSwim", key: "swimMax", label: "Top Swim Speed", min: 4, max: 30, default: 12, decimals: 0 },
    { type: "label", label: "Gravity & Time" },
    { type: "select", key: "gravity", label: "Gravity", options: ["Normal", "Zero", "Low", "High", "Invert"], default: "Normal" },
    { type: "select", key: "timeWarp", label: "Time Warp", options: ["Normal", "Slow", "Quick"], default: "Normal", desc: "slows down or speeds up your own physics" },
    { type: "float", key: "gameSpeed", label: "Game Speed", min: 0.25, max: 2, default: 1, decimals: 2, desc: "your own time scale, 1 is normal. only you see it" },

    { type: "label", label: "Walls & Climbing", section: true },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "hold the chosen button to turn the map colliders off" },
    { type: "select", needs: "noclip", key: "clipBtn", label: "No Clip Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "handNoclip", label: "Hand Noclip", default: false, desc: "your hands stop colliding with the map" },
    { type: "bool", key: "wallWalk", label: "Wall Walk [G]", default: false, desc: "grip sticks you to whatever your hand last touched" },
    { type: "bool", key: "wallAssist", label: "Wall Assist [G]", default: false, desc: "left grip pulls you into the last wall you touched" },
    { type: "float", needs: "wallAssist", key: "wallAssistPow", label: "Wall Assist Strength", min: 1, max: 10, default: 3, decimals: 1 },
    { type: "select", key: "autoClimb", label: "Auto Climb [G]", options: ["Off", "Pinch Climb", "Elevator Climb"], default: "Off", desc: "hold right grip and your hands do the climbing animation for you" },
    { type: "bool", key: "groundHelper", label: "Ground Helper [G]", default: false, desc: "right grip kills upward velocity so you stay on the ground while running" },
    { type: "bool", key: "ropeReach", label: "Rope Grab Reach", default: false, desc: "grab ropes and vines from further away" },
    { type: "bool", key: "climbAny", label: "Climb Anything [G]", default: false, desc: "touch any surface and hold grip, your hand sticks there. let go while moving to throw yourself" },
    { type: "select", key: "slip", label: "Surfaces", options: ["Normal", "No Slip", "All Ice"], default: "Normal", desc: "no slip = ice and slippery walls hold like normal ground. all ice = the opposite. a few special surfaces keep their own grip" },
    { type: "bool", key: "platforms", label: "Platforms", default: false, desc: "hold grip (or trigger) and a platform appears at your palm, turned like your hand. let go and it's gone" },
    { type: "bool", needs: "platforms", key: "platTrigger", label: "Platforms Use Trigger", default: false },
    { type: "select", needs: "platforms", key: "platColor", label: "Platform Color", options: ["Black", "White", "Red", "Green", "Blue", "Yellow", "Magenta"], default: "Black" },
    { type: "bool", needs: "platforms", key: "platNet", label: "Networked Platforms", default: true, desc: "players who also run this plugin see your platforms. everyone else still sees nothing" },
    { type: "bool", key: "platSee", label: "See Mod Users' Platforms", default: true, desc: "shows the platforms of players who run this plugin. you can't stand on them, so nobody can box you in" },
    { type: "bool", key: "grapple", label: "Grappling Hooks [G]", default: false, desc: "grip shoots a hook out of that hand and pulls you towards it" },
    { type: "bool", key: "spider", label: "Spider Swing [G + T]", default: false, desc: "grip shoots a web where that hand points and you swing on it, trigger on the same hand reels you in, let go to fly off. keep Grappling Hooks off, they use grip too" },
    { type: "float", needs: "spider", key: "webRange", label: "Web Range", min: 10, max: 150, default: 60, decimals: 0 },
    { type: "float", needs: "spider", key: "webReel", label: "Web Reel Speed", min: 2, max: 30, default: 10, decimals: 0 },
    { type: "bool", key: "airSwim", label: "Air Swim", default: false, desc: "puts a water volume around you so you swim through the air (copies the cave water, load the beach side first)" },
    { type: "label", label: "Colliders" },
    { type: "bool", key: "noBodyCol", label: "No Body Collider", default: false },
    { type: "bool", key: "noHeadCol", label: "No Head Collider", default: false },
    { type: "bool", key: "solidPlayers", label: "Solid Players", default: false, desc: "invisible colliders on every other player so you can stand on them (only on your side)" },
    { type: "bool", key: "safetyBubble", label: "Safety Bubble", default: false, desc: "teleports you 2m away from anyone who gets within 2m of you" },
    { type: "button", label: "Disable Block Colliders", desc: "removes the colliders from placed monke blocks on your side", onClick: function () { run(disableBlockColliders); } },

    { type: "label", label: "Teleport", section: true },
    { type: "select", key: "teleGun", label: "Teleport Gun [G + T]", options: ["Off", "Teleport", "Airstrike", "Fly Towards"], default: "Off", desc: "hold right grip to aim (line + dot), right trigger teleports you there. airstrike drops you from 30m up, fly towards flies you at the dot while you hold the trigger" },
    { type: "button", label: "Teleport To Random Player", onClick: function () { run(function () { tpRandom(0); }); } },
    { type: "button", label: "Airstrike Random Player", onClick: function () { run(function () { tpRandom(30); }); } },
    { type: "bool", key: "enderPearl", label: "Ender Pearl [G]", default: false, desc: "hold grip to hold a pearl in that hand, let go to throw it, you teleport to where it lands" },
    { type: "bool", key: "portalGun", label: "Portal Gun [G]", default: false, desc: "hold right grip to aim, right trigger = blue portal, left trigger = orange. walk or fall into one and you fly out of the other at the same speed" },
    { type: "button", label: "Clear Portals", onClick: function () { run(portalsClear); } },
    { type: "bool", key: "checkpoint", label: "Checkpoint [G]", default: false, desc: "hold right grip to place it, the chosen button teleports you back" },
    { type: "select", needs: "checkpoint", key: "cpBtn", label: "Checkpoint Button", options: BTNS, default: "A" },
    { type: "bool", key: "rewind", label: "Rewind", default: false, desc: "hold the chosen button to run back through where you've been" },
    { type: "select", needs: "rewind", key: "rewindBtn", label: "Rewind Button", options: BTNS, default: "Y" },
    { type: "bool", key: "macro", label: "Macro", default: false, desc: "hold the record button while you run a route (up to 60 s), then hold the play button to run it again from its start" },
    { type: "select", style: "bind", needs: "macro", key: "macroRecBtn", label: "Macro Record Button", options: BINDS, default: "Left Stick" },
    { type: "select", style: "bind", needs: "macro", key: "macroPlayBtn", label: "Macro Play Button", options: BINDS, default: "Right Stick" },
    { type: "select", key: "mapSel", label: "Map", options: Object.keys(MAPS), default: "Forest" },
    { type: "button", label: "Teleport To Map", desc: "loads the map and puts you at its spawn. in a public room this can switch your room like walking there does, No Network Triggers stops that", onClick: function () { run(mapGo); } },
    { type: "label", label: "Waypoints" },
    { type: "int", key: "wpSlot", label: "Waypoint Slot", min: 1, max: 5, default: 1 },
    { type: "button", label: "Save Waypoint", onClick: function () { run(function () { if (!init()) throw new Error("not ready"); wpDrop(p.wpSlot); toy.wp[p.wpSlot] = { at: bodyPos(), vis: null }; notify("Waypoint " + p.wpSlot + " saved"); }); }, desc: "kept until the game closes" },
    { type: "button", label: "Go To Waypoint", onClick: function () { run(function () { var w = toy.wp[p.wpSlot]; if (!w) { notify("Waypoint " + p.wpSlot + " is empty"); return; } teleportTo(w.at); }); } },
    { type: "button", label: "Clear Waypoint", onClick: function () { run(function () { wpDrop(p.wpSlot); delete toy.wp[p.wpSlot]; }); } },
    { type: "bool", key: "wpShow", label: "Show Waypoints", default: true, desc: "a coloured beam through every saved waypoint, only you see it" },

    { type: "label", label: "Tag", section: true },
    { type: "bool", key: "tagGun", label: "Tag Gun [G + T]", default: false, desc: "hold right grip to aim (line + dot), right trigger tags the target. share the grip with platforms, so keep those off" },
    { type: "bool", key: "tagAll", label: "Tag Everyone", default: false, desc: "while you are infected, tags everyone who isn't, one after another. for players further than 4.5 m your body hides in the ground under them for a moment, you stay where you are" },
    { type: "bool", key: "tagAura", label: "Tag Aura", default: false, desc: "while you are infected, tags uninfected players inside the range" },
    { type: "float", needs: "tagAura", key: "auraRange", label: "Aura Range", min: 1, max: 6, default: 3, decimals: 1 },
    { type: "bool", needs: "tagAura", key: "auraInView", label: "Tag Aura: In View Only", default: false, desc: "only tags players you are roughly looking at, looks a lot more natural" },
    { type: "bool", key: "tagReach", label: "Tag Reach", default: false, desc: "raises GorillaTagger.maxTagDistance" },
    { type: "float", needs: "tagReach", key: "tagReachDist", label: "Reach Distance", min: 0.5, max: 6, default: 2, decimals: 1 },
    { type: "bool", key: "tagSelf", label: "Tag Self", default: false, desc: "hold the chosen button to get tagged by an infected player" },
    { type: "select", needs: "tagSelf", key: "selfBtn", label: "Tag Self Button", options: BTNS, default: "X" },
    { type: "bool", key: "noCooldown", label: "No Tag Cooldown", default: false },
    { type: "bool", key: "noTagFreeze", label: "No Tag Freeze", default: false },
    { type: "bool", key: "rockGun", label: "Rock Gun [G + T] [master]", default: false, desc: "aim at a player and pull the trigger to make them it, works when you are the master client in infection" },
    { type: "select", key: "tagSound", label: "Tag Sound", options: TAG_SOUNDS, default: "Tag" },
    { type: "button", label: "Play Tag Sound [master]", desc: "plays the chosen game sound for the whole room, the game only accepts it from the master client", onClick: function () { run(playTagSound); } },

    { type: "label", label: "ESP (through walls)", section: true },
    { type: "bool", key: "espBoxes", label: "Box ESP", default: false, desc: "infected color vs normal color (infection modes)" },
    { type: "select", needs: "espBoxes", key: "espShape", label: "Box ESP Shape", options: ["Cuboid", "Cube", "Sphere", "Capsule"], default: "Cuboid" },
    { type: "bool", key: "espHollow", label: "Hollow Box ESP", default: false, desc: "a square outline on every player that always faces you" },
    { type: "bool", key: "chams", label: "Player ESP (chams)", default: false, desc: "recolors every other rig and draws it on top of everything" },
    { type: "bool", key: "espSkeleton", label: "Skeleton", default: false, desc: "thin lines from the body to the head and both hands" },
    { type: "bool", key: "espBones", label: "Bone ESP", default: false, desc: "turns on the game's own x-ray skeleton on every player" },
    { type: "bool", key: "espHeads", label: "Head Dots", default: false, desc: "a small dot on every head" },
    { type: "bool", key: "espLines", label: "Tracers", default: false, desc: "a line from your right hand to every other player" },
    { type: "bool", needs: "espLines", key: "espNearest", label: "Tracers: Nearest Only", default: false },
    { type: "select", needs: "espLines", key: "espLineFrom", label: "Tracers From", options: ["Right Hand", "Left Hand", "Body"], default: "Right Hand" },
    { type: "bool", key: "espArrows", label: "Offscreen Arrows", default: false, desc: "an arrow in front of your eyes for every player you can't see right now, pointing where they are. closer players get a bigger one. uses your ESP colours and ESP Who" },
    { type: "bool", key: "nameTags", label: "Name Tags", default: false, desc: "a name label above every other player" },
    { type: "select", needs: "nameTags", key: "tagLook", label: "Tag Style", options: ["Plate", "Plate + Bar", "Glass", "Outline", "Text Only"], default: "Plate + Bar", desc: "what's behind the text" },
    { type: "select", needs: "nameTags", key: "tagNameCol", label: "Name Colour", options: TAG_COLS, default: "Status", desc: "status = white, red when tagged, the game mode's colour (needs Mode Colours). their colour = the gorilla's own, brightened so you can read it" },
    { type: "color", needs: "tagNameCol=Custom", key: "tagNameCustom", label: "Custom Name Colour", default: [1, 0.6, 0.85, 1], alpha: false },
    { type: "select", needs: "nameTags", key: "tagBarCol", label: "Bar / Outline Colour", options: TAG_COLS, default: "Their Colour" },
    { type: "color", needs: "tagBarCol=Custom", key: "tagBarCustom", label: "Custom Bar Colour", default: [0.6, 0.5, 1, 1], alpha: false },
    { type: "color", needs: "nameTags", key: "tagPlateCol", label: "Plate Colour", default: [0.05, 0.05, 0.08, 1], alpha: false },
    { type: "float", needs: "nameTags", key: "tagPlateA", label: "Plate Opacity", min: 0.05, max: 1, default: 0.65, decimals: 2 },
    { type: "float", needs: "nameTags", key: "tagRound", label: "Plate Corners", min: 0, max: 1, default: 0.6, decimals: 2, desc: "0 = square, 1 = a pill" },
    { type: "select", needs: "nameTags", key: "tagLayout", label: "Info Goes", options: ["Under The Name", "Above The Name", "Next To It"], default: "Under The Name" },
    { type: "bool", needs: "nameTags", key: "tagStatus", label: "Show: Status", default: true, desc: "tagged, frozen, guardian, target, lives..." },
    { type: "bool", needs: "nameTags", key: "tagDist", label: "Show: Distance", default: true },
    { type: "bool", needs: "nameTags", key: "tagFps", label: "Show: FPS", default: false },
    { type: "bool", needs: "nameTags", key: "tagPlat", label: "Show: Platform", default: false },
    { type: "bool", needs: "nameTags", key: "tagSpeed", label: "Show: Speed", default: false },
    { type: "bool", needs: "nameTags", key: "tagCode", label: "Show: Colour Code", default: false },
    { type: "bool", needs: "nameTags", key: "tagHost", label: "Show: Host", default: false },
    { type: "float", needs: "nameTags", key: "nameSize", label: "Name Tag Size", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "float", needs: "nameTags", key: "tagInfoSize", label: "Info Text Size (%)", min: 40, max: 100, default: 70, decimals: 0 },
    { type: "bool", needs: "nameTags", key: "tagBold", label: "Bold Names", default: true },
    { type: "float", needs: "nameTags", key: "tagHeight", label: "Tag Height", min: 0.2, max: 2, default: 0.65, decimals: 2, desc: "metres above their body" },
    { type: "float", needs: "nameTags", key: "tagGrow", label: "Grow With Distance", min: 0, max: 1, default: 0.3, decimals: 2, desc: "0 = real size, 1 = looks the same size however far away they are" },
    { type: "int", needs: "nameTags", key: "tagMax", label: "Show Within (m)", min: 5, max: 200, default: 200 },
    { type: "bool", needs: "nameTags", key: "tagWalls", label: "Tags Through Walls", default: true },
    { type: "bool", needs: "nameTags", key: "tagWho", label: "Only ESP Who", default: false, desc: "only the players picked in ESP Who get a tag" },
    { type: "bool", key: "radar", label: "Hand Radar", default: false, desc: "a little 3D radar floating over your left hand. dots are in their real direction and height, in your ESP colours. anyone out of range sits on the edge" },
    { type: "float", needs: "radar", key: "radarRange", label: "Radar Range", min: 10, max: 150, default: 40, decimals: 0 },
    { type: "bool", key: "espBeacons", label: "Beacons", default: false, desc: "a tall vertical line through every player" },
    { type: "bool", key: "espTrails", label: "Breadcrumbs", default: false, desc: "a fading trail behind every player's head" },
    { type: "bool", key: "espJump", label: "Jump Predictions", default: false, desc: "draws the arc every moving player is about to fly along" },
    { type: "bool", key: "espHitbox", label: "Hitbox Predictions", default: false, desc: "a capsule where each moving player will be in half a second" },
    { type: "bool", key: "voiceEsp", label: "Voice ESP", default: false, desc: "a dot above anyone talking that grows with how loud they are" },
    { type: "label", label: "Look" },
    { type: "select", key: "espFilter", label: "ESP Who", options: ["Everyone", "Infected Only", "Not Infected Only", "Auto"], default: "Everyone", desc: "auto = the other team in infection modes, your target and whoever hunts you in hunt" },
    { type: "select", key: "espColor", label: "ESP Color", options: ESP_PAL_NAMES, default: "Cyan" },
    { type: "select", key: "espInfColor", label: "ESP Infected Color", options: ESP_PAL_NAMES, default: "Orange", desc: "softer than pure red on purpose, change it if you like" },
    { type: "float", key: "espAlpha", label: "ESP Opacity", min: 0.05, max: 0.8, default: 0.25, decimals: 2, desc: "lower is easier on the eyes" },
    { type: "bool", key: "espModes", label: "Mode Colours", default: true, desc: "ESP, chams and name tags show the game mode: frozen = blue, guardian = gold, prop = pink, hunt target = gold / hunter = red, paintbrawl team colour + lives. off = only infected or not" },
    { type: "select", key: "espRenderer", label: "ESP Renderer", options: ["Classic", "Text Shader"], default: "Classic", desc: "classic is the original look, text shader is the flat one" },
    { type: "int", key: "espEvery", label: "ESP: Read Players Every (frames)", min: 1, max: 8, default: 3, desc: "higher is faster. boxes, tracers, name tags, radar and arrows keep moving smoothly in between" },
    { type: "label", label: "Other" },
    { type: "bool", key: "xray", label: "X-Ray", default: false, desc: "hold the chosen button to hide the map. heavy: it touches every renderer in the scene, expect a hitch on press and release" },
    { type: "select", needs: "xray", key: "xrayBtn", label: "X-Ray Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "creatureEsp", label: "Creature ESP", default: false, desc: "dots on every bug, bat and firefly that is loaded" },
    { type: "bool", key: "lavaPing", label: "Tagger Ping", default: false, desc: "a notification when a tagger gets within the distance below (infection modes, while you are not tagged)" },
    { type: "float", needs: "lavaPing", key: "lavaDist", label: "Tagger Ping Distance", min: 3, max: 40, default: 12, decimals: 0 },

    { type: "label", label: "Players", section: true },
    { type: "select", key: "targetSel", label: "Target Player", options: ["Nearest", "Nearest Tagger", "Nearest Runner", "Slot 1", "Slot 2", "Slot 3", "Slot 4", "Slot 5", "Slot 6", "Slot 7", "Slot 8"], default: "Nearest", desc: "slots are players by join order. the chosen player's name shows in this label while follow or orbit is on" },
    { type: "bool", key: "follow", label: "Follow Target", default: false, desc: "flies you along behind the target at the distance below" },
    { type: "float", needs: "follow", key: "followDist", label: "Follow Distance", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "bool", key: "orbit", label: "Orbit Target", default: false, desc: "circles around the target. wins over follow" },
    { type: "float", needs: "orbit", key: "orbitRadius", label: "Orbit Radius", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "float", needs: "orbit", key: "orbitSpeed", label: "Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "select", needs: ["follow", "orbit"], key: "followBtn", label: "Follow / Orbit Button", options: ["Always", "Left Grip", "Right Grip", "Left Trigger", "Right Trigger", "A", "B", "X", "Y"], default: "Always" },
    { type: "float", needs: ["follow", "orbit"], key: "followMax", label: "Follow Max Speed", min: 5, max: 60, default: 25, decimals: 0 },
    { type: "select", key: "playerGun", label: "Player Gun [G + T]", options: ["Off", "Orbit", "Follow", "Piggyback", "Stare", "Copy", "Vomit"], default: "Off", desc: "hold right grip to aim at a player, right trigger locks on. orbit and follow move your rig around them, piggyback teleports you onto their head, stare turns your rig's head towards them, copy mirrors their rig, vomit stands your rig on them and sprays water from your head. keep the other guns off" },
    { type: "bool", key: "punch", label: "Punch Mod", default: false, desc: "other players can punch you across the map" },
    { type: "float", needs: "punch", key: "punchPower", label: "Punch Power", min: 2, max: 15, default: 5, decimals: 1 },
    { type: "bool", key: "voiceCtl", label: "Player Volumes", default: false, desc: "the sliders below get named after the players in the room, by join order. 1 = normal, 0 = mute, up to 3x" },
    { type: "float", needs: "voiceCtl", key: "voiceBoost", label: "Everyone Volume", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "bool", needs: "voiceCtl", key: "muteAll", label: "Mute Everyone", default: false },
    { type: "button", needs: "voiceCtl", label: "Reset Volumes", onClick: function () { run(resetVolumes); } },
    { type: "float", needs: "voiceCtl", key: "vol1", label: "Vol 1: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol2", label: "Vol 2: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol3", label: "Vol 3: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol4", label: "Vol 4: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol5", label: "Vol 5: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol6", label: "Vol 6: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol7", label: "Vol 7: (empty)", min: 0, max: 3, default: 1, decimals: 2 },
    { type: "float", needs: "voiceCtl", key: "vol8", label: "Vol 8: (empty)", min: 0, max: 3, default: 1, decimals: 2 },

    { type: "label", label: "My Gorilla", section: true },
    { type: "bool", key: "longArms", label: "Long Arms", default: false, desc: "scales the player. arm changes kick in when you close the menu" },
    { type: "select", key: "armStyle", label: "Arm Style", options: ["Normal", "Vertical", "Horizontal", "Velocity"], default: "Normal", desc: "other long arm flavours. vertical and horizontal use the Long Arm Size slider, velocity stretches your arms the faster you swing them" },
    { type: "float", needs: ["longArms", "armStyle"], key: "longArmSize", label: "Long Arm Size", min: 0.5, max: 20, default: 1.5, decimals: 1 },
    { type: "float", needs: "armStyle=Velocity", key: "velArmPow", label: "Velocity Arm Power", min: 0.02, max: 0.5, default: 0.15, decimals: 2 },
    { type: "bool", key: "sizeOn", label: "Size Changer", default: false, desc: "uses the game's own scale multiplier" },
    { type: "float", needs: "sizeOn", key: "size", label: "Size", min: 0.2, max: 3, default: 1, decimals: 2 },
    { type: "select", key: "head", label: "Head", options: ["Normal", "Spin X", "Spin Y", "Spin Z", "Upside Down", "Broken Neck", "Backwards", "Sideways", "Head Bang"], default: "Normal" },
    { type: "float", needs: "head=Head Bang", key: "bangBpm", label: "Head Bang BPM", min: 40, max: 240, default: 120, decimals: 0 },
    { type: "select", key: "rigMode", label: "Rig Mode", options: ["Normal", "Freeze", "Upside Down", "T-Pose", "Helicopter", "Beyblade", "Still Beyblade", "Fan", "Dance", "Griddy", "Chicken", "Paralyze", "Minecraft", "Ghost Animations", "Bees", "Lay Down", "Crawl", "Backwards", "Weeping Angel"], default: "Normal", desc: "the chosen button toggles the mode on and off. weeping angel needs no button: you freeze for everyone while somebody looks at you. minecraft: right trigger swings the arms, B points the right arm" },
    { type: "select", needs: "rigMode", key: "rigBtn", label: "Rig Mode Button", options: BTNS, default: "Y" },
    { type: "bool", key: "ghost", label: "Ghost [B]", default: false, desc: "B toggles your rig on/off for other players" },
    { type: "bool", key: "invisible", label: "Invisible [B]", default: false, desc: "B toggles, also parks your rig far away" },
    { type: "bool", key: "grabRig", label: "Grab Rig [G]", default: false, desc: "grip pulls your rig to that hand" },
    { type: "bool", key: "rigGun", label: "Rig Gun [G + T]", default: false, desc: "hold right grip to aim, hold right trigger to put your rig where the dot is" },
    { type: "bool", key: "spaz", label: "Spaz Rig", default: false },
    { type: "bool", key: "throwCtrl", label: "Throw Controllers [X / A]", default: false, desc: "X throws your left hand, A throws your right hand, let go to get it back" },
    { type: "bool", key: "flipHands", label: "Flip Hands", default: false, desc: "your left hand goes where your right one is and the other way round" },
    { type: "bool", key: "flipMe", label: "Whole Game Upside Down", default: false, desc: "you, your view and gravity all turn over, so you walk on ceilings" },
    { type: "bool", key: "noFingers", label: "No Finger Movement", default: false, desc: "zeroes your finger and button input" },
    { type: "bool", key: "smoothRig", label: "Smooth Rig", default: false, desc: "sends your rig position 3x as often (30/s), you look smoother to everyone else" },
    { type: "bool", key: "noRigLerp", label: "Disable Rig Smoothing", default: false, desc: "other players snap to their real position instead of gliding there" },
    { type: "label", label: "Flips" },
    { type: "select", style: "bind", key: "backflipBtn", label: "Backflip Button", options: BINDS, default: "Off", desc: "your body does a backflip, everyone sees it. your own view stays level" },
    { type: "select", style: "bind", key: "frontflipBtn", label: "Frontflip Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "cartLBtn", label: "Cartwheel Left Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "cartRBtn", label: "Cartwheel Right Button", options: BINDS, default: "Off" },
    { type: "select", style: "bind", key: "spinBtn", label: "360 Spin Button", options: BINDS, default: "Off" },

    { type: "label", label: "Looks & Sounds", section: true },
    { type: "select", key: "body", label: "Body", options: ["Default", "No Head", "Skeleton", "Invisible"], default: "Default" },
    { type: "bool", key: "matRandom", label: "Material Changer", default: false },
    { type: "bool", key: "rgbBody", label: "RGB Body", default: false, desc: "cycles your color, shown locally" },
    { type: "select", key: "colorFx", label: "Color Effect", options: ["Off", "Flash", "Strobe", "Rainbow", "Pulse", "Copy Nearest"], default: "Off", desc: "flash blinks black and white, strobe cycles random colors, rainbow fades through all of them, pulse breathes your own color, copy nearest wears the closest player's color. your real color comes back when you turn it off" },
    { type: "bool", needs: "colorFx", key: "colorNet", label: "Color Effect: Networked", default: true, desc: "everyone sees the color effect. the game only accepts color changes in the stump, so anywhere else your rig is parked there while the effect is on: you keep playing where you are, others see and hear you in the stump. off = only you see it" },
    { type: "float", needs: "colorNet", key: "colorNetRate", label: "Seconds Between Networked Colors", min: 0.2, max: 2, default: 0.3, decimals: 1 },
    { type: "bool", key: "splash", label: "Water Splash Hands [G]", default: false, desc: "networked splash effect at the hand whose grip you hold" },
    { type: "select", needs: "splash", key: "splashWhere", label: "Water Splash From", options: ["Hands", "Body", "Head (Vomit)", "Aura", "Ring", "Halo"], default: "Hands", desc: "where the splash above comes out of. aura sprays randomly around you, ring circles your body, halo circles over your head" },
    { type: "bool", key: "splashWalk", label: "Water Splash Walk", default: false, desc: "a splash every time a hand touches the ground" },
    { type: "bool", key: "impactHands", label: "Impact Effect Hands [G]", default: false, desc: "the snowball-hit impact effect at the hand whose grip you hold, in your color" },
    { type: "label", label: "Sounds" },
    { type: "select", key: "tapVol", label: "Hand Tap Volume", options: ["Normal", "Loud", "Silent"], default: "Normal" },
    { type: "bool", key: "spamTaps", label: "Spam Hand Taps", default: false, desc: "removes the hand tap cooldown" },
    { type: "select", key: "hitSound", label: "Hit Sound [G]", options: ["Off", "Hand Tap", "Pop", "Eat", "Duck", "Crystal", "JMAN Okay", "JMAN AHH", "Random"], default: "Off", desc: "plays a hand tap sound while you hold right grip" },
    { type: "bool", needs: "hitSound", key: "hitNet", label: "Hit Sound: Networked", default: false, desc: "send it over the network so other players hear it too (slower rate so it doesn't trip the rpc limiter)" },
    { type: "float", needs: "hitSound", key: "hitVol", label: "Hit Sound Volume", min: 0.05, max: 1, default: 0.5, decimals: 2 },

    { type: "label", label: "Throw & Shoot", section: true },
    { type: "label", label: "Projectiles (only you, and other players running this plugin, see them)" },
    { type: "select", key: "projType", label: "Projectile", options: ["Off"].concat(Object.keys(PROJ)), default: "Off", desc: "fires from your right hand with the button below" },
    { type: "select", needs: "projType", style: "bind", key: "projBtn", label: "Launch Button", options: BINDS, default: "Right Grip", desc: "with anything but right grip here, right grip holds the projectile in your hand until you launch it" },
    { type: "float", needs: "projType", key: "projSpeed", label: "Launch Speed", min: 5, max: 60, default: 15.3, decimals: 1 },
    { type: "float", needs: "projType", key: "projRate", label: "Seconds Between Shots", min: 0.05, max: 1, default: 0.15, decimals: 2 },
    { type: "bool", key: "projSync", label: "Share Projectiles With Mod Users", default: true, desc: "sends your shots to players who also run this plugin and shows theirs to you. players without it still see nothing" },
    { type: "label", label: "Throwables (networked, everyone sees them)" },
    { type: "select", key: "throwType", label: "Throwable", options: ["Off"].concat(THROW.map(function (t) { return t.l; })).concat(["Random"]), default: "Off", desc: "hold the chosen button to throw where your right hand points, same direction as the projectiles. it loads the item by itself the first time, that can take a few seconds" },
    { type: "select", needs: "throwType", key: "throwLook", label: "Look", options: ["Random"], default: "Random", desc: "for items with more than one model. the list fills in once the item you picked has loaded" },
    { type: "select", needs: "throwType", key: "throwColMode", label: "Throwable Colour", options: ["Normal", "Custom", "Rainbow"], default: "Normal", desc: "everyone sees it. works on items the game can colour, like water balloons. big snowballs can't be coloured, the game doesn't send a colour for them" },
    { type: "color", needs: "throwColMode=Custom", key: "throwCol", label: "Custom Throwable Colour", default: [1, 0.4, 0.8, 1], alpha: false },
    { type: "int", needs: "throwType", key: "throwSize", label: "Big Item Size", min: 1, max: 6, default: 1, desc: "for Big Snowball, Mashed Potato and Stuffing. everyone sees it" },
    { type: "select", needs: "throwType", style: "bind", key: "throwBtn", label: "Throw Button", options: BINDS, default: "Right Trigger", desc: "with anything but right grip here, right grip holds the item in your hand until you throw it" },
    { type: "float", needs: "throwType", key: "throwDist", label: "Throw Spawn Distance", min: 0.1, max: 1.5, default: 0.5, decimals: 2, desc: "how far in front of your hand the item starts" },
    { type: "float", needs: "throwType", key: "throwSpeed", label: "Throw Speed", min: 5, max: 40, default: 20, decimals: 1 },
    { type: "float", needs: "throwType", key: "throwRate", label: "Seconds Between Throws", min: 0.2, max: 2, default: 0.3, decimals: 2 },
    { type: "bool", needs: "throwType", key: "throwHide", label: "Hide Item In Hand (for you)", default: true, desc: "you do not see the item in your own hand while you throw. holding it with grip still shows it. other players still do: their game needs it there to know what you threw" },
    { type: "select", needs: "throwType", key: "throwPattern", label: "Throw Pattern", options: ["Off", "Spiral", "Ring", "Fan", "Around Me"], default: "Off", desc: "keep holding the throw button and the throws draw the shape one by one. spiral and ring go around your aim, fan sweeps side to side, around me goes in a full circle. everyone sees it" },
    { type: "int", needs: "throwPattern", key: "throwCount", label: "Pattern: Throws Per Turn", min: 3, max: 24, default: 8 },
    { type: "float", needs: "throwPattern", key: "throwSpread", label: "Pattern: Spread (deg)", min: 5, max: 80, default: 25, decimals: 0 },
    { type: "button", label: "Preload Throwables", onClick: function () { run(preloadThrowables); } },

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
    { type: "label", label: "Shirts (GorillaShirts, the PC mod)" },
    { type: "bool", key: "shOn", label: "Shirts", default: true, desc: "pick yours under Shirts at the bottom of this page. shirts that cover different body parts can be worn together. each one is downloaded the first time someone wears it" },
    { type: "bool", needs: "shOn", key: "shCustom", label: "Custom Shirt Color", default: false, desc: "off = shirts that can change color use your gorilla's color" },
    { type: "color", needs: "shCustom", key: "shCol", label: "Shirt Color", default: [1, 0.35, 0.8, 1], alpha: false },
    { type: "bool", needs: "shOn", key: "shOthers", label: "See Other Players' Shirts", default: true, desc: "from players on PC with GorillaShirts, and players who run this plugin" },
    { type: "bool", needs: "shOn", key: "shShare", label: "Show Mine To Them", default: true },
    { type: "text", needs: "shOn=never", key: "shWorn", label: "Worn shirts", default: "" },   // only here to be saved
    { type: "text", needs: "shOn=never", key: "shSlots", label: "Saved shirt outfits", default: "" },
    { type: "label", label: "Holdables (HoldablePad, the PC mod)" },
    { type: "bool", key: "hpOn", label: "Holdables", default: true, desc: "pick something for each hand under Holdables at the bottom of this page. guns shoot with that hand's trigger, only for looks" },
    { type: "bool", needs: "hpOn", key: "hpOthers", label: "See Other Players' Holdables", default: true, desc: "from players on PC with HoldablePad, and players who run this plugin" },
    { type: "bool", needs: "hpOn", key: "hpShare", label: "Show My Holdables", default: true, desc: "to those players" },
    { type: "text", needs: "hpOn=never", key: "hpL", label: "Holdable, left hand", default: "" },   // only here to be saved
    { type: "text", needs: "hpOn=never", key: "hpR", label: "Holdable, right hand", default: "" },
    { type: "label", label: "Shop" },
    { type: "button", label: "Buy All Free Items", desc: "buys every cosmetic the shop lists at 0 shiny rocks that you don't own yet", onClick: function () { run(buyAllFree); } },
    { type: "button", label: "Unlimited Shiny Rocks (display)", desc: "only changes the number on the boards, nothing is really added", onClick: function () { run(unlimitedRocks); } },

    { type: "label", label: "World", section: true },
    { type: "select", key: "timeOfDay", label: "Time Of Day", options: ["Game", "Morning", "Day", "Evening", "Night"], default: "Game" },
    { type: "button", label: "Cycle Time of Day", onClick: function () { run(cycleTime); } },
    { type: "bool", key: "fullbright", label: "Fullbright", default: false, desc: "turns off the dynamic lighting in maps that use it" },
    { type: "bool", key: "rain", label: "Always Rain", default: false },
    { type: "bool", key: "noRain", label: "No Rain", default: false, desc: "wins over Always Rain" },
    { type: "bool", key: "noFog", label: "No Fog", default: false },
    { type: "bool", key: "noWind", label: "Disable Wind [Forest]", default: false },
    { type: "select", key: "water", label: "Beach Water", options: ["Normal", "Walk On Water", "No Water"], default: "Normal" },
    { type: "button", label: "Mega Diving Board [Beach]", onClick: function () { run(megaBoard); } },
    { type: "bool", key: "nearClip", label: "Near Clip", default: false, desc: "face cosmetics stop blocking your view" },
    { type: "select", key: "fpsCap", label: "FPS Cap", options: ["Game", "72", "90", "120", "Unlocked"], default: "Game", desc: "sets the target frame rate. the headset may still clamp it to the display rate" },
    { type: "label", label: "Mess With The Map (everyone sees it)" },
    { type: "bool", key: "doorSpam", label: "Door Spam [City]", default: false, desc: "the basement door keeps opening and closing" },
    { type: "bool", key: "liftSpam", label: "Elevator Door Spam", default: false, desc: "only presses open and close, never sends anyone anywhere" },
    { type: "bool", key: "ropeSpaz", label: "Spaz Ropes", default: false, desc: "ropes within 4.5 m of you whip around. skips ropes other players are on" },
    { type: "bool", key: "gliderSpaz", label: "Spaz Gliders [Clouds]", default: false, desc: "every glider nobody is flying" },
    { type: "bool", key: "bugSpaz", label: "Spaz Bugs & Bat", default: false, desc: "stand near them, the game only hands them over up close" },
    { type: "label", label: "Hoverboard" },
    { type: "button", label: "Spawn Hoverboard", onClick: function () { run(spawnHoverboard); } },
    { type: "select", key: "boardColor", label: "Hoverboard Color", options: ["Normal", "RGB", "Strobe"], default: "Normal" },
    { type: "select", key: "boardSpeed", label: "Hoverboard Speed", options: ["Normal", "Fast", "Slow"], default: "Normal" },

    { type: "label", label: "Rooms & Computer", section: true },
    { type: "text", key: "roomCode", label: "Room Code", default: "" },
    { type: "button", label: "Join Room Code", desc: "joins the private room typed above", onClick: function () { run(joinRoomCode); } },
    { type: "button", label: "Join Random Room", onClick: function () { run(function () { photonNet().method("JoinRandomRoom", 0).invoke(); }); } },
    { type: "button", label: "Rejoin Last Room", onClick: function () { run(rejoinLast); } },
    { type: "button", label: "Disconnect", onClick: function () { run(function () { photonNet().method("Disconnect", 0).invoke(); }); } },
    { type: "button", label: "Connect: US", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("us")); }); } },
    { type: "button", label: "Connect: US West", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("usw")); }); } },
    { type: "button", label: "Connect: EU", onClick: function () { run(function () { photonNet().method("ConnectToRegion").invoke(Il2Cpp.string("eu")); }); } },
    { type: "button", label: "Unlock Competitive Queue", onClick: function () { run(unlockComp); } },
    { type: "label", label: "Modded Lobbies" },
    { type: "bool", key: "modded", label: "Modded Lobbies", default: false, desc: "like Utilla on PC: the lobbies you join and the rooms you make are modded ones, only with people who have this too" },
    { type: "select", needs: "modded", key: "modMode", label: "Modded Game Mode", options: Object.keys(MOD_MODES), default: "Same As Game", desc: "for the next lobby you join or make" },
    { type: "button", label: "Join Modded Lobby", desc: "finds a modded lobby for the map you're in, or makes one", onClick: function () { run(joinModded); } },
    { type: "bool", key: "antiAfk", label: "Anti AFK Kick", default: false },
    { type: "bool", key: "autoClick", label: "Auto Clicker [T]", default: false, desc: "hold a trigger to spam that trigger" },
    { type: "label", label: "Computer" },
    { type: "bool", key: "compOn", label: "Computer Mods", default: false, desc: "a better computer like the PCVR mod GorillaComputer: up / down switches pages, plus pages for friends, mods and games" },
    { type: "select", needs: "compOn", key: "compWall", label: "Wallpaper", options: COMP_WALL_NAMES, default: "Night" },
    { type: "select", needs: "compOn", key: "compColor", label: "Screen Color", options: COMP_COLOR_NAMES, default: "Purple", desc: "for the values and the bar behind the open page" },
    { type: "select", needs: "compOn", key: "compCase", label: "Case Color", options: ["Original", "Match Text", "Custom", "Black"].concat(ESP_PAL_NAMES), default: "Match Text", desc: "the computer's box and keyboard, only you see it" },
    { type: "color", needs: "compCase=Custom", key: "compCaseCol", label: "Custom Case Color", default: [1, 0.35, 0.7, 1], alpha: false },
    { type: "text", needs: "compOn", key: "compTitle", label: "Start Screen Title", default: "GORILLA TAG // MODDED" },
    { type: "text", needs: "compOn", key: "compMsg", label: "Start Screen Message", default: "have fun out there" },
    { type: "label", label: "Leaderboards" },
    { type: "bool", key: "lbOn", label: "Custom Leaderboards", default: false, desc: "your own look for the player list boards. only you see it, the buttons keep working" },
    { type: "select", needs: "lbOn", key: "lbWall", label: "Board Background", options: ["Original", "Custom"].concat(COMP_WALL_NAMES), default: "Night" },
    { type: "color", needs: "lbWall=Custom", key: "lbWallCol", label: "Custom Background", default: [0.16, 0.08, 0.24, 1], alpha: false },
    { type: "color", needs: "lbOn", key: "lbAccent", label: "Accent Color", default: [0.72, 0.5, 1, 1], alpha: false, desc: "the titles and the border" },
    { type: "bool", needs: "lbOn", key: "lbEdge", label: "Border", default: true },
    { type: "select", needs: "lbOn", key: "lbFont", label: "Board Font", options: Object.keys(LB_FONTS), default: "Game", desc: "Game is the pixel one, the others come from the headset" },
    { type: "int", needs: "lbOn", key: "lbSize", label: "Board Text Size (%)", min: 60, max: 130, default: 100 },
    { type: "select", needs: "lbOn", key: "lbNameCol", label: "Board Names", options: TAG_COLS, default: "Their Colour", desc: "the names get the colour, so there's no colour square anymore and its place shows the info below" },
    { type: "color", needs: "lbNameCol=Custom", key: "lbNameCustom", label: "Custom Board Names", default: [1, 0.6, 0.85, 1], alpha: false },
    { type: "select", needs: "lbOn", key: "lbRows", label: "Player Rows", options: ["Cards + Bars", "Cards", "Bars", "Stripes", "None"], default: "Cards + Bars", desc: "what's behind every player, in their colour" },
    { type: "select", needs: "lbOn", key: "lbBtn", label: "Button Shape", options: ["Original"].concat(Object.keys(LB_SHAPES)), default: "Rounded", desc: "the mute and report buttons" },
    { type: "color", needs: "lbOn", key: "lbBtnOff", label: "Button Color", default: [0.93, 0.9, 1, 1], alpha: false },
    { type: "color", needs: "lbOn", key: "lbBtnOn", label: "Pressed Button Color", default: [1, 0.33, 0.4, 1], alpha: false },
    { type: "select", needs: "lbOn", key: "lbBtnText", label: "Button Text", options: ["Words", "Letters", "None"], default: "Words" },
    { type: "bool", needs: "lbOn", key: "lbStatus", label: "Board: Status", default: true, desc: "tagged, frozen, guardian, target..." },
    { type: "bool", needs: "lbOn", key: "lbPlat", label: "Board: Platform", default: true },
    { type: "bool", needs: "lbOn", key: "lbFps", label: "Board: FPS", default: true },
    { type: "bool", needs: "lbOn", key: "lbDist", label: "Board: Distance", default: false },
    { type: "bool", needs: "lbOn", key: "lbCode", label: "Board: Colour Code", default: false },
    { type: "bool", needs: "lbOn", key: "lbHost", label: "Board: Host", default: false },

    { type: "label", label: "Game Modes & Party", section: true },
    { type: "label", label: "Party" },
    { type: "bool", key: "braceletBoth", label: "Bracelet: Both Hands", default: false },
    { type: "button", label: "Bracelet On", onClick: function () { run(function () { bracelet(true); }); } },
    { type: "button", label: "Bracelet Off", onClick: function () { run(function () { bracelet(false); }); } },
    { type: "button", label: "Leave Party", onClick: function () { run(leaveParty); } },
    { type: "label", label: "Paintbrawl" },
    { type: "bool", key: "pbAimbot", label: "Paintbrawl Aimbot [G]", default: false, desc: "while you hold grip, your own paintballs get moved onto a random other player" },
    { type: "bool", key: "pbAutoFire", label: "Paintbrawl Auto Fire [G]", default: false, desc: "hold grip and the slingshot fires itself" },
    { type: "button", label: "Revive All [master]", onClick: function () { run(reviveAll); } },
    { type: "bool", key: "reviveGun", label: "Revive Gun [G + T] [master]", default: false, desc: "aim at a player and pull the trigger to give them their 3 lives back" },
    { type: "label", label: "Prop Hunt" },
    { type: "bool", key: "noBlindfold", label: "Remove Blindfold [Prop Hunt]", default: false },
    { type: "label", label: "Critters & Beach" },
    { type: "bool", key: "rideBug", label: "Ride Bug [G]", default: false, desc: "hold right grip to sit on the floating bug (map colliders off while riding)" },
    { type: "bool", key: "rideBat", label: "Ride Bat [G]", default: false, desc: "same for the cave bat" },
    { type: "select", key: "bugSpeed", label: "Bug & Bat Speed", options: ["Game", "Normal", "Fast"], default: "Game" },
    { type: "select", key: "critterGun", label: "Critter Gun [G + T]", options: ["Off", "Bugs", "Bat", "Beach Ball"], default: "Off", desc: "aim and pull the trigger to move that thing to the dot" },
    { type: "bool", key: "grabBall", label: "Grab Beach Ball [G]", default: false, desc: "hold right grip and the beach ball sits in your hand" },
    { type: "label", label: "Ghost Reactor (master only, in the reactor)" },
    { type: "select", key: "grSpawn", label: "GR Spawn At Hand [G]", options: ["Off"].concat(Object.keys(GR_ITEMS)), default: "Off", desc: "hold right grip to drop the item out of your right hand, 4 a second" },
    { type: "select", key: "grGun", label: "GR Gun [G + T]", options: ["Off", "Items", "Monsters", "Door", "Kiosks"], default: "Off", desc: "aim, pull the trigger, a random one from that list appears at the dot" },
    { type: "label", label: "Super Infection" },
    { type: "bool", key: "siInf", label: "Infinite Gadgets", default: false, desc: "the jets, tentacles, platforms, air juke, air grab, zipline and yo-yo you hold never run out or cool down" },
    { type: "label", label: "Super Infection (master only)" },
    { type: "select", key: "siSpawn", label: "SI Gadget At Hand [G]", options: ["Off"].concat(Object.keys(SI_ITEMS)), default: "Off", desc: "hold right grip to drop the gadget out of your right hand" },
    { type: "label", label: "Guardian (master only)" },
    { type: "button", label: "Become Guardian", onClick: function () { run(function () { setGuardian(false); }); } },
    { type: "button", label: "Random Guardian", onClick: function () { run(function () { setGuardian(true); }); } },

    { type: "label", label: "Menu Users & Mod Checker", section: true },
    { type: "bool", key: "menuSee", label: "Menu Users In My Lobby", default: true, desc: "finds the other people in your lobby who have the menu and said yes to being shown. Status at the bottom of this page says if it works. asks the menu's own server every two minutes with scrambled ids, nothing of it goes through the game" },
    { type: "bool", needs: "menuSee", key: "menuHere", label: "Show Me To Menu Users", default: false, desc: "off = you still see them, they don't see you. only people with the menu ever can" },
    { type: "bool", needs: "menuSee=never", key: "menuAsked", label: "Asked", default: false },
    { type: "bool", needs: "menuSee", key: "menuPop", label: "Menu Users: Popup", default: true, desc: "a notification with a sound, once per player" },
    { type: "bool", needs: "menuSee", key: "menuTag", label: "Menu Users: V Logo", default: true, desc: "the vrfrida logo next to their name tag, or above their head with Name Tags off" },
    { type: "bool", key: "modCheck", label: "Mod Checker", default: false, desc: "looks for signs of mods on everyone in your lobby: properties mods leave on a player, network events the game doesn't have, cosmetics they wear but don't own, movement, size, fps. only reads, nobody can tell. the full list is under Mod Checker at the bottom of this page" },
    { type: "bool", needs: "modCheck", key: "mcPop", label: "Mod Checker: Popup", default: true, desc: "a notification when something new is found on somebody" },
    { type: "bool", needs: "modCheck", key: "mcLogo", label: "Mod Checker: Logos", default: true, desc: "the logo of their mod menu or mod checker next to their name tag, or above their head with Name Tags off" },
    { type: "bool", needs: "modCheck", key: "mcTag", label: "Mod Checker: On Name Tags", default: true, desc: "red = mod menu, yellow = other mods, orange = maybe (needs Name Tags on)" },
    { type: "bool", needs: "modCheck", key: "mcSpeed", label: "Mod Checker: Movement", default: true, desc: "speed, flying, teleporting and long arms. only hints: slides, gliders, boards, wind and lag can look the same" },
    { type: "float", needs: "mcSpeed", key: "mcSpeedMax", label: "Too Fast Above (m/s)", min: 7, max: 25, default: 11, decimals: 1, desc: "sideways speed only, falling doesn't count. running and jumping is capped at 6.5, 8.5 while tagged" },
    { type: "label", label: "Alerts & Safety", section: true },
    { type: "bool", key: "joinNotes", label: "Join Notifications", default: true, desc: "a normal notification with the name, platform and master status when someone joins" },
    { type: "bool", key: "leaveNotes", label: "Leave Notifications", default: true },
    { type: "bool", key: "rareAlert", label: "Rare Cosmetic Alert", default: false, desc: "tells you when someone in the room owns a finger painter, illustrator, creator, GT winner or gold lemming item" },
    { type: "bool", needs: ["joinNotes", "leaveNotes"], key: "joinIds", label: "Show User IDs", default: false, desc: "adds the start of their user id to the join notification" },
    { type: "bool", key: "tagFeed", label: "Tag Feed", default: true, desc: "a notification for every tag: who tagged who, and how far away they were when they got you" },
    { type: "bool", needs: "tagFeed", key: "tagFeedMe", label: "Tag Feed: Only Mine", default: false, desc: "only tags you gave or got" },
    { type: "bool", needs: "tagFeed", key: "tagFeedBuzz", label: "Tag Feed: Buzz When Tagged", default: true },
    { type: "bool", key: "roomInfo", label: "Room Info On Wrist", default: false, desc: "room code, region, player count, game mode, host, ping and fps above your left hand (stacks above Hand Labels)" },
    { type: "bool", key: "handLabels", label: "Hand Labels", default: false, desc: "text on your left hand: your speed and the distance to the nearest player on the other team" },
    { type: "bool", key: "ambushReveal", label: "Ambush Reveal", default: false, desc: "shows the hidden taggers in Ambush mode by turning their rig back on with the normal tagger material" },
    { type: "bool", key: "reportAlert", label: "Report Board Alert", default: true, desc: "tells you when another player's hand is on the report button next to your name on a scoreboard. only a notification, it does not stop anything" },
    { type: "float", needs: "reportAlert", key: "reportRange", label: "Report Alert Hand Range", min: 0.15, max: 1, default: 0.5, decimals: 2 },
    { type: "bool", key: "acFlags", label: "Anticheat Flags", default: true, desc: "a notification every time your game's anticheat flags someone, you included, and what for. flags raised by other people's games go straight to the server, so those can't be shown" },
    { type: "label", label: "Safety" },
    { type: "bool", key: "guard", label: "Crash & Lag Guard", default: true, desc: "checks every event before the game sees it and throws away the ones built to crash, freeze, deafen or lag you. also covers voice chat. never touches rig movement or Photon's own room events" },
    { type: "bool", key: "antiKick", label: "Kick Guard", default: true, desc: "ignores the group, elevator and shuttle joins that kick mods use to pull you out of a room. you won't follow your group through those either, parties still work" },
    { type: "bool", key: "antiFling", label: "Fling Guard", default: true, desc: "nobody can launch, throw, grab or knock you around. turns No Knockback on too, so knockback from normal gameplay is gone as well" },
    { type: "bool", key: "rpcLimit", label: "RPC Rate Limiter", default: true, desc: "drops a player's events once they send more than the limit in one second. a shield against lag and crash mods aimed at you. never touches rig movement or Photon's own room events" },
    { type: "int", needs: "rpcLimit", key: "rpcMax", label: "Max Events Per Second Per Player", min: 20, max: 400, default: 120 },
    { type: "bool", key: "crashWatch", label: "Freeze Watchdog", default: true, desc: "when the game freezes for over 1.5s, tells you who sent the last events right before it (also in the log)" },
    { type: "bool", key: "antiTp", label: "Anti Teleport (snap back)", default: false, desc: "undoes a jump bigger than physics could do in one frame. ignores your own teleports for 1.5s and room joins for 8s. turn off if Rewind fights it" },
    { type: "float", needs: "antiTp", key: "antiTpDist", label: "Anti Teleport Distance", min: 5, max: 60, default: 15, decimals: 0 },
    { type: "bool", key: "noKnock", label: "No Knockback", default: false, desc: "snowballs, explosions and knockback triggers can't push you" },
    { type: "bool", key: "noGrabMe", label: "Can't Be Grabbed", default: false, desc: "nobody can hold your hand and drag you along. you can't grab others either while this is on" },
    { type: "bool", key: "noGroupPull", label: "No Group Pull", default: false, desc: "ignores group, elevator and shuttle joins sent by other players, which can be used to pull you out of a room. you won't follow your group through those either. parties still work" },
    { type: "bool", key: "noJoinTrig", label: "No Network Triggers", default: false, desc: "walking between maps doesn't switch your room" },
    { type: "bool", key: "noQuitBox", label: "No Quit Box", default: false, desc: "falling out of the map doesn't close the game" },
    { type: "bool", key: "masterSpam", label: "Leave On Master Spam", default: false, desc: "disconnects you when the master client changes 5 times in 3 seconds" },
    { type: "bool", key: "tagLag", label: "Tag Lag Alert", default: false, desc: "tells you when the master client is lagging, so tags count late, and when it's over" },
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
var cost = { by: {}, frames: 0, from: 0 };
function safe(name, fn) {
    var t = Date.now();
    try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } }
    t = Date.now() - t; if (t) cost.by[name] = (cost.by[name] || 0) + t;
}
function undo(fn) { try { fn(); } catch (e) { log("cleanup: " + e); } }
function costText(n) { return Object.keys(cost.by).sort(function (a, b) { return cost.by[b] - cost.by[a]; }).slice(0, n).map(function (k) { return k + " " + (cost.by[k] / Math.max(1, cost.frames)).toFixed(2); }).join(", "); }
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
var clipped = false, prevClipTrig = false;
var speedOn = false, velOn = false, lastSize = 1, tapsOn = false, walkPos = null, walkNormal = null, frames = 0;
var PCOLORS = { Black: [0, 0, 0, 1], White: [1, 1, 1, 1], Red: [1, 0, 0, 1], Green: [0, 1, 0, 1], Blue: [0, 0, 1, 1], Yellow: [1, 1, 0, 1], Magenta: [1, 0, 1, 1] };

// a hand sized slab with an edge in another color, so it shows up against anything. made once per hand, then hidden and shown
var plats = {};
function mkPlat(solid) {
    var o = mkEspObj(null, 3, solid), edge = mkEspObj(null);
    edge.t.method("SetParent", 2).invoke(o.t, false);
    edge.t.method("set_localScale").invoke([0.9, 1.07, 1.05]);
    o.t.method("set_localScale").invoke([0.025, 0.3, 0.4]);
    o.edge = edge.go; o.on = true;
    return o;
}
function platPut(o, at, q, color) {
    o.t.method("set_position").invoke(at);
    o.t.method("set_rotation").invoke(q);
    paint(o.go, PCOLORS[color]); paint(o.edge, color === "Black" ? PCOLORS.White : PCOLORS.Black);
    setActive(o, true);
}
function platHide(o) { if (o && o.on && alive(o.go)) setActive(o, false); }
// on the palm side and turned like the hand when you grip, then it stays there so you can stand on it
function holdPlat(hand, held) {
    var o = plats[hand], left = hand === "L";
    if (!held) { if (o && o.held) { o.held = false; platHide(o); platSend(hand, null); } return; }
    if (o && o.held) return;
    if (!o || !alive(o.go)) o = plats[hand] = mkPlat(true);
    var t = tr(handState(left).field("handFollower").value);
    platPut(o, add3(X(t.method("get_position").invoke()), mul3(rightOf(t), left ? 0.05 : -0.05)), t.method("get_rotation").invoke(), PCOLORS.hasOwnProperty(p.platColor) ? p.platColor : "Black");
    o.held = true;
    platSend(hand, o.t);
}
function platsClear() { ["L", "R"].forEach(function (h) { holdPlat(h, false); if (plats[h] && alive(plats[h].go)) destroyNow(plats[h].go); }); plats = {}; }
// ---- networked platforms: other copies of this plugin draw yours, and you see theirs ----
var PLAT_EV = 170, pn = { sent: {}, q: {}, shown: {}, at: 0 };
function platSend(hand, t) {   // t = null: it's gone
    if (t ? !p.platNet : !pn.sent[hand]) return;
    safe("platform send", function () {
        var r = function (v) { return Math.round(v * 1000) / 1000; }, msg = "gtl1|" + hand;
        if (t) {
            var q = t.method("get_rotation").invoke();
            msg += "|" + X(t.method("get_position").invoke()).map(r).join(",") + "|" + X(q).concat(q.handle.add(12).readFloat()).map(r).join(",") + "|" + p.platColor;
        }
        pn.sent[hand] = modRaise(PLAT_EV, msg, true) && !!t;
    });
}
// runs inside the OnEvent hook: only parse + remember the newest state of that hand
function platRecv(ev, sender) {
    if (!p.platSee) return;
    var t = evText(ev), m = t && t.length < 200 ? t.split("|") : [], e = { at: null };
    if (m[0] !== "gtl1" || (m[1] !== "L" && m[1] !== "R")) return;
    if (m.length > 2) {
        if (m.length !== 5 || !PCOLORS.hasOwnProperty(m[4])) return;
        e = { at: m[2].split(",").map(Number), q: m[3].split(",").map(Number), color: m[4] };
        if (e.at.length !== 3 || e.q.length !== 4 || !e.at.concat(e.q).every(isFinite) || len3(e.at) > 1e5) return;
        if (Math.abs(e.q.reduce(function (n, v) { return n + v * v; }, 0) - 1) > 0.05) return;   // not a rotation
    }
    pn.q[sender + m[1]] = e;
}
function platShow(k, e) {
    var o = pn.shown[k];
    if (!e.at) { platHide(o); return; }
    if (!o || !alive(o.go)) o = pn.shown[k] = mkPlat(false);   // reused from then on, so spamming platforms makes no garbage
    platPut(o, e.at, e.q, e.color);
}
function platGone(k) { var o = pn.shown[k]; delete pn.shown[k]; if (alive(o.go)) destroyNow(o.go); }
function platNetClear() { pn.q = {}; Object.keys(pn.shown).forEach(platGone); }
function platNetStep(now) {
    if (!p.platSee) { platNetClear(); return; }
    Object.keys(pn.q).forEach(function (k) { var e = pn.q[k]; delete pn.q[k]; safe("platform recv", function () { platShow(k, e); }); });
    if (now - pn.at < 1000) return;
    pn.at = now;
    var shown = Object.keys(pn.shown);
    if (!shown.length) return;
    var here = otherRigs().map(function (r) { return actorOf(rigNet(r)); });
    shown.forEach(function (k) { if (here.indexOf(parseInt(k, 10)) < 0) platGone(k); });   // they left, or you did
}
function setColliders(on) {
    var arr = findObjs(physics().class("UnityEngine.MeshCollider"));
    if (!arr) return;
    for (var i = 0; i < arr.length; i++) arr.get(i).method("set_enabled").invoke(on);
}

var handClip = false;
// arm settings wait for the menu to close, so dragging the slider can't shove your hands into something
var arms = { on: false, style: "Normal", size: 1, now: 1 };
function menuUp() { return !!(globalThis.__imguiOpen && globalThis.__imguiOpen()); }
function armsStep(dt) {
    if (!menuUp()) { arms.on = p.longArms; arms.style = p.armStyle; arms.size = p.longArmSize; }
    var goal = arms.on ? arms.size : 1, left = goal - arms.now;
    if (left) armsTo(Math.abs(left) < 0.02 ? goal : arms.now + left * Math.min(1, dt * 8));   // eased: a jump in one frame launches you
    else if (goal !== 1) tr(G.player).method("set_localScale").invoke([goal, goal, goal]);
}
// keeps your head where it is: plain scaling starts at the playspace floor and puts you in the ground or a ceiling
function armsTo(s) {
    var head = getP(headT()), t = tr(G.player);
    t.method("set_localScale").invoke([s, s, s]);
    setP(t, add3(getP(t), sub3(head, getP(headT()))));
    arms.now = s;
}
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
    armsStep(dt);

    if (p.platforms) {
        var pt = p.platTrigger;
        holdPlat("L", pt ? input.trigger(0) > 0.6 : input.grip(0));
        holdPlat("R", pt ? input.trigger(1) > 0.6 : input.grip(1));
    } else { holdPlat("L", false); holdPlat("R", false); }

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
    var b = (p.ghost || p.invisible) && input.secondary(1);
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
    if (m === "Weeping Angel") { rigOff = watched(); G.localRig.method("set_enabled").invoke(!rigOff); return; }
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
// solid = a normal opaque object instead of one drawn over everything
function overlayMat(c, solid) {
    var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader");
    // Classic = the original look (Hidden/Internal-Colored). Text Shader = GUI/Text Shader, flatter but always see-through.
    var names = !solid && p.espRenderer === "Text Shader"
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
                var kv = solid ? [["_ZTest", 4], ["_ZWrite", 1], ["_Cull", 2], ["_SrcBlend", 1], ["_DstBlend", 0]]
                    : [["_ZTest", 8], ["_ZWrite", 0], ["_Cull", 0], ["_SrcBlend", 5], ["_DstBlend", 10]];
                for (var k = 0; k < kv.length; k++) { try { setMatInt(m, Mat, kv[k][0], kv[k][1]); } catch (e) {} }
            }
            m.method("set_color").invoke(c);
            try { m.method("set_renderQueue").invoke(solid ? 3000 : 4000); } catch (e) {}
            return m;
        } catch (e) {}
    }
    return null;
}
// a look nobody wears right now is garbage to the C# GC (the handle stops that) and to Unity's asset cleanup (32 = DontUnloadUnusedAsset)
function espKeepMat(m) { if (m) { keep(m); try { m.method("set_hideFlags").invoke(32); } catch (e) {} } return m; }
function espDropMats() { for (var k in espMats) { try { espMats[k].method("set_hideFlags").invoke(0); } catch (e) {} } }   // Unity frees them once nothing draws with them
var espMatKey = "", espMatAt = 0;
function palCol(name, a) { var c = name === "Rainbow" ? hsv(Date.now() / 4000 % 1) : ESP_PAL[name] || ESP_PAL.Cyan; return [c[0], c[1], c[2], a]; }
function espInit() {
    var key = p.espColor + "|" + p.espInfColor + "|" + p.espAlpha + "|" + p.espRenderer;
    var now = Date.now();
    if (espMats && key === espMatKey) { espRainbow(now); return; }
    if (espMats && now - espMatAt < 400) return;
    espMatAt = now; espMatKey = key;
    espDropMats();
    espMats = {
        boxNormal: espKeepMat(overlayMat(palCol(p.espColor, p.espAlpha))),
        boxInfected: espKeepMat(overlayMat(palCol(p.espInfColor, p.espAlpha))),
        lineNormal: espKeepMat(overlayMat(palCol(p.espColor, 0.85))),
        lineInfected: espKeepMat(overlayMat(palCol(p.espInfColor, 0.85))),
        softNormal: espKeepMat(overlayMat(palCol(p.espColor, 0.6))),
        softInfected: espKeepMat(overlayMat(palCol(p.espInfColor, 0.6))),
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
// the Quest build left out the shader Unity's plain shapes use, so a new cube is invisible until it gets one of these
var solidMats = {};
function paint(go, c) {
    safe("paint", function () {
        var k = c.join(), m = solidMats[k] || (solidMats[k] = espKeepMat(overlayMat(c, true)));
        if (!m) throw new Error("no usable shader");
        getComp(go, G.Renderer).method("set_sharedMaterial").invoke(m);
    });
}
function mkEspObj(mat, kind, solid) {
    var go = G.GameObject.method("CreatePrimitive").invoke(kind === undefined ? 3 : kind);
    try { if (!solid && G.Collider) { var col = getComp(go, G.Collider); if (col) G.UObject.method("Destroy", 1).invoke(col); } } catch (e) {}
    if (mat) { try { getComp(go, G.Renderer).method("set_sharedMaterial").invoke(mat); } catch (e) {} }
    return { go: go, mat: mat, t: keep(go) && keep(tr(go)) };
}
// tells the GC that JS still uses o. shortcut: never let go again, a few bytes per drawn object; free it if objects ever get made all the time
var keepFn = null, freeFn = null;
function keep(o) {
    try { gcHold(o); return o; } catch (e) { return null; }
}
// the same until gcFree(). not the bridge's own ref() / free(): they cut the handle to 32 bits, in this Unity it's a whole pointer and freeing half of one crashes
function gcHold(o) { keepFn = keepFn || new NativeFunction(Il2Cpp.exports.gcHandleNew, "pointer", ["pointer", "bool"]); return keepFn(o.handle, 0); }
function gcFree(h) { freeFn = freeFn || new NativeFunction(Il2Cpp.exports.gcHandleFree, "void", ["pointer"]); freeFn(h); }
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
    var from = p.espLines && rigs.length ? (p.espLineFrom === "Body" ? sub3(bodyPos(), [0, 0.2, 0]) : pos3(p.espLineFrom === "Left Hand" ? G.leftHand : G.rightHand)) : null;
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
    if (!guiShader) keep(guiShader = core().class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("GUI/Text Shader")));
    var rigs = otherRigs();
    var ctx = rigs.length ? espCtx() : null;
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i], key = r.handle.toString();
        var mat = r.field("mainSkin").value.method("get_material").invoke();
        var was = chamsOrig[key];
        if (!was || !was.mat.handle.equals(mat.handle)) {   // new player, or the game swapped the skin (tagged, frozen...)
            was = chamsOrig[key] = { mat: mat, shader: mat.method("get_shader").invoke() };
            keep(was.mat); keep(was.shader);
        }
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
var lastGunWarn = 0, gunRigMoved = false, gunBackAt = 0;
var auraAt = 0, auraHit = {}, selfMoved = false, reachOn = false, coolOn = false;

function gunRigBack() { if (gunRigMoved) { G.localRig.method("set_enabled").invoke(true); gunRigMoved = false; gunBackAt = Date.now(); } }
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
// the host only counts a tag while your rig is within 6 m (times their size) of the target, and reports you ("extremely far tag") when it
// isn't (disassembled 1.1.155). closer than 4.5 m your rig stays where it is. further away it goes under the floor below them, waits until
// the host has seen it arrive, and stays until the tag counted, even when the trigger was only tapped
function tagSpot(rig) {
    var at = rigPos(rig), s = Math.min(1, opt(function () { return rig.method("get_scaleFactor").invoke(); }, 1));
    return !gunRigMoved && len3(sub3(at, bodyPos())) < 4.5 * s ? null : sub3(at, [0, 3.5 * s, 0]);
}
var tagJob = null, tagSkip = {}, tagAllAt = 0;
// tag everyone: the next player who isn't it yet. someone the host wouldn't count gets a break of 5 s
function nextTag(now) {
    if (!p.tagAll || now < tagAllAt) return null;
    tagAllAt = now + 100;
    var mgr = tagManager();
    if (!mgr || !isInfected(mgr, localNet())) return null;
    var r = otherRigs().filter(function (r) { var n = rigNet(r); return n && !n.isNull() && !isInfected(mgr, n) && !(tagSkip[r.handle.toString()] > now); })[0];
    return r ? { id: r.handle.toString(), at: now + 400, until: now + 2000, sent: 0 } : null;
}
function gunStep(now) {
    if (!p.tagGun && !p.tagAll) { tagJob = null; gunRigBack(); return; }
    if (lk && lk.locked) {
        var id = lk.hit.rig.handle.toString();
        if (!tagJob || tagJob.id !== id) tagJob = { id: id, at: now + 400, until: 0, sent: 0 };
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
    var spot = tagSpot(rig);
    if (!spot) { if (!tagJob.sent) tagJob.at = Math.max(now, gunBackAt + 500); }   // the host may still see it on the way back
    else {
        if (!gunRigMoved) tagJob.at = now + 400;
        G.localRig.method("set_enabled").invoke(false);
        tr(G.localRig).method("set_position").invoke(spot);
        gunRigMoved = true;
    }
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
        ps.ro = m.parameters[2].type.class.new(); keep(ps.ro);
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
// Gorilla Computer in the style of the PCVR mod GorillaComputer (github.com/struuct/GorillaComputer,
// GPL: it works the same way, none of its code or pictures are in here).
// Every computer gets its own text on top of the game's, so the two never overwrite each other.
// Keys go to the game's own page code, which does the typing, joining and saving. Only the look is ours.
// ---------------------------------------------------------------------------
var CK = { up: 10, down: 11, del: 12, enter: 13, o1: 14, o2: 15, A: 17, D: 20, S: 35, W: 39 };   // GorillaKeyboardBindings: 0-9 are the digits
var comp = { on: false, own: false, keys: [], terms: [], scenes: -1, scan: 0, scanAt: 0, at: 0, drawn: 0, pressed: 0, i: null, off: null, tint: null, st: -1, page: -1, sel: 0, shown: [], join: null, hook: null, writes: 0, game: null, pick: 0 };

function cstr(v) { try { if (v === null || v === undefined) return ""; if (v.isNull && v.isNull()) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function compInst() { var i = cs().class("GorillaNetworking.GorillaComputer").field("instance").value; return (i && !i.isNull()) ? i : null; }
function compColor() { return COMP_COLORS[p.compColor] || "#ffffff"; }
function compNum(i, name) { return i.handle.add(i.class.field(name).offset).readS32(); }   // enums come back as objects from the bridge, so read the number itself
function compStr(i, name) { return cstr(i.field(name).value).replace(/[<>]/g, ""); }
function cHi(s) { return "<color=" + compColor() + ">" + s + "</color>"; }
function cGrey(s) { return "<color=#a6aac0>" + s + "</color>"; }
function cRed(s) { return "<color=#ff6b6b>" + s + "</color>"; }
function cGreen(s) { return "<color=#6bff95>" + s + "</color>"; }
function cBig(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ","); }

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
function compOnline() { return cBig(opt(function () { return Number(cs().class("NetworkSystem").field("Instance").value.method("GlobalPlayerCount").invoke()); }, 0)); }

// W / S pick a line, A / D or a number change the page, ENTER uses it
function compPick(n, k, enter) {
    if (!n) return;
    var s = Math.min(comp.sel, n - 1), pg = Math.floor(s / 10), pages = Math.ceil(n / 10);
    if (k === CK.W) s = (s + n - 1) % n;
    else if (k === CK.S) s = (s + 1) % n;
    else if (k === CK.A) s = (pg + pages - 1) % pages * 10;
    else if (k === CK.D) s = (pg + 1) % pages * 10;
    else if (k <= 9) { if ((k + 9) % 10 < pages) s = (k + 9) % 10 * 10; }
    else if (k === CK.enter) enter(s);
    comp.sel = s;
}
function compList(n, row) {
    var sel = Math.min(comp.sel, n - 1), a = Math.floor(sel / 10) * 10, L = [];
    for (var j = a; j < Math.min(n, a + 10); j++) L.push(row(j) + (j === sel ? cHi("  <") : ""));
    return L.join("\n") + "\n\n" + cGrey("Page " + (a / 10 + 1) + "/" + Math.ceil(n / 10));
}

var compModList = null;
function compMods() { return compModList || (compModList = DEFS.filter(function (d) { return d.type === "bool" && !d.needs && d.key !== "compOn"; })); }

function compFriendList() {
    var be = cs().class("FriendBackendController").field("Instance").value;
    var l = alive(be) ? be.method("get_FriendsList").invoke() : null;
    return l && !l.isNull() ? l : null;
}
function compFriend(l, j) {
    var o = { name: "?", raw: "", room: "", join: false }, f = l.method("get_Item").invoke(j), pr = f.isNull() ? null : f.method("get_Presence").invoke();
    if (!pr || pr.isNull()) return o;
    o.name = cstr(pr.method("get_UserName").invoke()).replace(/[<>]/g, "") || "?";
    o.raw = cstr(pr.method("get_RoomId").invoke());
    if (!o.raw) return o;
    var pub = pr.handle.add(pr.class.field("<IsPublic>k__BackingField").offset), stump = o.raw[0] === "@", here = o.raw === netInfo().room;   // bool?: has a value, then the value
    o.room = here ? "This room" : o.raw.replace("@", "").replace(/[<>]/g, "").toUpperCase();
    o.join = !here && !stump && pub.readU8() === 1 && pub.add(1).readU8() === 1;
    return o;
}

// ---------------------------------------------------------------------------
// Games on the computer. Snake and Banana Wars are the game's own (its secret code: OPTION 3 or OPTION 4 three times on the room page).
// The rest is ours: coloured boxes in one mesh per screen, on a board of 140 x 124 units with 0, 0 at the top left.
// start: a new round, key: a key was pressed, step: time passed (true = draw again), draw: all boxes, cap: the most boxes it needs
// ---------------------------------------------------------------------------
var CG_FONT = { "0": "75557", "1": "26227", "2": "71747", "3": "71717", "4": "55711", "5": "74717", "6": "74757", "7": "71111", "8": "75757", "9": "75717",   // 3 x 5 pixels, one digit per row
    A: "75755", B: "75657", C: "34443", D: "65556", E: "74647", F: "74644", G: "74557", H: "55755", I: "72227", J: "72226", K: "55655", L: "44447", M: "77555", N: "65555", O: "75557", P: "75744", Q: "25563", R: "75655", S: "34716", T: "72222", U: "55557", V: "55572", W: "55577", X: "55255", Y: "55222", Z: "71247" };
var CG_RUNS = [[], [[2, 1]], [[1, 1]], [[1, 2]], [[0, 1]], [[0, 1], [2, 1]], [[0, 2]], [[0, 3]]];   // where the pixels of such a row start, and how many
var cgb = { n: 0, cap: 0 }, cgLins = {};
function cgLin(c) {   // the game draws in linear light and mesh colours go in as they are
    return cgLins[c] || (cgLins[c] = [c >> 16 & 255, c >> 8 & 255, c & 255].reduce(function (a, n, j) { return a + Math.round(Math.pow(n / 255, 2.2) * 255) * Math.pow(256, j); }, 0xff000000));
}
function cgBox(x, y, w, h, c) {
    if (cgb.n >= cgb.cap) return;
    var o = cgb.n * 12, v = cgb.v;
    x -= 118; y = 62 - y;
    v[o] = v[o + 9] = x; v[o + 3] = v[o + 6] = x + w; v[o + 1] = v[o + 4] = y; v[o + 7] = v[o + 10] = y - h;
    cgb.c.fill(cgLin(c), cgb.n * 4, cgb.n * 4 + 4);
    cgb.n++;
}
function cgText(txt, x, y, px, c) {   // x is its middle, y its top
    x -= (txt.length * 4 - 1) * px / 2;
    txt.split("").forEach(function (ch, j) { CG_FONT[ch].split("").forEach(function (row, r) { CG_RUNS[row].forEach(function (q) { cgBox(x + (j * 4 + q[0]) * px, y + r * px, q[1] * px, px, c); }); }); });
}
function cgRand(n) { return Math.floor(Math.random() * n); }

// ---- Blocks ----
var BL_SHAPES = [[0x4dd0e1, [[-1, 0], [0, 0], [1, 0], [2, 0]]], [0xffd54f, [[0, 0], [1, 0], [0, 1], [1, 1]]], [0xba68c8, [[-1, 0], [0, 0], [1, 0], [0, -1]]], [0x81c784, [[0, 0], [1, 0], [-1, 1], [0, 1]]],
    [0xe57373, [[-1, 0], [0, 0], [0, 1], [1, 1]]], [0x64b5f6, [[-1, -1], [-1, 0], [0, 0], [1, 0]]], [0xffb74d, [[1, -1], [-1, 0], [0, 0], [1, 0]]]];
function blFits(s, q, x, y) { return q.every(function (c) { var a = x + c[0], b = y + c[1]; return a >= 0 && a < 10 && b < 20 && (b < 0 || !s.grid[b * 10 + a]); }); }
function blNext(s) {
    if (s.bag.length < 2) {   // every shape once, in a new order each time
        var b = [0, 1, 2, 3, 4, 5, 6];
        for (var j = 6; j; j--) { var k = cgRand(j + 1), x = b[j]; b[j] = b[k]; b[k] = x; }
        s.bag = b.concat(s.bag);
    }
    s.now = s.bag.pop(); s.q = BL_SHAPES[s.now][1]; s.x = 4; s.y = 1; s.t = 0;
    s.over = !blFits(s, s.q, s.x, s.y);
}
function blLand(s) { var y = s.y; while (blFits(s, s.q, s.x, y + 1)) y++; return y; }
function blDown(s) {
    if (blFits(s, s.q, s.x, s.y + 1)) { s.y++; s.t = 0; return; }
    s.q.forEach(function (c) { if (s.y + c[1] >= 0) s.grid[(s.y + c[1]) * 10 + s.x + c[0]] = BL_SHAPES[s.now][0]; });
    var n = 0;
    for (var r = 19; r >= 0; r--) if (s.grid.slice(r * 10, r * 10 + 10).every(Boolean)) { s.grid.splice(r * 10, 10); n++; }
    while (s.grid.length < 200) s.grid.unshift(0);
    s.score += [0, 100, 300, 500, 800][n] * s.level; s.lines += n; s.level = 1 + Math.floor(s.lines / 10);
    blNext(s);
}
function blKey(s, k) {
    if (k === CK.A && blFits(s, s.q, s.x - 1, s.y)) s.x--;
    else if (k === CK.D && blFits(s, s.q, s.x + 1, s.y)) s.x++;
    else if (k === CK.S) blDown(s);
    else if (k === CK.enter) { s.y = blLand(s); blDown(s); }
    else if (k === CK.W && s.now !== 1) {
        var q = s.q.map(function (c) { return [-c[1], c[0]]; }), by = [0, -1, 1, -2, 2].filter(function (d) { return blFits(s, q, s.x + d, s.y); });   // next to a wall it moves over
        if (by.length) { s.q = q; s.x += by[0]; }
    }
}
function blDraw(s) {
    cgBox(9, 1, 62, 122, 0x4a4d63); cgBox(10, 2, 60, 120, 0x10121c);
    var cell = function (x, y, c) { if (y >= 0) cgBox(10 + x * 6 + 0.3, 2 + y * 6 + 0.3, 5.4, 5.4, c); }, land = blLand(s), nx = BL_SHAPES[s.bag[s.bag.length - 1]];
    s.grid.forEach(function (c, j) { if (c) cell(j % 10, Math.floor(j / 10), c); });
    s.q.forEach(function (c) { cell(s.x + c[0], land + c[1], 0x33364a); });
    s.q.forEach(function (c) { cell(s.x + c[0], s.y + c[1], BL_SHAPES[s.now][0]); });
    cgText("NEXT", 102, 4, 2, 0xa6aac0);
    nx[1].forEach(function (c) { cgBox(96 + c[0] * 6, 28 + c[1] * 6, 5.4, 5.4, nx[0]); });
}

// ---- 2048 ----
var TW_COLS = [0xeee4da, 0xede0c8, 0xf2b179, 0xf59563, 0xf67c5f, 0xf65e3b, 0xedcf72, 0xedcc61, 0xedc850, 0xedc53f, 0xedc22e];   // 2, 4, 8 ...
function twAdd(s) { var e = []; s.g.forEach(function (n, j) { if (!n) e.push(j); }); s.g[e[cgRand(e.length)]] = Math.random() < 0.9 ? 2 : 4; }
function twKey(s, k) {
    var w = k === CK.A ? [0, 4, 1] : k === CK.D ? [3, 4, -1] : k === CK.W ? [0, 1, 4] : k === CK.S ? [12, 1, -4] : null, moved = false;   // first tile, to the next line, along the line
    if (!w) return;
    for (var l = 0; l < 4; l++) {
        var at = [0, 1, 2, 3].map(function (j) { return w[0] + l * w[1] + j * w[2]; }), v = at.map(function (j) { return s.g[j]; }).filter(Boolean), out = [];
        while (v.length) { var a = v.shift(); if (v[0] === a) { v.shift(); a *= 2; s.score += a; } out.push(a); }
        at.forEach(function (j, n) { var x = out[n] || 0; if (s.g[j] !== x) moved = true; s.g[j] = x; });
    }
    if (!moved) return;
    twAdd(s);
    s.won = s.g.some(function (n) { return n >= 2048; });
    s.over = s.g.every(function (n, j) { return n && (j % 4 === 3 || s.g[j + 1] !== n) && (j > 11 || s.g[j + 4] !== n); });
}
function twDraw(s) {
    cgBox(8, 0, 124, 124, 0x4a4038);
    s.g.forEach(function (n, j) {
        var x = 10 + j % 4 * 30.5, y = 2 + Math.floor(j / 4) * 30.5, px = n < 100 ? 3 : n < 1000 ? 2.2 : n < 10000 ? 1.7 : 1.3;
        cgBox(x, y, 28.5, 28.5, n ? TW_COLS[Math.min(10, Math.round(Math.log(n) / Math.LN2) - 1)] : 0x5f5449);
        if (n) cgText(String(n), x + 14.25, y + 14.25 - px * 2.5, px, n < 8 ? 0x776e65 : 0xffffff);
    });
}

// ---- Mines ----
var MI_COLS = [0, 0x64b5f6, 0x81c784, 0xe57373, 0xba68c8, 0xffb74d, 0x4dd0e1, 0xffffff, 0xa6aac0];
function miNear(j) {
    var o = [], x = j % 10, y = Math.floor(j / 10);
    for (var b = Math.max(0, y - 1); b <= Math.min(7, y + 1); b++) for (var a = Math.max(0, x - 1); a <= Math.min(9, x + 1); a++) if (b * 10 + a !== j) o.push(b * 10 + a);
    return o;
}
function miKey(s, k) {
    var x = s.at % 10;
    if (k === CK.A) s.at += x ? -1 : 9;
    else if (k === CK.D) s.at += x < 9 ? 1 : -9;
    else if (k === CK.W) s.at = (s.at + 70) % 80;
    else if (k === CK.S) s.at = (s.at + 10) % 80;
    else if (k === CK.o1 && !s.open[s.at]) s.flag[s.at] = !s.flag[s.at];
    else if (k === CK.enter && !s.flag[s.at]) {
        if (!s.mine) {   // the first one and everything around it is always free
            s.mine = []; s.from = Date.now();
            for (var n = 0, free = miNear(s.at).concat(s.at); n < 12;) { var m = cgRand(80); if (!s.mine[m] && free.indexOf(m) < 0) { s.mine[m] = true; n++; } }
        }
        if (s.mine[s.at]) { s.over = true; return; }
        for (var todo = [s.at]; todo.length;) {
            var j = todo.pop();
            if (s.open[j] || s.flag[j]) continue;
            s.open[j] = true; s.left--;
            if (!miCount(s, j)) todo = todo.concat(miNear(j));
        }
        if (!s.left) { s.over = s.won = true; s.score = Math.max(1, Math.round((Date.now() - s.from) / 1000)); }
    }
}
function miCount(s, j) { return miNear(j).filter(function (a) { return s.mine[a]; }).length; }
function miDraw(s) {
    cgBox(0, 5, 140, 114, 0x10121c);
    for (var j = 0; j < 80; j++) {
        var x = j % 10 * 14, y = 6 + Math.floor(j / 10) * 14, boom = s.over && s.mine && s.mine[j], n = s.open[j] ? miCount(s, j) : 0;
        if (j === s.at) cgBox(x, y, 14, 14, 0xffffff);
        cgBox(x + 1, y + 1, 12, 12, boom ? (s.won ? 0x3f8f5a : 0xc0392b) : s.open[j] ? 0x23263a : 0x565b7a);
        if (boom) cgBox(x + 4.5, y + 4.5, 5, 5, 0x10121c);
        else if (n) cgText(String(n), x + 7, y + 3, 1.6, MI_COLS[n]);
        else if (s.flag[j]) { cgBox(x + 4, y + 3, 1.2, 8, 0xffffff); cgBox(x + 5.2, y + 3, 5, 4, 0xff6b6b); }
    }
}

// ---- Flappy Monke ----
function flStep(s, dt) {
    if (!s.go) return false;
    s.v += 220 * dt; s.y = Math.max(5, s.y + s.v * dt);
    s.pipes.forEach(function (q) {
        q.x -= 40 * dt;
        if (q.x < -14) { q.x += 192; q.y = 30 + cgRand(56); q.done = false; }
        if (!q.done && q.x + 14 < 30) { q.done = true; s.score++; }
        if (q.x < 39 && q.x + 14 > 31 && Math.abs(s.y - q.y) > 18) s.over = true;   // the gap is 44 high, the monke 8
    });
    if (s.y > 112) s.over = true;
    return true;
}
function flDraw(s) {
    cgBox(0, 0, 140, 124, 0x4aa3d8);
    s.pipes.forEach(function (q) {
        var a = Math.max(0, q.x), w = Math.min(140, q.x + 14) - a;
        if (w <= 0) return;
        cgBox(a, 0, w, q.y - 22, 0x3f8f3a); cgBox(a, q.y + 22, w, 94 - q.y, 0x3f8f3a);
        cgBox(a, q.y - 26, w, 4, 0x6fcf5f); cgBox(a, q.y + 22, w, 4, 0x6fcf5f);
    });
    cgBox(0, 116, 140, 8, 0x8a6a43); cgBox(0, 116, 140, 1.5, 0x6fcf5f);
    cgBox(30, s.y - 5, 10, 10, 0x4b3326); cgBox(33, s.y - 3, 7, 7, 0xc9a07c); cgBox(34, s.y - 2, 1.5, 2, 0x10121c); cgBox(37.5, s.y - 2, 1.5, 2, 0x10121c);
    cgText(String(s.score), 70, 6, 3, 0xffffff);
}

// ---- Word: shortcut: any five letters count as a guess, add a dictionary check if that ever bothers anyone ----
var WO_LIST = ("ANGEL APPLE BEACH BERRY BLACK BLOCK BOARD BRAIN BREAD BRICK BRUSH CABLE CANDY CHAIR CHASE CHEST CHILL CLIMB CLOCK CLOUD COAST CRANE CROWN DANCE DREAM DRINK DRIVE EAGLE EARTH EMOTE FENCE FLAME FLOAT FLOOR FLUTE FRESH FRUIT GHOST GIANT GLASS GLIDE GLOBE GRAPE GRASS GREEN " +
    "HAPPY HEART HORSE HOUSE HUMAN JELLY JUICE JOKER KNIFE LAUGH LASER LEMON LIGHT LUCKY MAGIC MANGO METAL MONEY MONKE MOUSE MUSIC NIGHT NINJA OCEAN PAINT PAPER PARTY PEACH PHONE PIANO PILOT PIZZA PLANT PLATE QUEEN QUEST QUICK RADIO RIVER ROBOT ROUND SCARE SHARK SHELL SHIRT SKATE SLEEP SLIDE SMILE " +
    "SNAKE SNOWY SOLID SPACE SPARK SPEED SPOON STAGE STEAM STICK STONE STORM STUMP SUGAR SWEET SWING SWORD TABLE TIGER TOAST TOWER TRAIN TREES TRUCK VINES VOICE WAGON WATCH WATER WHALE WHEEL WHITE WITCH WORLD YOUNG ZEBRA").split(" ");
function woMarks(w, t) {   // 2: right place, 1: somewhere else, 0: not in it
    var left = w.split(""), m = t.split("").map(function (c, j) { if (c !== w[j]) return 0; left[j] = ""; return 2; });
    return m.map(function (n, j) { var at = n ? -1 : left.indexOf(t[j]); if (at < 0) return n; left[at] = ""; return 1; });
}
function woKey(s, k) {
    if (k === CK.del) s.typed = s.typed.slice(0, -1);
    else if (k >= CK.A && k <= 42 && s.typed.length < 5) s.typed += String.fromCharCode(48 + k);
    else if (k === CK.enter && s.typed.length === 5) {
        var t = s.typed, m = woMarks(s.word, t);
        s.rows.push([t, m]); s.typed = "";
        m.forEach(function (n, j) { s.seen[t[j]] = Math.max(n, s.seen[t[j]] || 0); });
        if (t === s.word) { s.over = s.won = true; s.score++; } else if (s.rows.length === 6) { s.over = true; s.score = 0; }
    }
}
function woDraw(s) {
    var cols = [0x3a3d50, 0xc9a93a, 0x4f9d55];
    for (var r = 0; r < 6; r++) for (var j = 0; j < 5; j++) {
        var row = s.rows[r], c = row ? row[0][j] : r === s.rows.length ? s.typed[j] : "", x = j * 16, y = 14 + r * 16;
        cgBox(x, y, 15, 15, row ? cols[row[1][j]] : 0x6b6f88);
        if (!row) cgBox(x + 0.7, y + 0.7, 13.6, 13.6, 0x10121c);
        if (c) cgText(c, x + 7.5, y + 2.5, 2, 0xffffff);
    }
    for (var n = 0; n < 26; n++) {
        var l = String.fromCharCode(65 + n), at = s.seen[l], a = 86 + n % 5 * 11, b = 27 + Math.floor(n / 5) * 11;
        cgBox(a, b, 10, 10, at === undefined ? 0x6b6f88 : cols[at]);
        cgText(l, a + 5, b + 1.75, 1.3, at === 0 ? 0x7c8098 : 0xffffff);
    }
}

var COMP_GAMES = [
    { n: "Snake", best: "snakeBestScore", own: "OpenSnake" },
    { n: "Banana Wars", best: "bananaWarsBestScore", own: "OpenBananaWars" },
    { n: "Blocks", best: "vrfridaBlocks", cap: 320, tip: "A / D moves\nW turns, S down\nENTER drops", start: function () { var s = { grid: [], bag: [], score: 0, lines: 0, level: 1 }; while (s.grid.length < 200) s.grid.push(0); blNext(s); return s; },
        info: function (s) { return "Level: " + cHi(s.level); }, key: blKey, draw: blDraw, step: function (s, dt) { s.t += dt; if (s.t < Math.max(0.12, 0.8 * Math.pow(0.82, s.level - 1))) return false; blDown(s); return true; } },
    { n: "2048", best: "vrfrida2048", cap: 720, tip: "W A S D slides\nthe tiles", start: function () { var s = { g: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], score: 0 }; twAdd(s); twAdd(s); return s; }, key: twKey, draw: twDraw },
    { n: "Mines", best: "vrfridaMines", cap: 800, low: true, tip: "W A S D moves\nENTER digs\nOPTION 1 flags", start: function () { return { at: 34, open: [], flag: [], mine: null, left: 68, score: 0 }; },
        info: function (s) { return "Mines: " + cHi(12 - s.flag.filter(Boolean).length); }, key: miKey, draw: miDraw },
    { n: "Flappy Monke", best: "vrfridaFlappy", cap: 70, tip: "Any key flaps", start: function () { return { y: 55, v: 0, score: 0, pipes: [150, 214, 278].map(function (x) { return { x: x, y: 30 + cgRand(56) }; }) }; },
        key: function (s) { s.go = true; s.v = -75; }, step: flStep, draw: flDraw },
    { n: "Word", best: "vrfridaWord", cap: 620, what: "Streak", tip: "Guess the word\nin 6 tries", start: function (old) { return { word: WO_LIST[cgRand(WO_LIST.length)], rows: [], typed: "", seen: {}, score: old ? old.score : 0 }; },
        info: function (s) { return s.over && !s.won ? "It was " + cHi(s.word) : ""; }, key: woKey, draw: woDraw },
];
function cgPrefs() { return core().class("UnityEngine.PlayerPrefs"); }   // next to the game's own scores
function cgBest(g) { return opt(function () { return Number(cgPrefs().method("GetInt", 2).invoke(Il2Cpp.string(g.best), 0)); }, 0); }
function cgScore(g, n) { return n ? cHi(cBig(n)) + (g.low ? " s" : "") : cGrey("-"); }
function cgSound(clip) { opt(function () { comp.i.method("PlaySnakeSound").invoke(comp.i.field(clip).value); }, 0); }
function cgStart(g, old) { comp.game = { g: g, s: g.start(old), best: cgBest(g), was: 0, dirty: true, wake: 0, end: 0 }; comp.game.was = comp.game.s.score; }
function cgKey(k) {
    var c = comp.game;
    if (k === CK.del && !c.s.typed) { comp.game = null; return; }   // the word game needs it while there's something to erase
    if (c.s.over) { if (k === CK.enter && Date.now() - c.end > 500) cgStart(c.g, c.s); return; }
    c.g.key(c.s, k); c.dirty = true;
}
function cgInfo() {
    var c = comp.game, s = c.s, what = c.g.low ? "Time" : c.g.what || "Score";
    return [cHi(c.g.n), "", what + ": " + cgScore(c.g, s.score), "Best: " + cgScore(c.g, c.best), c.g.info ? c.g.info(s) : "", "",
        s.over ? (s.won ? cGreen("You win!") : cRed("Game over")) + (c.top ? "\n" + cGreen("New best!") : "") + "\n" + cGrey("ENTER plays again") : cGrey(c.g.tip), "", cGrey("DELETE leaves")].join("\n");
}
function cgEnd(c) {
    var n = c.s.score;
    c.end = Date.now();
    c.top = n > 0 && (!c.best || (c.g.low ? n < c.best : n > c.best));
    if (c.top) { c.best = n; opt(function () { cgPrefs().method("SetInt").invoke(Il2Cpp.string(c.g.best), n); cgPrefs().method("Save").invoke(); }, 0); }
    cgSound(c.top ? "SnakeNewBestClip" : c.s.won ? "SnakeEatClip" : "SnakeGameOverClip");
}
function cgArrays(cap) {
    if (cgb.cap === cap) return;
    if (cgb.hold) cgb.hold.forEach(gcFree);
    cgb = { n: 0, cap: cap, v: new Float32Array(cap * 12), c: new Uint32Array(cap * 4), hold: [] };
    ["vs", "cs"].forEach(function (k, j) { cgb[k] = Il2Cpp.array(j ? core().class("UnityEngine.Color32") : G.Vector3, cap * 4); cgb.hold.push(gcHold(cgb[k])); });
}
function cgDraw(c, skins) {
    cgArrays(c.g.cap);
    cgb.n = 0; c.g.draw(c.s);
    cgb.v.fill(0, cgb.n * 12);   // the boxes left over have no size
    cgb.vs.elements.handle.writeByteArray(cgb.v.buffer); cgb.cs.elements.handle.writeByteArray(cgb.c.buffer);
    skins.forEach(function (s) {
        var b = s.board || compPart(s, "board", 3), fresh = b.cap !== cgb.cap;
        if (fresh) b.mesh.method("Clear", 0).invoke();
        b.mesh.method("set_vertices").invoke(cgb.vs); b.mesh.method("set_colors32").invoke(cgb.cs);
        if (fresh) {
            var ti = Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), cgb.cap * 6), th = ti.elements.handle, idx = new Int32Array(cgb.cap * 6);
            for (var j = 0; j < cgb.cap; j++) idx.set([j * 4, j * 4 + 1, j * 4 + 2, j * 4, j * 4 + 2, j * 4 + 3], j * 6);
            th.writeByteArray(idx.buffer);
            b.mesh.method("set_triangles").invoke(ti);
            b.cap = cgb.cap;
        }
        setActive(b, true);
    });
}
function cgStep(dt, now) {
    var c = comp.game, s = c.s, skins = comp.terms.filter(function (t) { return t.on === 1 && t.close && t.skin.mode === "game"; }).map(function (t) { return t.skin; });
    if (!comp.own || !skins.length) return;   // nobody in front of it: the game waits
    if (!s.over && now - c.wake > 5000) { c.wake = now; compAwake(comp.i); }
    if (!s.over && c.g.step && c.g.step(s, Math.min(dt, 0.05))) c.dirty = true;
    if (s.over && !c.end) { cgEnd(c); c.dirty = true; }
    else if (s.score > c.was) cgSound("SnakeEatClip");
    c.was = s.score;
    if (!c.dirty) return;
    c.dirty = false;
    cgDraw(c, skins);
    var txt = cgInfo();
    skins.forEach(function (q) { compPut(q.body, txt); });
}

var COMP_REDEEM = ["", cRed("Invalid or expired code"), "Validating ...", cRed("Someone already claimed this code"), cRed("This code isn't active yet"), cRed("This code has run out"), cRed("You already have this"), cGreen("Code redeemed!")];
// n: name, st: the game's own page, f: its key function (Process...State), tip: line on top, t: the text, key: extra key handling
var COMP_PAGES = [
    { n: "Room", st: 5, f: "Room", tip: "Type a code, ENTER joins it\nOPTION 1 leaves the room", key: function (i, k) {
        if (k === CK.enter && compStr(i, "roomToJoin")) comp.join = { code: compStr(i, "roomToJoin"), at: Date.now() };
        compSend(i, "Room", k);
    }, t: function (i) {
        var o = netInfo(), j = comp.join, bad = i.field("roomFull").value ? "This room is full" : i.field("roomNotAllowed").value ? "Can't join this room from here" : "";
        if (j && (bad || o.room === j.code || Date.now() - j.at > 10000)) j = comp.join = null;
        return ["Current room: " + cHi(o.n ? o.room : "Not in room"), "", o.n ? "Players in room: " + cHi(o.n) : "Players online: " + cHi(compOnline()), "", "Room to join: " + cHi(compStr(i, "roomToJoin")), "", bad ? cRed(bad) : j ? "Joining room ..." : ""];
    } },
    { n: "Name", st: 2, f: "Name", tip: "Type a name, ENTER saves it\nOPTION 1 turns name tags on or off", t: function (i) {
        var tags = i.method("get_NametagsEnabled").invoke();
        return ["Current name: " + cHi(compStr(i, "savedName")), "", "New name: " + cHi(compStr(i, "currentName")), "", "Name tags: " + (tags ? cGreen("On") : cRed("Off") + cGrey("  (needed to change your name)"))];
    } },
    { n: "Color", st: 1, f: "Color", tip: "OPTION 1-3 picks red, green or blue\n0-9 sets it", t: function (i) {
        var at = compNum(i, "colorCursorLine"), L = [];
        [["Red", "redValue"], ["Green", "greenValue"], ["Blue", "blueValue"]].forEach(function (c, j) { L.push(c[0] + ": " + cHi(Math.floor(Number(i.field(c[1]).value) * 9 + 0.01)) + (j === at ? cHi("  <") : ""), ""); });
        return L;
    } },
    { n: "Turn", st: 3, f: "Turn", tip: "OPTION 1-3: snap, smooth or none\n0-9 sets the speed", t: function () {
        var g = cs().class("UnityEngine.XR.Interaction.Toolkit.GorillaSnapTurn").method("get_CachedSnapTurnRef").invoke(), ok = alive(g);
        return ["Turn type: " + cHi(ok ? compStr(g, "m_TurnType") : "?"), "", "Turn speed: " + cHi(ok ? g.field("m_TurnFactor").value : "?")];
    } },
    { n: "Queue", st: 6, f: "Queue", tip: "OPTION 1-3: default, minigames\nor competitive", t: function (i) {
        return ["Queue: " + cHi(compStr(i, "currentQueue")), "", i.field("allowedInCompetitive").value ? "" : cGrey("Competitive is still locked")];
    } },
    { n: "Troop", st: 16, f: "Troop", tip: "Type a troop, ENTER joins it\nOPTION 1 troop queue, OPTION 2 leaves", t: function (i) {
        var name = compStr(i, "troopName"), L;
        if (name) {
            var pop = Number(i.field("currentTroopPopulation").value), q = i.field("troopQueueActive").value;
            return ["Current troop: " + cHi(name), "", q ? "Troop queue: " + cGreen("On") : "Troop queue: " + cGrey("Off"), "", q ? "Players in troop: " + cHi(pop < 0 ? "..." : Math.max(1, pop)) : ""];
        }
        L = ["New troop: " + cHi(compStr(i, "troopToJoin")), ""];
        var top = i.field("topTroops").value, n = top.isNull() ? 0 : Math.min(5, Number(top.method("get_Count").invoke()));
        if (n) L.push("Top troops:");
        for (var j = 0; j < n; j++) L.push(cGrey("#" + (j + 1)) + " " + cstr(top.method("get_Item").invoke(j)).replace(/[<>]/g, ""));
        return L;
    } },
    { n: "Group", st: 7, f: "Group", tip: "1-3 picks the map\nENTER takes everyone there", t: function (i) {
        var maps = i.method("get_allowedMapsToJoin").invoke(), at = Number(i.field("groupMapJoinIndex").value), L = [], n = maps.isNull() ? 0 : maps.length;
        for (var j = 0; j < n; j++) L.push((j + 1) + " " + cstr(maps.get(j)).toUpperCase() + (j === Math.min(at, n - 1) ? cHi("  <") : ""));
        var f = staticInstance(cs().class("GorillaTagScripts.FriendshipGroupDetection")), party = !!f && f.method("get_IsInParty").invoke();
        return L.concat("", cGrey(party ? "Your party comes with you, everyone has to stand here." : netInfo().n > 1 ? "You go to a public room and bring everyone here with you." : "You go to a public room by yourself."));
    } },
    { n: "Friends", st: 5, own: true, tip: "W / S picks a friend, 0-9 changes the page\nENTER joins them", open: function () {
        var fs = cs().class("FriendSystem").field("Instance").value;
        if (alive(fs)) fs.method("RefreshFriendsList").invoke();
    }, key: function (i, k) {
        var l = compFriendList();
        compPick(l ? Number(l.method("get_Count").invoke()) : 0, k, function (s) {
            var f = compFriend(l, s);
            if (!f.join) return;
            i.field("roomToJoin").value = Il2Cpp.string(f.raw);
            pnc().method("AttemptToJoinSpecificRoom").invoke(Il2Cpp.string(f.raw), 7);   // FriendStationPublic
            notify("Joining " + f.name);
        });
    }, t: function () {
        var l = compFriendList(), n = l ? Number(l.method("get_Count").invoke()) : 0;
        if (!n) return ["No friends found", "", cGrey("Add some at a friend machine and they show up here")];
        return [compList(n, function (j) { var f = compFriend(l, j); return f.name + ": " + (!f.room ? cGrey("Offline") : f.join ? cGreen(f.room) : f.room); })];
    } },
    { n: "Mic", st: 4, f: "Mic", tip: "OPTION 1-3: open mic, push to talk or mute\nENTER switches human and monke voices", key: function (i, k) {
        if (k === CK.enter) compSend(i, "Voice", compStr(i, "voiceChatOn") === "TRUE" ? CK.o2 : CK.o1); else compSend(i, "Mic", k);
    }, t: function (i) {
        var v = compStr(i, "voiceChatOn"), m = compStr(i, "pttType");
        return ["Voices: " + cHi(v === "TRUE" ? "HUMAN" : v === "FALSE" ? "MONKE" : v), "", "Microphone: " + cHi(m), "", m.indexOf("PUSH") === 0 ? cGrey("Works with any face button") : ""];
    } },
    { n: "Automod", st: 9, f: "AutoMute", tip: "OPTION 1-3: aggressive, moderate or off", t: function (i) {
        return ["Automod: " + cHi(compStr(i, "autoMuteType")), "", cGrey("Mutes players when they join if lots of others have them muted.")];
    } },
    { n: "Modded", st: 5, own: true, tip: "OPTION 1 modded lobbies on or off\nOPTION 2 game mode, ENTER joins one", key: function (i, k) {
        var names = Object.keys(MOD_MODES);
        if (k === CK.o1) p.modded = !p.modded;
        else if (k === CK.o2) p.modMode = names[(names.indexOf(p.modMode) + 1) % names.length];
        else if (k === CK.enter) joinModded();
    }, t: function () {
        var room = modRoom();
        return ["Modded lobbies: " + (p.modded ? cGreen("On") : cRed("Off")), "Game mode: " + cHi(p.modMode), "", room === null ? cGrey("Not in a lobby") : room ? cGreen("This lobby is modded") : cGrey("This lobby is a normal one")];
    } },
    { n: "Mods", st: 5, own: true, tip: "W / S picks a mod, A / D changes the page\nENTER turns it on or off", key: function (i, k) {
        compPick(compMods().length, k, function (s) { var d = compMods()[s]; p[d.key] = !p[d.key]; });
    }, t: function () {
        return [compList(compMods().length, function (j) { var d = compMods()[j]; return (p[d.key] ? cGreen("E ") : cRed("D ")) + d.label; })];
    } },
    { n: "Games", st: 5, own: true, tip: "W / S picks a game, ENTER plays it\nDELETE leaves a game", open: function () { comp.sel = comp.pick; }, key: function (i, k) {
        if (comp.game) { cgKey(k); return; }
        compPick(COMP_GAMES.length, k, function (s) {
            var g = COMP_GAMES[s];
            comp.pick = s;
            if (g.own) { i.method(g.own).invoke(); i.method("UpdateScreen").invoke(); } else cgStart(g);
        });
    }, t: function () {
        return [comp.game ? cgInfo() : compList(COMP_GAMES.length, function (j) { var g = COMP_GAMES[j]; return g.n + "  " + cgScore(g, cgBest(g)); })];
    } },
    { n: "Items", st: 11, f: "Visuals", tip: "ENTER shows or hides particles\n0-9 sets the instrument volume", key: function (i, k) {
        compSend(i, "Visuals", k === CK.enter ? (i.field("disableParticles").value ? CK.o1 : CK.o2) : k);
    }, t: function (i) {
        return ["Cosmetic particles: " + (i.field("disableParticles").value ? cRed("Hidden") : cGreen("Visible")), "", "Instrument volume: " + cHi(Math.ceil(Number(i.field("instrumentVolume").value) * 50 - 0.01))];
    } },
    { n: "Redeem", st: 18, f: "Redemption", tip: "Type your code\nENTER redeems it", t: function (i) {
        return ["Code: " + cHi(compStr(i, "redemptionCode")), "", COMP_REDEEM[compNum(i, "redemptionResult")] || ""];
    } },
    { n: "Credits", st: 10, f: "Credits", tip: "W / S changes the page", key: function (i, k) {
        var v = i.field("creditsView").value, n = Number(v.method("get_TotalPages").invoke());
        if (n > 0 && (k === CK.W || k === CK.S || k === CK.enter)) v.field("currentPage").value = (Number(v.field("currentPage").value) + (k === CK.W ? n - 1 : 1)) % n;
    }, t: function (i) { return [cstr(i.field("creditsView").value.method("GetScreenText").invoke())]; } },
    { n: "Support", st: 15, f: "Support", tip: "ENTER shows your account info", open: function (i) { i.field("displaySupport").value = false; }, t: function (i) {
        return i.field("displaySupport").value ? [cstr(i.field("screenText").value.field("currentText").value)] : [cRed("Don't show your account info to anyone except Another Axiom support."), "", cGrey("ENTER shows it anyway")];
    } },
];

function compSend(i, f, k) { i.method("Process" + f + "State").invoke(k); i.method("UpdateScreen").invoke(); }
function compAwake(i) { i.field("lastKeyPressTime").value = Number(core().class("UnityEngine.Time").method("get_time").invoke()); }   // or the game's screensaver takes over
function compGo(i, st) { comp.game = null; compAwake(i); i.method("SwitchState").invoke(st, true); i.method("UpdateScreen").invoke(); comp.st = st; }
function compShown(i) {   // parental controls can take pages away
    var f = i.field("_filteredStates").value, any = !f.isNull() && Number(f.method("get_Count").invoke()) > 0;
    return COMP_PAGES.map(function (c, j) { return j; }).filter(function (j) { return COMP_PAGES[j].n === "Mods" || COMP_PAGES[j].n === "Games" || !any || !f.method("Contains").invoke(COMP_PAGES[j].st); });
}
function compOpen(i, page) {
    comp.page = page; comp.sel = 0;
    var c = COMP_PAGES[page];
    if (c.open) c.open(i);
    compGo(i, c.st);
}
function compKey(i, k) {
    compAwake(i);
    i.field("nameCheckRateLimited").value = false;
    var sh = comp.shown = compShown(i), at = sh.indexOf(comp.page), c = COMP_PAGES[comp.page];
    if (!sh.length) return;
    if (at < 0) compOpen(i, sh[0]);
    else if (k === CK.up || k === CK.down) compOpen(i, sh[(at + (k === CK.down ? 1 : sh.length - 1)) % sh.length]);
    else if (c.key) c.key(i, k);
    else compSend(i, c.f, k);
}
// while our screen is up the game doesn't get the keys itself, or it would type everything twice
function compHookOn(i) {
    if (comp.hook) return;
    var addr = i.class.method("PressButton").virtualAddress, sig = ["pointer", "int", "pointer"], game = new NativeFunction(addr, "void", sig, { exceptions: "propagate" });
    comp.cb = new NativeCallback(function (self, k, mi) {
        if (comp.own) { if (comp.keys.length < 20) comp.keys.push(k); } else game(self, k, mi);
    }, "void", sig);
    Interceptor.replace(addr, comp.cb);
    comp.hook = addr;
}

// ---- drawing: one unit is 2.5 mm on the glass, 0, 0 is its middle ----
function compText(s, w, h, size, min) {
    var go = newGO("vrfrida computer text"), tmp = addComp(go, tmpClass()), t = tr(go);   // the text brings its own transform, one taken before it is dead
    t.method("SetParent", 2).invoke(s.t, false);
    tmp.method("set_font").invoke(s.font);
    tmp.method("set_alignment").invoke(257);   // top left
    tmp.method("set_enableWordWrapping").invoke(true);
    tmp.method("set_characterSpacing").invoke(-20); tmp.method("set_lineSpacing").invoke(30);
    tmp.method("set_fontSize").invoke(size);
    if (min) { tmp.method("set_fontSizeMin").invoke(min); tmp.method("set_fontSizeMax").invoke(size); tmp.method("set_enableAutoSizing").invoke(true); }
    var o = { go: go, tmp: keep(tmp), t: keep(tmp.method("get_rectTransform").invoke()), txt: null };
    keep(go);
    o.t.method("set_pivot").invoke([0, 1]);
    compRect(o, 0, 0, w, h);
    return o;
}
function compRect(o, x, y, w, h) { o.t.method("set_sizeDelta").invoke([w, h]); o.t.method("set_localPosition").invoke([x, y, -0.4]); }
function compPut(o, txt) { if (o.txt === txt) return; o.txt = txt; comp.writes++; o.tmp.method("set_text").invoke(Il2Cpp.string(txt)); }
function compPart(s, name, order) {
    var o = tagPart(s, name, order);
    if (o.mat) { opt(function () { setMatInt(o.mat, core().class("UnityEngine.Material"), "_ZTest", 4); }, 0); o.mat.method("set_renderQueue").invoke(2980 + order); }   // behind walls like the real screen, under its text
    o.t.method("set_localPosition").invoke([0, 0, 0]);
    return o;
}
function compBox(s, name, order, x, y, w, h, r, c, ring) {
    var o = compPart(s, name, order);
    tagShape(o, x, w, h, r, ring || 0); tagTint(o, c);
    o.t.method("set_localPosition").invoke([x, y, 0]);
    return o;
}
// a box that goes from one colour at the top to another at the bottom, through its corner colours
function compFade(s, x, y, w, h, g) {
    var top = g[0].map(function (n, j) { return Math.max(n, g[1][j], 0.001); }), v = tagGeo(w, h, 3, 0).v;
    compBox(s, "plate", 0, x, y, w, h, 3, top.concat(1));
    var arr = Il2Cpp.array(core().class("UnityEngine.Color"), v.length), at = arr.elements.handle;
    v.forEach(function (q, i) { var f = 0.5 - q[1] / h, e = at.add(i * 16); for (var j = 0; j < 3; j++) e.add(j * 4).writeFloat((g[0][j] + (g[1][j] - g[0][j]) * f) / top[j]); e.add(12).writeFloat(1); });
    s.plate.mesh.method("set_colors").invoke(arr);
}
function compWall(s) {   // the glass is 252 x 141, a bit more goes under the slope of the frame so no green is left at the edges
    if (s.wall === p.compWall) return;
    s.wall = p.compWall;
    compFade(s, 0, 0, 257, 144, COMP_WALLS[p.compWall] || COMP_WALLS.Night);
}
// making all of it at once would be a visible hitch on a Quest, so it's one piece per frame
function compSkin(c) {
    var rt = tr(c.ref), at = X(c.glass.method("get_bounds").invoke().field("m_Center").value), fwd = X(rt.method("get_forward").invoke());
    var k = Number(tr(c.glass).method("get_lossyScale").invoke().field("x").value) * 0.0025, go = newGO("vrfrida computer");
    var s = c.skin = { go: go, t: keep(go) && keep(tr(go)), font: c.ref.method("get_font").invoke(), barY: null };
    s.t.method("SetPositionAndRotation", 2).invoke(sub3(at, mul3(fwd, 0.004)), rt.method("get_rotation").invoke());   // text faces backwards, so this is 4 mm out of the glass
    s.t.method("set_localScale").invoke([k, k, k]);
    s.t.method("SetParent", 2).invoke(rt.method("get_parent").invoke(), true);
    setActive(s, false);
    s.steps = [function () { setActive(s, true); compWall(s); },
        function () { compBox(s, "edge", 1, -57, 0, 0.5, 122, 0.2, [1, 1, 1, 0.16]); },
        function () { s.list = compText(s, 60, 130, 84); },
        function () { s.tip = compText(s, 170, 24, 54); s.tip.tmp.method("set_color").invoke([1, 1, 1, 0.62]); compRect(s.tip, -50, 62, 170, 24); },
        function () { s.body = compText(s, 164, 100, 88, 30); },
        function () {   // how far apart the lines of the list are, for the bar behind the open page
            var tall = function (t) { compPut(s.list, t); return Number(s.list.tmp.method("get_preferredHeight").invoke()); }, one = tall("A");
            s.pitch = tall("A\nA") - one; s.first = one / 2; compPut(s.list, "");
            compBox(s, "bar", 2, -88, 0, 58, s.pitch * 0.98, 3, [1, 1, 1, 1]);
            compRect(s.list, -114, 62, 60, 130);
        }];
}
function compBuild(c) {
    try { if (!c.skin) compSkin(c); else c.skin.steps.shift()(); }
    catch (e) { tagKill(c.skin || {}); c.skin = null; c.bad = true; log("computer: couldn't build the screen, the game's own stays: " + e); }
}
// ---- case colour: the same shape drawn once more over the real one. It multiplies what's there, so the shading stays ----
function compCaseCol() {
    if (p.compCase === "Match Text") return compRGB();
    if (p.compCase === "Black") return [0.06, 0.06, 0.07];
    return p.compCase === "Custom" ? p.compCaseCol.slice(0, 3) : palCol(p.compCase, 1).slice(0, 3);
}
function compRGB() { var h = compColor(); return [1, 3, 5].map(function (j) { return parseInt(h.substr(j, 2), 16) / 255; }); }
function compCaseMat() {
    var Mat = core().class("UnityEngine.Material"), m = overlayMat([1, 1, 1, 1], true);
    if (!m || !pickM(m, Mat, "HasProperty", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_ZBias"))) throw new Error("no shader for the case");
    [["_SrcBlend", 2], ["_DstBlend", 3], ["_ZWrite", 0], ["_ZTest", 4], ["_Cull", 2], ["_ZBias", -1]].forEach(function (q) { setMatInt(m, Mat, q[0], q[1]); });   // 2 x colour x what's there
    m.method("set_renderQueue").invoke(2460);   // right after the solid things
    return espKeepMat(m);
}
function compCases(now) {
    if (p.compCase === "Original") { compCasesOff(); return; }
    if (comp.noTint) return;
    comp.noTint = true;   // only stays when something below fails, then it isn't tried again
    var Filter = core().class("UnityEngine.MeshFilter"), left = comp.terms.filter(function (c) { return !c.cased; });
    if (left.length) {
        if (!comp.tint) comp.tint = compCaseMat();
        if (!comp.shapes) comp.shapes = {};
        // the shape comes from a computer that still has its own case, in some rooms it's melted into the walls
        comp.terms.forEach(function (c) { c.parts.forEach(function (q) { var mf = !comp.shapes[q.name] && getComp(q.t.method("get_gameObject").invoke(), Filter), m = mf ? mf.method("get_sharedMesh").invoke() : null; if (alive(m)) comp.shapes[q.name] = keep(m); }); });
        left.forEach(function (c) {
            c.cased = true;
            c.parts.forEach(function (q) {
                var own = getComp(q.t.method("get_gameObject").invoke(), G.Renderer);
                if (!comp.shapes[q.name] || (own && !own.method("get_enabled").invoke())) return;   // no case to colour here
                var go = newGO("vrfrida case");
                addComp(go, Filter).method("set_sharedMesh").invoke(comp.shapes[q.name]);
                addComp(go, core().class("UnityEngine.MeshRenderer")).method("set_sharedMaterial").invoke(comp.tint);
                tr(go).method("SetParent", 2).invoke(q.t, false);
                c.box.push(keep(go));
            });
        });
    }
    comp.noTint = false;
    compTint(now);
}
function compTint(now) {
    comp.tintAt = now;
    var col = compCaseCol(), key = col.map(function (n) { return n.toFixed(2); }).join();
    if (key !== comp.tintKey) { comp.tintKey = key; comp.tint.method("set_color").invoke(col.concat(1)); }
}
function compCasesOff() { comp.terms.forEach(function (c) { if (c.cased) { c.box.forEach(destroyNow); c.box = []; c.cased = false; } }); }
var COMP_AREA = { start: [-112, 59, 224, 122], page: [-50, 36, 164, 100], game: [30, 59, 86, 118] };   // where the text goes
function compDraw(s, v) {
    compWall(s); tagTint(s.bar, compRGB().concat(0.3));
    if (s.mode !== v.mode) { s.mode = v.mode; compRect.apply(null, [s.body].concat(COMP_AREA[v.mode])); if (comp.game) comp.game.dirty = true; }
    [s.list, s.tip, s.edge, s.bar].forEach(function (o) { setActive(o, v.mode === "page"); });
    setActive(s.body, true);
    if (s.board) setActive(s.board, v.mode === "game");
    compPut(s.body, v.body);
    if (v.mode !== "page") { s.barY = null; return; }
    compPut(s.list, v.list); compPut(s.tip, v.tip);
    s.to = 62 - s.first - (v.row + 2) * s.pitch;
}
function compSlide(dt) {   // the bar glides to the page you opened, that only moves one object
    comp.terms.forEach(function (c) {
        var s = c.skin;
        if (!s || !c.on || s.to === undefined || s.barY === s.to) return;
        s.barY = s.barY === null || Math.abs(s.to - s.barY) < 0.1 ? s.to : s.barY + (s.to - s.barY) * Math.min(1, dt * 16);
        s.bar.t.method("set_localPosition").invoke([-88, s.barY, 0]);
    });
}
function compView(i) {
    if (comp.page < 0) {
        var d = new Date(), h = d.getHours(), m = d.getMinutes();
        return { mode: "start", body: "<align=center>" + [cHi(p.compTitle), "", "<size=170%>" + (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + (h < 12 ? " AM" : " PM") + "</size>",
            ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()] + ", " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()] + " " + d.getDate(), "",
            "Players Online: " + cHi(compOnline()) + " - Recent Bans: " + cHi(cBig(Number(i.field("usersBanned").value))), "", p.compMsg, "", cGrey("Press any key")].join("\n") };
    }
    var body = cRed("This page doesn't work in this game version");
    safe("computer page " + COMP_PAGES[comp.page].n, function () { body = COMP_PAGES[comp.page].t(i).join("\n"); });
    var c = COMP_PAGES[comp.page], at = Math.max(0, comp.shown.indexOf(comp.page)), a = Math.floor(at / 8) * 8;
    return { mode: comp.game ? "game" : "page", row: at - a, tip: c.tip, body: body,
        list: cGrey("Page " + (a / 8 + 1) + "/" + Math.ceil(comp.shown.length / 8)) + "\n\n" + comp.shown.slice(a, a + 8).map(function (j) { return j === comp.page ? "> " + COMP_PAGES[j].n : cGrey(COMP_PAGES[j].n); }).join("\n") };
}

function compFind(now) {   // looking through the whole map takes a moment, so only once after a part of it loaded or went away
    if (now < comp.scanAt) return;
    comp.scanAt = now + 1000;
    if (!comp.count) comp.count = core().class("UnityEngine.SceneManagement.SceneManager").method("get_sceneCount");
    var n = Number(comp.count.invoke());
    if (n !== comp.scenes) { comp.scan = comp.scenes < 0 ? now : now + 2000; comp.scenes = n; }
    if (!comp.scan || now < comp.scan) return;
    comp.scan = 0;
    var cls = cs().class("GorillaComputerTerminal");
    var arr = opt(function () { return pickM(G.UObject, G.UObject, "FindObjectsOfType", 2, function (ps) { return ps[0].type.name === "System.Type"; }).invoke(cls.type.object, true); }, null) || findObjs(cls);
    for (var i = 0; arr && i < arr.length; i++) {
        var t = arr.get(i), key = t.handle.toString();
        if (comp.terms.some(function (c) { return c.key === key; })) continue;
        var ref = t.field("myScreenText").value, fn = t.field("myFunctionText").value, glass = t.field("monitorMesh").value;
        if (!alive(ref) || !alive(fn) || !alive(glass)) continue;
        var parts = [], box = tr(glass).method("get_parent").invoke();
        if (alive(box) && str(box.method("get_name").invoke()) === "monitor") {   // the stump's custom map computer has another shape
            parts.push({ name: "monitor", t: keep(box) });
            var kb = box.method("get_parent").invoke().method("Find").invoke(Il2Cpp.string("keyboard"));
            if (alive(kb)) parts.push({ name: "keyboard", t: keep(kb) });
        }
        comp.terms.push({ key: key, term: keep(t), ref: keep(ref), glass: keep(glass), at: pos3(ref), on: 0, skin: null, parts: parts, box: [], cased: false, close: false,
            game: [ref, fn].map(function (o) { return keep(getComp(o.method("get_gameObject").invoke(), G.Renderer)); }) });
    }
}
function compShow(c, on) {   // 0: the game's screen, 1: ours (the game's text stays as it is, it just isn't drawn), 2: the game's text on our wallpaper
    if (c.on === on) return;
    c.on = on;
    c.game.forEach(function (r) { if (alive(r)) r.method("set_forceRenderingOff").invoke(on === 1); });
    setActive(c.skin, on > 0);
    if (on === 2) [c.skin.list, c.skin.tip, c.skin.edge, c.skin.bar, c.skin.body, c.skin.board].forEach(function (o) { if (o) setActive(o, false); });
}
function compRestore() {
    comp.own = false; comp.on = false; comp.keys = []; comp.game = null;
    if (comp.hook) { Interceptor.revert(comp.hook); comp.hook = null; }
    comp.terms = comp.terms.filter(function (c) { return alive(c.term); });
    comp.terms.forEach(function (c) { if (c.skin) { compShow(c, 0); tagKill(c.skin); } });
    compCasesOff();
    if (comp.tint) { destroyNow(comp.tint); comp.tint = null; comp.tintKey = ""; }
    comp.terms = []; comp.scenes = -1; comp.scanAt = 0; comp.st = -1; comp.page = -1; comp.i = comp.shapes = null; comp.noTint = false;
}
function compGone(o) { return o.handle.add(comp.ptr).readPointer().isNull(); }   // same as alive(), without asking the game
// the game's page number, or -1 while it shows a screen of its own. Only memory reads: this runs 4 times a second
function compPeek() {
    if (!comp.i || compGone(comp.i)) {
        comp.ptr = G.UObject.field("m_CachedPtr").offset;
        var i = comp.i = compInst(), at = function (n) { return i.class.field(n).offset; };
        if (!i) return null;
        comp.off = { st: at("currentComputerState"), init: at("initialized"), lim: at("limitOnlineScreens"), text: at("screenText"), fail: cs().class("GorillaNetworking.GorillaText").field("failedState").offset };
    }
    var h = comp.i.handle, o = comp.off;
    if (!h.add(o.init).readU8()) return null;
    var text = h.add(o.text).readPointer();
    return { st: h.add(o.st).readS32(), ok: !h.add(o.lim).readU8() && !text.isNull() && !text.add(o.fail).readU8() };
}
function computerStep(dt, now) {
    if (!p.compOn) { if (comp.on) compRestore(); return; }
    compSlide(dt);
    if (comp.game) safe("computer game", function () { cgStep(dt, now); });
    if (comp.tint && p.compCase === "Rainbow" && now - comp.tintAt > 50) compTint(now);
    var job = comp.terms.filter(function (c) { return c.skin && c.skin.steps.length; })[0];
    if (job) { compBuild(job); comp.at = comp.drawn = 0; return; }
    if (!comp.keys.length && now - comp.at < 250) return;
    comp.at = now;
    var see = compPeek();
    if (!see) return;
    comp.on = true;
    var i = comp.i, keys = comp.keys, was = comp.page;
    comp.keys = [];
    if (!comp.shown.length) comp.shown = compShown(i);
    // the game's own start screen redraws an animation all the time, so it waits on the room page under ours
    if (see.st === 0) { comp.page = -1; compGo(i, 5); }
    // the game's own list of games, after its secret code or when you leave one of them: ours has those too
    else if (see.st === 24 && comp.terms.some(function (c) { return c.on; })) compOpen(i, COMP_PAGES.map(function (c) { return c.n; }).indexOf("Games"));
    else if (see.st !== comp.st) { comp.game = null; comp.st = see.st; COMP_PAGES.forEach(function (c, j) { if (c.st === see.st && !c.own) comp.page = j; }); }
    // ban and update messages, name warnings and so on: the game's own screen. Snake and Banana Wars too, but on our wallpaper
    var ok = see.ok && COMP_PAGES.some(function (c) { return c.st === comp.st; }), show = ok ? 1 : see.ok && (comp.st === 20 || comp.st === 22) ? 2 : 0;
    if (ok && keys.length) { keys.forEach(function (k) { compKey(i, k); }); comp.pressed = now; comp.drawn = 0; }
    if (comp.page !== was) comp.drawn = 0;
    var then = compPeek();
    if (!then || then.st !== comp.st) { comp.at = 0; return; }   // that key opened one of those, look again next frame
    compFind(now);
    var head = myHead(), near = [];
    comp.terms = comp.terms.filter(function (c) {
        if (compGone(c.term)) { comp.scenes = -1; return false; }
        var d = len3(sub3(c.at, head)), close = ok && d < 8;
        if (ok && !job && !c.skin && !c.bad && d < 16 && c.term.method("get_isActiveAndEnabled").invoke()) { job = c; compBuild(c); }
        if (c.skin && !c.skin.steps.length) {
            var blank = c.skin.body.txt === null || (ok && c.on !== show);
            compShow(c, show);
            if (close || (ok && blank)) near.push(c.skin);
            if (blank) comp.drawn = 0;
        }
        if (close && !c.close) comp.drawn = 0;
        c.close = close;
        return true;
    });
    compHookOn(i);
    comp.own = ok && comp.terms.some(function (c) { return c.on === 1; });
    safe("computer case", function () { compCases(now); });
    // after a key things still come in from the server for a moment, else now and then is enough
    if (near.length && now - comp.drawn >= (now - comp.pressed < 3000 ? 400 : 4000)) { comp.drawn = now; var v = compView(i); near.forEach(function (s) { compDraw(s, v); }); }
}

// ---------------------------------------------------------------------------
// Leaderboards. The game keeps doing all the work: who's in which row, the buttons and their colours. Its text just isn't drawn, ours
// stands in the same place, and the buttons get another mesh and materials. One unit is the game's own on that board, rows are 14 apart.
// ---------------------------------------------------------------------------
var LB_LOOK = ["lbWall", "lbWallCol", "lbAccent", "lbEdge", "lbFont", "lbSize", "lbNameCol", "lbNameCustom", "lbRows", "lbBtn", "lbBtnOff", "lbBtnOn", "lbBtnText", "lbStatus", "lbPlat", "lbFps", "lbDist", "lbCode", "lbHost"];
// left, right, bottom, top of the screen, measured on each board of the map
var LB_SCREENS = [["/Forest/", -121.7, 82.2, -136.5, 67.5], ["/GMM/", -127.1, 82.1, -132.2, 77.1], ["/VirtualStump", -131.3, 103.5, -153.2, 74.5], ["SelectLobby", -123.7, 86, -125.5, 74], ["/MonkeBlocks", -126.6, 79.5, -116.9, 79.1], ["", -121.7, 82.1, -132, 67.5]];
// what the game writes on its buttons: where that button is, our word, our letter
var LB_WORDS = { "MUTE": [6.6, "MUTE", "M"], "REPORT": [47.5, "REPORT", "R"], "HATE SPEECH": [32.5, "HATE", "H"], "TOXICITY": [47.5, "TOXIC", "T"], "CHEATING": [62.1, "CHEAT", "C"], "CANCEL": [76.9, "CANCEL", "X"] };
var LB_BTNS = ["muteButton", "reportButton", "hateSpeechButton", "toxicityButton", "cheatingButton", "cancelButton", "muteForRoomButton", "kickButton", "banButton", "confirmRoomControlButton", "cancelRoomControlButton"];
var LB_MATS = ["offMaterial", "onMaterial", "autoOnMaterial"];
var lb = { list: [], at: 0, scanAt: 0, look: null, font: null, em: 0, fonts: {}, mats: null, cap: null, shape: null, off: null };

function lbHide(o) { if (o && !o.isNull()) { keep(o); opt(function () { o.method("set_hideFlags").invoke(32); }, 0); } return o; }   // Unity frees what only we hold
function lbFontLoad(name) {
    var C = Il2Cpp.domain.assembly("Unity.TextMeshPro").image.class("TMPro.TMP_FontAsset"), path = LB_FONTS[name], abc = "";
    for (var i = 32; i < 127; i++) abc += String.fromCharCode(i);
    var ways = [function () { return C.method("CreateFontAsset", 7).invoke(Il2Cpp.string(path), 0, 64, 6, 4165, 1024, 1024); },   // 4165 = SDFAA
        function () {
            var F = Il2Cpp.domain.assembly("UnityEngine.TextRenderingModule").image.class("UnityEngine.Font"), f = F.alloc();
            f.method(".ctor", 1).invoke(Il2Cpp.string(path));
            return C.method("CreateFontAsset", 8).invoke(lbHide(f), 64, 6, 4165, 1024, 1024, 1, true);
        }];
    for (var w = 0; w < ways.length; w++) {
        try {
            var a = ways[w]();
            if (!alive(a)) continue;
            lbHide(a); lbHide(a.method("get_material").invoke()); lbHide(a.method("get_atlasTexture").invoke());
            pickM(a, C, "TryAddCharacters", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(abc), false);
            if (Number(a.method("get_characterTable").invoke().method("get_Count").invoke()) > 60) return a;
        } catch (e) { log("board font " + name + ", way " + (w + 1) + ": " + e); }
    }
    notify("The " + name + " font doesn't work here, using the game's", 4, "warn", "Leaderboards");
    return null;
}
function lbFont(b) {
    if (lb.font) return;
    if (p.lbFont !== "Game" && lb.fonts[p.lbFont] === undefined) lb.fonts[p.lbFont] = lbFontLoad(p.lbFont);
    var own = lb.fonts[p.lbFont] || null;
    lb.font = own || keep(b.text.method("get_font").invoke());
    lb.gap = own ? 0 : Number(b.text.method("get_characterSpacing").invoke());
    var i = lb.font.field("m_FaceInfo").value, n = function (k) { return Number(i.field(k).value); };
    lb.em = n("m_PointSize") * 10 / ((n("m_CapLine") || n("m_AscentLine") * 0.7) * (n("m_Scale") || 1));   // the font size where a capital letter is one unit tall, so every font comes out equally big
}
// one block of text: x and the middle of its first line, how tall a capital letter is, and how wide it may get
function lbText(b, name, center, x, y, z, cap, max, txt) {
    var f = b.front, o = f.txt[name];
    if (!o) {
        if (!txt) return;
        var go = newGO("vrfrida board text"), tmp = addComp(go, tmpClass());   // the text brings its own transform, one taken before it is dead
        o = f.txt[name] = { go: go, tmp: keep(tmp), t: keep(tmp.method("get_rectTransform").invoke()), key: "" };
        keep(go);
        o.t.method("SetParent", 2).invoke(f.t, false);
        o.t.method("set_pivot").invoke([center ? 0.5 : 0, 0.5]); o.t.method("set_sizeDelta").invoke([200, 10]);
        tmp.method("set_enableWordWrapping").invoke(false);
        tmp.method("set_alignment").invoke(center ? 2050 : 2049);   // the first line stands on the middle of the box, whatever the font
    }
    var key = [lb.n, x, y, cap, max, txt].join("|");
    if (o.key === key) return;
    o.key = key;
    if (o.font !== lb.n) { o.font = lb.n; o.tmp.method("set_font").invoke(lb.font); o.tmp.method("set_characterSpacing").invoke(lb.gap); }
    o.tmp.method("set_fontSize").invoke(lb.em * cap);
    o.tmp.method("set_text").invoke(Il2Cpp.string(txt));
    var w = txt ? Number(o.tmp.method("get_preferredWidth").invoke()) : 0;
    if (w > max) { cap *= max / w; o.tmp.method("set_fontSize").invoke(lb.em * cap); }
    o.t.method("set_localPosition").invoke([x, y - cap / 2, z]);
}
function lbMesh(mesh, v, idx, col) {   // points, triangles, a colour per point
    var put = function (klass, n, list) { var a = Il2Cpp.array(klass, list.length / n); a.elements.handle.writeByteArray(new Float32Array(list).buffer); return a; }, flat = function (l) { return Array.prototype.concat.apply([], l); };
    mesh.method("Clear", 0).invoke();
    if (!v.length) return;
    mesh.method("set_vertices").invoke(put(G.Vector3, 3, flat(v)));
    mesh.method("set_colors").invoke(put(core().class("UnityEngine.Color"), 4, flat(col)));
    var t = Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), idx.length);
    t.elements.handle.writeByteArray(new Int32Array(idx).buffer);
    mesh.method("set_triangles").invoke(t);
    mesh.method("RecalculateBounds", 0).invoke();
}
// a key cap as big as the game's cube: a flat front, a slope lit from above and darker sides. The front looks at -z
function lbCap(shape) {
    var s = LB_SHAPES[shape], pts = [], v = [], idx = [], col = [];
    if (Array.isArray(s)) pts = roundPts(s[0], s[1], s[2]);
    else for (var i = 0; i < 48; i++) { var a = Math.PI / 2 - i * Math.PI / 24, r = s(a); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    var n = pts.length, ring = function (k, z, shade) { pts.forEach(function (q) { var c = shade(q[1] * 2); v.push([q[0] * k, q[1] * k, z]); col.push([c, c, c, 1]); }); };
    var front = function (y) { return 0.93 + 0.05 * y; }, slope = function (y) { return 0.76 + 0.24 * y; }, side = function (y) { return 0.5 + 0.12 * y; };
    ring(0.86, -0.5, front); ring(0.86, -0.5, slope); ring(1, -0.42, slope); ring(1, -0.42, side); ring(1, 0.05, side);
    v.push([0, 0, -0.5]); col.push([0.93, 0.93, 0.93, 1]);
    for (var j = 0; j < n; j++) {
        var k = (j + 1) % n;
        idx.push(5 * n, j, k);
        [1, 3].forEach(function (q) { idx.push(q * n + j, (q + 1) * n + j, (q + 1) * n + k, q * n + j, (q + 1) * n + k, q * n + k); });
    }
    return { v: v, i: idx, c: col };
}
function lbButtonLook() {
    if (p.lbBtn === "Original") return;
    if (!lb.mats) {
        lb.mats = LB_MATS.map(function () { var m = lbHide(overlayMat([1, 1, 1, 1], true)); m.method("set_renderQueue").invoke(2450); return m; });
        lb.cap = lbHide(core().class("UnityEngine.Mesh").new());
    }
    var a = p.lbBtnOff.slice(0, 3), c = p.lbBtnOn.slice(0, 3);
    [a, c, a.map(function (n, j) { return (n + c[j]) / 2; })].forEach(function (q, j) { lb.mats[j].method("set_color").invoke(q.concat(1)); });   // auto mute is halfway
    if (lb.shape !== p.lbBtn) { lb.shape = p.lbBtn; var g = lbCap(p.lbBtn); lbMesh(lb.cap, g.v, g.i, g.c); }
}
function lbButtonPaint(q, mats) { getComp(q.method("get_gameObject").invoke(), G.Renderer).method("set_sharedMaterial").invoke(mats[q.field("isOn").value ? 1 : q.field("isAutoOn").value ? 2 : 0]); }
function lbButtons(L) {   // gives one row's buttons our shape. The game picks the material itself, so on and off keep working
    if (L.was || p.lbBtn === "Original") return;
    L.was = [];
    var B = cs().class("GorillaPlayerLineButton"), F = core().class("UnityEngine.MeshFilter");
    LB_BTNS.forEach(function (n) {
        var q = L.o.field(n).value;
        if (!alive(q)) return;
        if (q.class.name === "GameObject") q = getComp(q, B);
        var mf = q && getComp(q.method("get_gameObject").invoke(), F);
        if (!mf) return;
        L.was.push({ q: keep(q), mf: keep(mf), mesh: lbHide(mf.method("get_sharedMesh").invoke()), mats: LB_MATS.map(function (m) { return lbHide(q.field(m).value); }) });
        mf.method("set_sharedMesh").invoke(lb.cap);
        LB_MATS.forEach(function (m, j) { q.field(m).value = lb.mats[j]; });
        lbButtonPaint(q, lb.mats);
    });
}
function lbButtonsBack(b) {
    b.lines.forEach(function (L) {
        (L.was || []).forEach(function (w) {
            if (!alive(w.q)) return;
            w.mf.method("set_sharedMesh").invoke(w.mesh);
            LB_MATS.forEach(function (m, j) { w.q.field(m).value = w.mats[j]; });
            lbButtonPaint(w.q, w.mats);
        });
        L.was = null;
    });
}

function lbFind() {   // the game keeps a list of the boards that are switched on
    var list = cs().class("GorillaScoreboardTotalUpdater").field("allScoreboards").value, n = list && !list.isNull() ? Number(list.method("get_Count").invoke()) : 0, seen = {};
    for (var i = 0; i < n; i++) {
        var o = list.method("get_Item").invoke(i), key = o.handle.toString();
        seen[key] = 1;
        if (lb.list.some(function (b) { return b.key === key; })) continue;
        var path = "", t = tr(o);
        for (var u = t; u && !u.isNull(); u = u.method("get_parent").invoke()) path = "/" + str(u.method("get_name").invoke()) + path;
        var text = o.field("boardText").value, btn = o.field("buttonText").value, rows = o.field("linesParent").value;
        if (path.indexOf("/MetaReporting/") >= 0 || !alive(text) || !alive(btn) || !alive(rows)) { lb.list.push({ key: key, o: keep(o), bad: true }); continue; }
        lb.off = lb.off || text.class.field("m_text").offset;
        lb.list.push({ key: key, o: keep(o), t: keep(t), left: keep(tr(o.field("leftPanel").value)), rowsT: keep(tr(rows)), text: keep(text), btn: keep(btn), at: pos3(text), d: 1e9, live: false, lines: null, job: null, next: 0,
            game: [text, btn].map(function (q) { return keep(getComp(q.method("get_gameObject").invoke(), G.Renderer)); }), swatches: opt(function () { return keep(getComp(rows, Il2Cpp.domain.assembly("UnityEngine.UIModule").image.class("UnityEngine.Canvas"))); }, null),
            screen: LB_SCREENS.filter(function (q) { return path.indexOf(q[0]) >= 0; })[0] });
    }
    lb.list = lb.list.filter(function (b) { b.on = !!seen[b.key]; if (!lbGone(b)) return true; undo(function () { lbOff(b); }); return false; });
}
function lbGone(b) { return [b.o, b.text].some(function (o) { return o && o.handle.add(lb.ptr || (lb.ptr = G.UObject.field("m_CachedPtr").offset)).readPointer().isNull(); }); }   // same as alive(), without asking the game
function lbRoot(parent) {
    var go = newGO("vrfrida board"), o = { go: go, t: keep(go) && keep(tr(go)), txt: {} };
    o.t.method("SetParent", 2).invoke(parent, false);
    o.t.method("set_localPosition").invoke([0, 0, -0.5]);   // just in front of the game's screen
    return o;
}
function lbShow(b, on) {   // forceRenderingOff stays off when the game switches its text on again
    b.game.forEach(function (r, i) { if (alive(r)) r.method("set_forceRenderingOff").invoke(on && (!i || b.known)); });
    if (alive(b.swatches)) b.swatches.method("set_enabled").invoke(!on);
}
function lbPlate(b) {
    var q = b.screen, w = q[2] - q[1] + 2, h = q[4] - q[3] + 2, x = (q[1] + q[2]) / 2, y = (q[3] + q[4]) / 2, f = b.back, c = p.lbWallCol.slice(0, 3);
    if (p.lbWall !== "Original") compFade(f, x, y, w, h, p.lbWall === "Custom" ? [c, c.map(function (n) { return n * 0.4; })] : COMP_WALLS[p.lbWall] || COMP_WALLS.Night);
    if (f.plate) setActive(f.plate, p.lbWall !== "Original");
    if (p.lbEdge) compBox(f, "edge", 1, x, y, w - 7, h - 7, 7, p.lbAccent.slice(0, 3).concat(0.85), 0.9);
    if (f.edge) setActive(f.edge, p.lbEdge);
}
function lbBuild(b) {
    b.back = lbRoot(b.t); b.front = lbRoot(b.left);
    b.lines = [];
    var l = b.o.field("lines").value, n = Number(l.method("get_Count").invoke());
    for (var i = 0; i < n; i++) b.lines.push({ o: keep(l.method("get_Item").invoke(i)), was: null });
    b.paint = true;
}
function lbPtr(o) { return o.handle.add(lb.off).readPointer(); }
function lbPlain(t) { return t.replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim(); }
// reads what the game wrote: the last lines are the players, in the order of the rows that are switched on
function lbStart(b) {
    var P = lbPtr(b.text), Q = lbPtr(b.btn), all = modText(P, 8192).split("\n"), btn = modText(Q, 8192).split("\n"), on = [];
    b.P = P.toString(); b.Q = Q.toString(); b.redo = false;
    b.lines.forEach(function (L, i) { if (L.o.method("IsLineActive").invoke() && L.o.method("IsPlayerInRoom").invoke()) on.push(i); });
    var names = all.slice(all.length === on.length + 2 ? 2 : -on.length), s = X(b.rowsT.method("get_localScale").invoke()), at = X(b.rowsT.method("get_localPosition").invoke());
    b.job = { i: 0, head: lbPlain(all[0] || ""), sy: s[1], y: at[1], mgr: tagManager(), ctx: espCtx(), rows: on.map(function (i, k) {
        return { i: i, name: lbPlain(names[k] || ""), words: (btn[k] || "").split(/ {2,}/).map(lbPlain).filter(Boolean) };
    }) };
}
function lbReadable(c) { var l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, f = l < 0.42 ? (0.42 - l) / (1 - l) : 0; return c.map(function (n) { return n + (1 - n) * f; }); }   // dark red and brown names, lighter
function lbRow(b, r) {
    var L = b.lines[r.i], net = L.o.field("linePlayer").value, rig = L.o.field("playerVRRig").value, bits = [];
    lbButtons(L);
    r.col = r.card = [1, 1, 1]; r.bits = bits;
    if (!alive(rig) || !net || net.isNull()) return;
    var inf = b.job.mgr ? isInfected(b.job.mgr, net) : false, role = modeRole(rig, b.job.ctx), me = rig.handle.equals(G.localRig.handle);
    r.col = lbReadable(tagCol(p.lbNameCol, p.lbNameCustom, rig, inf, role));
    r.card = tagCol(p.lbStatus && (role || inf) ? "Status" : "Their Colour", null, rig, inf, role);   // the colour square showed lava too
    if (p.lbStatus && (role || inf)) bits.push("<color=" + hex(role ? role.col : [1, 0.4, 0.4]) + ">" + (role ? role.txt : "TAGGED") + "</color>");
    if (p.lbPlat) { var f = netPlat(net); if (f !== "?") bits.push(f.toUpperCase()); }
    if (p.lbHost && opt(function () { return !!net.method("get_IsMasterClient").invoke(); }, false)) bits.push("HOST");
    if (p.lbFps && !me) bits.push(rigFps(rig) + " FPS");
    if (p.lbDist && !me) bits.push(Math.round(len3(sub3(rigPos(rig), myHead()))) + "M");
    if (p.lbCode) bits.push(opt(function () { var c = rig.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Math.round(Number(c.field(k).value) * 9); }).join(" "); }, "?"));
}
function lbDraw(b) {
    var J = b.job, f = b.front, pitch = 14 * J.sy, y = function (i) { return J.y + J.sy * (35 - 14 * i); }, size = p.lbSize / 100, cap = Math.min(7.2 * size, pitch * 0.62), last = -1;
    var none = { name: "", col: [1, 1, 1], bits: [] }, by = {}; J.rows.forEach(function (r) { by[r.i] = r; last = Math.max(last, r.i); });
    var each = function (fn) { var out = []; for (var i = 0; i <= last; i++) out.push(fn(by[i] || none)); return out; }, high = function (n) { return "<line-height=" + Math.round(n * 100) / 10 + ">"; };   // ten of its units are one of ours
    var info = p.lbStatus || p.lbPlat || p.lbFps || p.lbDist || p.lbCode || p.lbHost, acc = "<color=" + hex(p.lbAccent) + ">", words = p.lbBtnText === "Words";
    var title = function (x, t) { return "<pos=" + Math.round((x + 110 - t.length * 2.1) * 10) + ">" + t; };
    lbText(b, "head", false, -110, 58, 0, 6.2 * size, 181, high(11.5) + acc + J.head.replace(/ {2,}/g, "  ") + "</color>\n<color=#a6aac0><size=75%>PLAYER" + (info ? title(-32, "INFO") : "") + (words ? "" : title(6.6, "MUTE") + title(47.5, "REPORT")) + "</size></color>");
    lbText(b, "names", false, -109, y(0), 0, cap, info ? 63 : 87, high(pitch) + each(function (r) { return "<color=" + hex(r.col) + ">" + r.name + "</color>"; }).join("\n"));
    // the info goes where the colour square was: one line per player, or two small ones
    var two = J.rows.some(function (r) { return r.bits.length > 1; }), step = two ? pitch * 0.44 : pitch;
    var small = function (l) { var t = l.join(" "), n = lbPlain(t).length; return n > 7 ? "<size=" + Math.round(700 / n) + "%>" + t + "</size>" : t; };   // only a long line gets smaller
    lbText(b, "info", true, -31, y(0) + (two ? step / 2 : 0), 0, Math.min((two ? 4 : 4.6) * size, step * 0.66), 24, info ? "<color=#d5d8ea>" + each(function (r) {
        if (!two) return high(pitch) + small(r.bits);
        var n = Math.ceil(r.bits.length / 2), a = small(r.bits.slice(0, n));
        if (r.bits.length === 1) a = "<voffset=" + Math.round(step * -50) / 10 + ">" + a + "</voffset>";   // alone in its row: in the middle
        return high(step) + a + "\n" + high(pitch - step) + small(r.bits.slice(n));
    }).join("\n") : "");
    lbRows(b, J, pitch, y);
    // the words on the buttons, one block for each column of them
    var known = J.rows.every(function (r) { return r.words.every(function (w) { return LB_WORDS[w]; }); }), c = p.lbBtnOff, ink = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 0.5 ? "<color=#17131f>" : "<color=#ffffff>", cols = {};
    J.rows.forEach(function (r) { r.words.forEach(function (w) { if (known && p.lbBtnText !== "None") (cols[LB_WORDS[w][0]] = cols[LB_WORDS[w][0]] || {})[r.i] = LB_WORDS[w][words ? 1 : 2]; }); });
    Object.keys(LB_WORDS).forEach(function (w) {
        var x = LB_WORDS[w][0], q = cols[x];
        lbText(b, "b" + x, true, x, y(0), -5.9, Math.min(words ? 2.6 : 5.4, pitch * 0.4), 10.4, q ? high(pitch) + ink + each(function (r) { return q[r.i] || ""; }).join("\n") : "");
    });
    b.known = known;
    if (alive(b.game[1])) b.game[1].method("set_forceRenderingOff").invoke(known);   // room controls have words of their own, those stay the game's
}
function lbRows(b, J, pitch, y) {
    var s = p.lbRows, v = [], idx = [], col = [], f = b.front, h = pitch * 0.88;
    var add = function (x, yy, w, hh, r, c) { var g = tagGeo(w, hh, r, 0), n = v.length; g.v.forEach(function (q) { v.push([q[0] + x, q[1] + yy, 0]); col.push(c); }); g.i.forEach(function (i) { idx.push(n + i); }); };
    J.rows.forEach(function (r) {
        if (s.indexOf("Cards") === 0) add(-19.5, y(r.i), 191, h, h * 0.28, r.card.concat(0.17));
        if (s === "Stripes" && r.i % 2 === 0) add(-19.5, y(r.i), 191, pitch, 1, [1, 1, 1, 0.08]);
        if (s.indexOf("Bars") >= 0) add(-112, y(r.i), 1.9, h * 0.62, 0.95, r.card.concat(1));
    });
    var key = JSON.stringify([v.length, J.sy, J.y, J.rows.map(function (r) { return [r.i, r.card.map(function (n) { return n.toFixed(2); })]; }), s]);
    if (b.rowsKey === key) return;
    b.rowsKey = key;
    var o = tagPart(f, "rows", 0);
    if (!b.rowsUp) { b.rowsUp = true; o.t.method("set_localPosition").invoke([0, 0, 0]); opt(function () { setMatInt(o.mat, core().class("UnityEngine.Material"), "_ZTest", 4); }, 0); o.mat.method("set_renderQueue").invoke(2985); }
    lbMesh(o.mesh, v, idx, col);
}
function lbOff(b) {   // the game's board as it was
    if (!b.back) return;
    var there = alive(b.o);
    if (there) { undo(function () { lbButtonsBack(b); }); undo(function () { lbShow(b, false); }); }
    [b.back, b.front].forEach(function (f) { if (!f) return; for (var k in f.txt) destroyNow(f.txt[k].go); tagKill(f); });
    b.back = b.front = null; b.shown = false; b.rowsKey = ""; b.rowsUp = false; b.job = null;
}
function lbClear() {
    lb.list.forEach(lbOff);
    lb.list = []; lb.look = null; lb.at = lb.scanAt = 0;
}
// one small piece of work, true when there was one
function lbWork(b, now) {
    if (!b.on || b.bad || b.d > 60 || lbGone(b)) return false;
    try {
        if (!b.back) { lbBuild(b); return true; }
        if (b.paint) { b.paint = false; lbPlate(b); if (p.lbBtn === "Original") lbButtonsBack(b); return true; }
        if (b.job) {
            if (b.job.i < b.job.rows.length) { lbRow(b, b.job.rows[b.job.i++]); return true; }
            lbFont(b); lbDraw(b); b.job = null; b.next = now + 500;
            if (!b.shown) { b.shown = true; lbShow(b, true); }
            return true;
        }
        if (!b.live) return false;
        // new text from the game right away, colours and fps twice a second when you're close enough to read them
        if (!b.redo && lbPtr(b.text).toString() === b.P && lbPtr(b.btn).toString() === b.Q && (b.d > 12 || now < b.next)) return false;
        lbStart(b);
    } catch (e) { b.bad = true; log("leaderboard: the game's own stays: " + e); undo(function () { lbOff(b); }); }
    return true;
}
function boardsStep(now) {
    if (!p.lbOn) { if (lb.list.length) lbClear(); return; }
    if (now >= lb.at) {
        lb.at = now + 250;
        var look = LB_LOOK.map(function (k) { return String(p[k]); }).join("|");
        if (look !== lb.look) { lb.look = look; lb.font = null; lb.n = (lb.n || 0) + 1; lbButtonLook(); lb.list.forEach(function (b) { b.paint = b.redo = true; }); }
        if (now >= lb.scanAt) { lb.scanAt = now + 1000; lbFind(); }
        var head = myHead();
        lb.list.forEach(function (b) {
            if (b.bad || !b.on || lbGone(b)) return;
            b.d = len3(sub3(b.at, head));
            var live = !!b.text.method("get_enabled").invoke();   // off while you're in no room
            if (b.front) setActive(b.front, live);
            if (live && !b.live) b.redo = true;
            b.live = live;
        });
    }
    for (var i = 0; i < lb.list.length; i++) if (lbWork(lb.list[i], now)) return;
}

// ---------------------------------------------------------------------------
// Modded lobbies, the same ones Utilla makes on PC. A lobby is called "map;queue;mode;..." and the game only finds lobbies with
// exactly the name it looks for, so "MODDED_" in front of the mode keeps modded players among themselves. The game itself has to
// keep reading the plain mode, or it wouldn't know what to play. Both sides only change what goes into the game's function.
// ---------------------------------------------------------------------------
var mod = { hooks: [], str: {}, modes: {}, at: 0, room: null, failed: false };
function modStr(t) { return (mod.str[t] || (mod.str[t] = keep(Il2Cpp.string(t)))).handle; }
function modText(s, max) { var n = s.isNull() ? 0 : s.add(0x10).readS32(); return n > 0 && n < (max || 512) ? s.add(0x14).readUtf16String(n) : ""; }
function modName(mode) {   // what a mode is called in a modded lobby, null = leave it alone (ranked, or already done)
    if (!mode || mode === "InfectionCompetitive" || mode.indexOf("MODDED_") === 0) return null;
    var want = MOD_MODES[p.modMode];
    return "MODDED_" + (want && mod.modes[want] ? want : mode);
}
function modPlain(name) { var i = name.indexOf(";MODDED_"); return i < 0 ? null : name.slice(0, i + 1) + name.slice(i + 8); }
function modHookOn() {
    if (mod.hooks.length || mod.failed) return;
    try {
        var S = cs().class("GorillaGameModes.GameModeString"), at = S.field("gameType").offset;
        var once = function (fn) { return function (args) { try { fn(args); } catch (e) { if (!seenErr.modded) { seenErr.modded = String(e); log("modded lobbies: " + e); } } }; };
        mod.hooks.push(Interceptor.attach(S.method("GameTypeFromPropertyString").virtualAddress, { onEnter: once(function (args) {
            var t = modPlain(modText(args[0]));
            if (t) args[0] = modStr(t);
        }) }));
        mod.hooks.push(Interceptor.attach(S.method("ToString").virtualAddress, { onEnter: once(function (args) {
            var t = p.modded && modName(modText(args[0].add(at).readPointer()));
            if (t) args[0].add(at).writePointer(modStr(t));
        }) }));
    } catch (e) {
        modHookOff(); mod.failed = true;
        log("modded lobbies unavailable: " + e);
        notify("Modded lobbies don't work in this game version", 5, "warn", "Modded lobbies");
    }
}
function modModes() {   // which of them this game version really has. The game fills its list while the map loads
    if (mod.modes.Infection) return;
    var keys = cs().class("GorillaGameModes.GameMode").field("gameModeKeyByName").value;
    if (keys && !keys.isNull()) for (var k in MOD_MODES) if (MOD_MODES[k]) mod.modes[MOD_MODES[k]] = !!keys.method("ContainsKey").invoke(Il2Cpp.string(MOD_MODES[k]));
}
function modHookOff() { mod.hooks.forEach(function (h) { h.detach(); }); mod.hooks = []; }
// true = you're in a modded lobby, false = a normal one, null = in none
function modRoom() {
    var ns = netSys();
    return ns.method("get_InRoom").invoke() ? cstr(ns.method("get_GameModeString").invoke()).indexOf(";MODDED_") >= 0 : null;
}
function moddedStep(now) {
    if (!p.modded) { mod.room = null; return; }   // the hooks stay: a modded lobby you're still in has to keep its mode
    modHookOn();
    if (now - mod.at < 1000) return;
    mod.at = now;
    modModes();
    var room = modRoom(), was = mod.room;
    mod.room = room;
    if (room === was || room === null) return;
    if (room) notify("You're in a modded lobby", 4, "success", "Modded lobbies");
    else notify("This lobby isn't modded. Join Modded Lobby finds one", 5, "info", "Modded lobbies");
}
function joinModded() {
    p.modded = true;
    modHookOn();
    if (mod.failed) return;
    modModes();
    if (p.noJoinTrig) { notify("Turn off " + defOf("noJoinTrig").label + " first", 4, "warn", "Modded lobbies"); return; }
    var t = pnc().field("currentJoinTrigger").value;
    if (!alive(t)) { notify("Walk to a map, that joins a modded lobby there", 5, "info", "Modded lobbies"); return; }
    // the game calls it itself a moment later: hooks don't run inside calls made from here
    t.method("Invoke", 2).invoke(Il2Cpp.string("OnBoxTriggered"), 0.1);
    notify("Looking for a modded lobby", 3, "info", "Modded lobbies");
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

// ---- other menu users in the lobby: asked on the menu's own server, nothing of it goes through the game's network. the
// server only tells you about players who have you in their lobby too and who said yes to being shown ----
var HERE_URL = "https://menu-chat.lcskidgtag.workers.dev/v1/here";
var here = { at: 0, got: 0, room: "", me: "", n: "", tags: {}, on: {}, told: {}, look: 0, next: 0, again: 0, fails: 0, req: null, sent: 0, due: 0, shown: null };
function hereTag(room, uid) { return Checksum.compute("sha256", "menu|" + room + "|" + uid).slice(0, 32); }
function hereLeave() { here.room = here.me = here.n = ""; here.tags = {}; here.on = {}; here.told = {}; here.again = here.got = 0; }
function hereSend(see) {
    var q = { me: here.me, at: Date.now() };
    here.sent = q.at; here.shown = !!p.menuHere;
    q.req = anyClass("UnityEngine.Networking.UnityWebRequest").method("Post").overload("System.String", "System.String", "System.String")
        .invoke(Il2Cpp.string(HERE_URL + (p.menuHere ? "" : "/look")), Il2Cpp.string(JSON.stringify({ me: here.me, see: see, n: here.n })), Il2Cpp.string("application/json"));
    q.pin = gcHold(q.req); here.req = q;
    q.req.method("set_timeout").invoke(12);
    q.req.method("SendWebRequest").invoke();
}
function hereDrop() { var q = here.req; here.req = null; if (q) { undo(function () { q.req.method("Dispose").invoke(); }); gcFree(q.pin); } }
function hereGot(now) {
    var q = here.req, code = 0, r = null;
    if (!q.req.method("get_isDone").invoke() && now - q.at < 20000) return;
    try {
        code = Number(q.req.method("get_responseCode").invoke());
        if (code === 200) r = JSON.parse(cstr(q.req.method("get_downloadHandler").invoke().method("get_text").invoke()));
    } catch (e) { log("menu users, answer: " + e); }
    hereDrop();
    if (q.me !== here.me) return;   // left that lobby, or turned it off
    if (!r || !r.ok || !Array.isArray(r.with)) {
        here.next = now + Math.min(600000, 60000 << here.fails); if (here.fails < 4) here.fails++;
        if (here.fails === 1) log("menu users: no answer from the server (" + code + ")" + (code === 409 ? ", someone else is signed in as you in this lobby" : ""));
        return;
    }
    here.fails = 0; here.n = String(r.n); here.on = {};
    var fresh = [];
    for (var a in here.tags) if (r.with.indexOf(here.tags[a]) >= 0) { here.on[a] = true; if (!here.told[a]) { here.told[a] = true; fresh.push(actorName(Number(a)).replace(/[<>]/g, "")); } }
    if (!here.got) log("menu users: asked, " + hereCount());
    here.got = now;
    if (!fresh.length) return;
    log("menu users: " + fresh.join(", "));
    if (p.menuPop) notify(fresh.join(", "), 5, "success", fresh.length > 1 ? "They have the menu too" : "Has the menu too");
}
function hereCount() { return Object.keys(here.on).length + " of " + Math.max(0, Object.keys(here.tags).length - 1) + " others in this lobby have it on"; }
function hereState(now) { return !p.menuSee ? "off" : !here.room ? "not in a lobby" : here.fails ? "no answer from the server, trying again" : here.got ? hereCount() + ", asked " + Math.round((now - here.got) / 1000) + " s ago" + (p.menuHere ? "" : " (they don't see you)") : "asking..."; }
function hereAsk(ui) {   // once: being seen is their own choice, seeing others isn't a question
    if (!p.menuSee || p.menuAsked || !ui.confirm) return;
    p.menuAsked = true;
    if (!p.menuHere) ui.confirm("Show other menu users that you use the menu?", ["They get a V logo on you, like the one you see on them.", "Only people with the menu can see it, never normal players.", "You can change it later: Show Me To Menu Users."], "Show me", function () { p.menuHere = true; }, "Stay hidden");
}
function hereStep(now) {
    if (now - here.at < 250) return;
    here.at = now;
    if (here.req) hereGot(now);
    if (!p.menuSee) { if (here.me && !here.req) { if (here.n) hereSend([]); hereLeave(); } return; }   // an empty list = nobody gets told about you from now on
    var ns = netSys();
    if (!ns.method("get_InRoom").invoke()) { hereLeave(); return; }
    if (now < here.look) return;
    here.look = now + 1000;
    var room = cstr(ns.method("get_RoomName").invoke()), arr = ns.method("get_AllNetPlayers").invoke(), tags = {}, me = "", isNew = false;
    if (room !== here.room) { hereLeave(); here.room = room; here.next = now + 3000; here.again = now + 20000; here.due = now + 30000; }   // twice: the others need a moment to have you in their list
    for (var i = 0; i < arr.length; i++) {
        var np = arr.get(i), a = np && !np.isNull() ? actorOf(np) : -1, uid = "";
        if (a < 0) continue;
        if (!here.tags[a]) { uid = cstr(np.method("get_UserId").invoke()); if (!uid) continue; isNew = true; }
        tags[a] = here.tags[a] || hereTag(room, uid);
        if (np.method("get_IsLocal").invoke()) me = tags[a];
    }
    here.tags = tags;
    for (var k in here.told) if (!tags[k]) { delete here.told[k]; delete here.on[k]; }
    if (!me) return;
    here.me = me;
    if (isNew) {   // they need a few seconds to ask first. busy lobbies: four times a minute at most
        if (!here.again) here.due = now + 25000;
        here.again = Math.min(here.due, Math.max(here.again, now + 8000, here.sent + 15000));
    }
    if (here.n && here.shown !== !!p.menuHere) here.next = now;
    if (here.again && now >= here.again) { here.again = 0; if (!here.fails) here.next = now; }
    if (now < here.next || here.req) return;
    here.next = now + 120000;
    hereSend(Object.keys(tags).map(function (k) { return tags[k]; }).filter(function (t) { return t !== me; }).slice(0, 30));
}

// ---- mod checker: what mods leave behind on other players. everything here only reads ----
// property names mods set on their player so others can see them, collected from public mod checkers. name = keys, in lower case
// ---- made by Dumps/modlogos/make.py: menus and checkers, and one picture with a logo for each, in the same order ----
// Seralyth, ii's Stupid Menu, Shizuku and Console: their own icons (GPL-3.0 projects). symbols on the others: Material Symbols, Apache 2.0
var MC_MENUS = {
    "Obsidian": ["obsidianmc", "obsidian.lol"],
    "Genesis": ["genesis", "genesisv2"],
    "Orbit": ["orbit", "\u00f8\u0280\u0253\u0269\u01ad", "\u00f8rbit"],
    "Cronos": ["cronos"],
    "Untitled": ["untitled"],
    "Violet": ["violet on top", "violetpaiduser", "violetfree", "violetfreeuser"],
    "Asteroid Lite": ["asteroidlite", "asteroid lite"],
    "Void": ["void", "void_menu_open", "org.cubic.gorillatag.void"],
    "Colossal (CCM V2)": ["6xpyykmrcthkhfeufkygxv7xnxpoe2", "6p72ly3j85pau2g9mda6ib8px"],
    "Elux": ["elux"],
    "Oblivion": ["oblivionuser"],
    "Eyerock": ["eyerock reborn"],
    "ShibaGT Dark": ["dark", "shibagt dark"],
    "Hidden": ["hidden menu", "hidden"],
    "Resurgence": ["hgrehngio889584739_hugb"],
    "Elixir": ["elixir", "elixirmenu"],
    "Atlas": ["atlas", "atlasnetworkedconsent"],
    "Mist": ["mistuser"],
    "Explicit": ["explicit", "explicit menu"],
    "Malachi": ["y u lookin in here weirdo", "1y u lookin in here weirdo", "malachistemp"],
    "Seralyth": ["seralyth", "seralyth menu", "seralyth software"],
    "ii's Stupid Menu": ["goldentrophy", "iiadmin"],
    "Console": ["com.goldentrophy.gorillatag.console", "gorillatag.console", "devconsole", "debugconsole", "exec-safe", "safelua"],
    "Shizuku": ["shizukumodmenu"],
    "Vivid": ["vivid"],
    "Rexon": ["rexonpaid", "rexon"],
    "Galactic": ["usinggalacticmenu"],
    "Juul": ["juul_"],
    "R3": ["r3_menu"],
    "Pulsar": ["pulsarmenu"],
    "Euphoria": ["euphoric", "euphoria"],
    "CosmetX": ["cokecosmetics", "com.oxded.gorillatag.cosmetx", "cosmeticx"],
    "Envision": ["envision build transform flourish"],
    "Chqser": ["https://chqser.lol/"],
    "Shibex": ["shibex"],
    "Vanta": ["vantamenu"],
    "Nexus": ["nexussize"],
    "Phantom": ["phantom"],
    "Elysor": ["elysorpaid"],
    "Ghost Elite": ["ghosteliteuser"],
    "Evicted": ["evicteduser"],
    "Xyfer": ["xyferuser"] };
var MC_CHECKS = {
    "TooMuchInfo": ["github.com/zlothy29iq/toomuchinfo", "toomuchinfo"],
    "Who Is Cheating": ["cheese is gouda", "whoischeating"],
    "Who Is That Monke": ["whoisthatmonke version"],
    "Boy Do I Love Information": ["boy do i love information", "boydoiloveinformation public"],
    "GorillaInfo": ["gorillainfo", "com.duv14.gorillatag.gorillainfo"],
    "DTASLOI": ["dtasloi", "dtaoi"],
    "Thareon's Checker": ["thareonschecker"],
    "Blossom Checker": ["blossomchecker"],
    "Sentinel": ["femboychecker"],
    "That Utils Pad": ["thatutilspad", "thatutilspad free", "thatutilspadgui"],
    "Kitty Info": ["ki.gui", "kittygui", "kittyinfosync"],
    "MonkEye": ["monkster mod checker", "monksters mod checker", "monkeye mod checker"],
    "Simple Info": ["simpleinfo"],
    "Sakuraa Checker": ["za5fih", "lbjubzwl9", "jsqls2jevxzj6ei", "vjx0hkty", "lfae3j", "va7blsuhwvsqnkh", "wuc97wz67", "gw0ybcndar", "sakuraacheck"] };
var MC_COLS = 8, MC_ROWS = 7, MC_SHEET = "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";
// ---- end of make.py's part ----
var MC_MODS = { "Gorilla Shirts": ["gorillashirts", "shirtproperties", "gs", "shirtversion", "gorillashirtsfeb26"], "Gorilla Trials": ["gtrials"], Pronouns: ["gpronouns"], "Gorilla Faces": ["gfaces"], BananaOS: ["bananaos"], "FPS Nametags": ["fps-nametags for zlothy"],
    "Info Watch": ["infowatch"], MonkePhone: ["monkephone", "mp25"], "Holdable Pad": ["hp_left"], Grate: ["grateversion"], Bark: ["barkversion", "bark"], "Monke Smartphone": ["msp"], "Gorilla Vehicles": ["carname"], "Gorilla Watch": ["gorillawatch"],
    "Body Tracking": ["body tracking", "body estimation", "gorilla track", "gorilla track 2.3.0", "gorilla track packed", "gorillatrackpacked", "gorillatorsoestimator"], BananaPhone: ["bananaphone"], "Player Models": ["pmversion"], "Gorilla Stats": ["gorillastats"], "Gorilla Drift": ["using gorilladrift"],
    "Monke Havoc": ["monkehavocversion"], Spectape: ["spectapeversion"], "Chained Together": ["chainedtogether", "chainedtogetheractive"], "Rec Room Rig": ["i like cheese", "recroomrig"], "Media Pad": ["mediapad"], "Gorilla Cinema": ["gorillacinema"], "Custom Skin": ["csversion"],
    "Custom Cosmetics": ["custommaterial", "colour", "rgba", "monkecosmetics::material"], "Emote Wheel": ["emotewheel", "zlothydances"], GorillaCraft: ["gc"], TicTacToe: ["tictactoe"], Index: ["ccolor"], "Gorilla Among Us": ["imposter"], Cats: ["cats"], Dogs: ["made by biotest05 :3"],
    "Fys Magic Mod": ["fys cool magic mod"], "Goofy Walk": ["goofywalkversion"], "Walk Simulator": ["walksimulator"], Silliness: ["silliness"], "Name Tags": ["gorillanametags", "deetags", "nametagsplusplus"], "Gorilla Shop": ["gorillashop"], GPhys: ["usinggphys"],
    "Info Board": ["drowsiiigorillainfoboard"], "Oculus Report Menu": ["oculusreportmenu"], "Fall Monke": ["fallmonke_prop"] };
// every event code the game's own code sends (looked up in 1.1.155). 200 and up are Photon's
var MC_GAME_EV = [1, 2, 3, 8, 9, 50, 51, 52, 53, 100, 101, 102, 103, 176, 177, 180, 186, 199].reduce(function (o, c) { o[c] = 1; return o; }, {});
var MC_EV = { 68: ["Console", 2], 170: ["vrfrida plugin", 1], 171: ["vrfrida plugin", 1], 172: ["vrfrida plugin", 1], 173: ["vrfrida plugin", 1] };
var MC_COL = ["#ffa94d", "#ffd84d", "#ff6b6b"];   // maybe, a mod, a mod menu
var MC_FAKE = ["fuck mod checkers", "gorilla buttplug", "femboy client", "we run this game", "custompropertysetter"];   // only put there to mess with checkers
var mc = { at: 0, look: 0, next: 0, in: false, names: null, mine: {}, got: {}, heard: {}, rigs: {}, fake: {}, neck: null, mat: null };
function mcReset() { mc.in = false; mc.mine = {}; mc.got = {}; mc.heard = {}; mc.rigs = {}; mc.fake = {}; }
function mcHear(sender, what) { (mc.heard[sender] || (mc.heard[sender] = {}))[what] = 1; }   // runs inside the game's event code: only takes a note
// short for the name tag, long for the popup and the list
function mcAdd(a, key, short, long, bad, quiet) {
    var g = mc.got[a] || (mc.got[a] = { name: "", n: 0, f: {}, fresh: [] }), f = g.f[key];
    if (f) { f.long = long; return; }
    if (g.n >= 20) return;
    g.n++; f = g.f[key] = { short: short, long: long, bad: bad, logo: key.indexOf("mod ") ? -1 : mcLogos().indexOf(key.slice(4)) };
    if (!quiet) g.fresh.push(f);
}
function mcLogos() { return mc.logos || (mc.logos = Object.keys(MC_MENUS).concat(Object.keys(MC_CHECKS))); }
function mcSort(g) { return Object.keys(g.f).map(function (k) { return g.f[k]; }).sort(function (x, y) { return y.bad - x.bad; }); }
function mcProps(net, vals) {   // names of the custom properties of a player. vals gets the ones that are text
    var h = net.field("<PlayerRef>k__BackingField").value.field("CustomProperties").value, arr = h && !h.isNull() ? h.field("_entries").value : null, out = [];
    if (!arr || arr.isNull()) return out;
    for (var i = 0, n = Math.min(h.field("_count").value, 64), sz = arr.elementSize; i < n; i++) {
        var e = arr.elements.handle.add(i * sz);   // hash, next, key, value. a free slot has a negative hash
        if (e.readS32() < 0) continue;
        var k = gStr(e.add(8).readPointer());
        if (!k) continue;
        out.push(k);
        if (vals) vals[k] = gStr(e.add(16).readPointer());
    }
    return out;
}
function mcMod(key) {
    if (!mc.names) { mc.names = {}; [[MC_MENUS, 2], [MC_CHECKS, 1], [MC_MODS, 1]].forEach(function (q) { for (var n in q[0]) q[0][n].forEach(function (k) { mc.names[k] = [n, q[1]]; }); }); }
    var k = key.toLowerCase().trim(), git = /^(https:\/\/)?github\.com\/[^\/]+\/([\w.-]+)/.exec(key);
    return Object.prototype.hasOwnProperty.call(mc.names, k) ? mc.names[k] : git ? [git[2], 1] : null;
}
function mcLook(r, now) {
    var net = rigNet(r);
    if (!net || net.isNull()) return;
    var a = actorOf(net), id = r.handle.toString();
    if (a < 0) return;
    if (!mc.rigs[id] || mc.rigs[id].a !== a) mc.rigs[id] = { a: a, run: 0, top: 0, up: 0, arm: 0, slow: 0, pos: null };
    var props = mcProps(net).filter(function (k) { return mc.mine[k] !== 1; }), known = {}, menus = 0, joke = false;
    props.forEach(function (k) { var m = mcMod(k); if (MC_FAKE.indexOf(k.toLowerCase().trim()) >= 0) joke = true; if (m && !known[m[0]]) { known[m[0]] = 1; if (m[1] === 2) menus++; } });
    // nobody runs three menus or fifteen mods with a property each: none of the names mean anything then
    if (joke || menus >= 3 || Object.keys(known).length >= 15) mcAdd(a, "fake props", "fake props", "fake properties to fool mod checkers (" + props.length + " of them)", 1);
    else props.forEach(function (k) {
        var m = mcMod(k), s = k.replace(/[<>]/g, "").slice(0, 40);
        if (m) mcAdd(a, "mod " + m[0], m[0], m[0], m[1]); else mcAdd(a, "prop " + s, "unknown mod", "unknown mod \"" + s + "\"", 1);
    });
    if (sh.got[a]) mcAdd(a, "mod Gorilla Shirts", "Gorilla Shirts", "Gorilla Shirts", 1);
    for (var c in mc.heard[a]) {
        var ev = MC_EV[c];
        if (ev) mcAdd(a, "mod " + ev[0], ev[0], ev[0], ev[1]);
        else if (c === "taps") mcAdd(a, c, "broken taps", "sends hand taps with values the game never makes", 1);
        else if (Number(c) >= 0) mcAdd(a, "event " + c, "unknown event", "sends event " + c + ", the game has no such event", 1);
        else mcAdd(a, "guard " + c, "bad events", "sends bad events (" + c + ")", /flood|spam/.test(c) ? 0 : 1);   // those two can be lag
    }
    // worn, but not in the items the game's server says they own. twice, 10 s apart: right after joining or buying the list isn't there yet
    var was = mc.fake[a] || {}, fake = mc.fake[a] = {}, sure = 0;
    if (r.field("initializedCosmetics").value && !r.field("inTryOnRoom").value) wornNames(r).forEach(function (n) {
        if (n === "Slingshot" || r.method("IsItemAllowed").invoke(Il2Cpp.string(n))) return;
        fake[n] = was[n] || now; if (now - fake[n] >= 10000) sure++;
    });
    if (sure) mcAdd(a, "cosmetics", "fake cosmetics", "wears " + sure + (sure > 1 ? " items" : " item") + " they don't own", 1);
    // the size a player sends for themselves. what the map does to everyone's size isn't in it
    var size = Number(r.field("nativeScale").value), fps = rigFps(r), st = mc.rigs[id];
    if (size > 2 || (size > 0 && size < 0.3)) mcAdd(a, "size", "odd size", "made themselves " + size.toFixed(1) + "x the normal size", 0);
    if (!(fps > 0 && fps < 60)) st.slow = 0;
    else if (!st.slow) st.slow = now;
    else if (now - st.slow > 30000) mcAdd(a, "fps", "low fps", "under 60 fps for a while (" + fps + ")", 0, true);   // plenty of old headsets do that: no popup for it
    var g = mc.got[a];
    if (!g) return;
    g.name = netName(net).replace(/[<>]/g, "");
    if (!g.fresh.length) return;
    var f = g.fresh.sort(function (x, y) { return y.bad - x.bad; }), txt = f.slice(0, 5).map(function (x) { return x.long; }).join(", ") + (f.length > 5 ? " +" + (f.length - 5) : ""), bad = f[0].bad;
    g.fresh = [];
    log("mod checker: " + g.name + ": " + txt);
    if (p.mcPop) notify(txt, 6, bad === 1 ? "info" : "warning", g.name + (bad === 2 ? " has a mod menu" : bad ? " has mods" : " might have mods"));
}
function mcOften(s, what, now, n) {   // the n-th time without a quiet minute in between
    var q = s[what] || (s[what] = { n: 0, at: 0 });
    if (now - q.at > 60000) q.n = 0;
    q.at = now;
    return ++q.n >= n;
}
function mcArm(r) {   // metres from head to the farther hand, as sent, before the game bends it onto the arms
    var hands = ["leftHand", "rightHand"].map(function (h) { return r.field(h).value; });
    if (!mc.neck) {   // the head never moves inside a rig, only turns
        var at = pos3(r.field("head").value.field("rigTarget").value);
        mc.neck = hands.map(function (h) { return X(h.field("rigTarget").value.method("get_parent").invoke().method("InverseTransformPoint", 1).invoke(at)); });
    }
    return Math.max.apply(null, hands.map(function (h, i) { return len3(sub3(X(h.field("netSyncPos").value.field("_currentSyncTarget").value), mc.neck[i])); }));
}
function mcMove(r, now) {
    var s = mc.rigs[r.handle.toString()];
    if (!s) return;
    var v = X(r.method("LatestVelocity").invoke()), h = Math.hypot(v[0], v[2]), at = X(r.field("lastPosition").value), was = s.pos;
    s.pos = at;
    if (was && Math.hypot(at[0] - was[0], at[2] - was[2]) > 15 && mcOften(s, "teleports", now, 3)) mcAdd(s.a, "teleport", "teleports", "teleports around the map", 0);
    s.up = v[1] > 4 && v[1] < 60 ? s.up + 1 : 0;   // 4 m/s for a second and a half: no jump lasts that long
    if (s.up === 6 && mcOften(s, "flights", now, 2)) mcAdd(s.a, "fly", "flying", "keeps going straight up (can be wind)", 0);
    var arm = mcArm(r);   // a tall person's hand gets to about 1.1
    s.arm = arm > 1.25 && arm < 4 ? s.arm + 1 : 0;
    if (s.arm === 4 && mcOften(s, "reaches", now, 2)) mcAdd(s.a, "arms", "long arms", "hands up to " + arm.toFixed(1) + " m from their head", 0);
    if (!(h > p.mcSpeedMax) || h > 60 || alive(r.field("currentRopeSwing").value)) { s.run = 0; return; }   // over 60 = a teleport
    s.top = Math.max(s.top, h);
    if (++s.run === 3 && mcOften(s, "runs", now, 2)) mcAdd(s.a, "speed", "fast", "moves at up to " + s.top.toFixed(1) + " m/s (can be the map)", 0);
}
function mcStep(now) {
    if (!p.modCheck) { if (mc.in) mcReset(); return; }
    if (now - mc.at < 250) return;
    mc.at = now;
    if (!inRoomNow()) { if (mc.in) mcReset(); return; }
    var rigs = otherRigs();
    if (!mc.in) { mc.in = true; ["didTutorial", "giftDeploy", "gtfcExpirationTime", "platform", "mothershipId", "isRedTeam"].concat(mcProps(localNet())).forEach(function (k) { mc.mine[k] = 1; }); }   // what the game put on you isn't from a mod
    if (p.mcSpeed) rigs.forEach(function (r) { mcMove(r, now); });
    if (now - mc.look < 500 || !rigs.length) return;   // one player at a time
    mc.look = now;
    mcLook(rigs[mc.next++ % rigs.length], now);
}
function mcTag(a) {
    var g = mc.got[a], f = g ? mcSort(g) : [];
    return f.length ? "<color=" + MC_COL[f[0].bad] + ">" + f[0].short + (f.length > 1 ? " +" + (f.length - 1) : "") + "</color>" : "";
}
// which logos a player gets: -1 = the V, the others are places on the logo sheet
function tagIcons(a) {
    var out = p.menuSee && p.menuTag && here.on[a] ? [-1] : [], g = p.modCheck && p.mcLogo ? mc.got[a] : null;
    if (g) mcSort(g).forEach(function (f) { if (f.logo >= 0 && out.length < 4) out.push(f.logo); });
    return out;
}
function unb64(s) {
    var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", n = s.length / 4 * 3 - (/=*$/.exec(s)[0].length), out = new Uint8Array(n), at = {};
    for (var k = 0; k < 64; k++) at[abc[k]] = k;
    for (var i = 0, o = 0; i < s.length; i += 4) {
        var v = at[s[i]] << 18 | at[s[i + 1]] << 12 | (at[s[i + 2]] || 0) << 6 | (at[s[i + 3]] || 0);
        for (var b = 16; b >= 0 && o < n; b -= 8) out[o++] = v >> b & 255;
    }
    return out.buffer;
}
function mcMat() {   // one material with the logo sheet for all of them
    if (mc.mat === null) mc.mat = opt(function () {
        var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader"), tex = ui.imageFromBytes(unb64(MC_SHEET)), sh = null;
        ["UI/Default", "Sprites/Default"].some(function (n) { sh = Sh.method("Find").invoke(Il2Cpp.string(n)); return sh && !sh.isNull(); });
        var m = Mat.alloc();
        pickM(m, Mat, ".ctor", 1, function (ps) { return ps[0].type.name === "UnityEngine.Shader"; }).invoke(sh);
        m.method("set_mainTexture").invoke(tex); m.method("set_renderQueue").invoke(3992);
        m.method("set_hideFlags").invoke(32); tex.method("set_hideFlags").invoke(32);
        return { m: keep(m), z: 0 };
    }, false) || false;
    return mc.mat;
}
function mcDraw(ui) {
    var here = {}, n = 0, seen = 0;
    otherRigs().forEach(function (r) { var q = mc.rigs[r.handle.toString()]; if (q) { here[q.a] = 1; seen++; } });
    if (!mc.in) { ui.textDisabled("join a lobby first"); return; }
    for (var a in mc.got) {
        var g = mc.got[a];
        if (!here[a] || !g.name) continue;
        n++; ui.text(g.name);
        mcSort(g).forEach(function (f) { ui.textDisabled("   " + f.long + (f.bad === 2 ? "  (mod menu)" : f.bad ? "" : "  - maybe")); });
    }
    if (!n) ui.textDisabled("nothing found on the " + seen + " players checked so far");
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
    if (!(p.splash || p.splashWalk) || now - lastSplash < 300) return;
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
function bodyPos() { return getP(G.meT || mineT("meT", G.player.field("bodyCollider").value)); }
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

    var d = p.dash && btnHeld(p.dashBtn);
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
                paint(cpObj, [0.5, 0.2, 0.9, 1]);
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
var tagPool = {}, tagWant = {}, tagFont = null, tmpCls = null;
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
function tagKill(t) {
    [t.plate, t.edge, t.bar, t.board, t.logo, t.logoV, t.rows].concat(t.icons || []).forEach(function (m) { if (m) { destroyNow(m.mesh); if (m.mat) destroyNow(m.mat); } });
    destroyNow(t.go);
}
function tagsClear() { for (var k in tagPool) tagKill(tagPool[k]); tagPool = {}; tagWant = {}; }
// a rounded rectangle around 0, 0: clockwise points, 6 per corner
function roundPts(w, h, r) {
    var out = [], c = [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, -180]];
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.forEach(function (q) {
        for (var i = 0; i < 6; i++) { var a = (q[2] - i * 18) * Math.PI / 180; out.push([q[0] * (w / 2 - r) + Math.cos(a) * r, q[1] * (h / 2 - r) + Math.sin(a) * r]); }
    });
    return out;
}
// filled: the points around a middle one. ring: the points and the same ones t further in
function tagGeo(w, h, r, t) {
    var a = roundPts(w, h, r), n = a.length, v = t ? a.concat(roundPts(w - 2 * t, h - 2 * t, r - t)) : a.concat([[0, 0]]), idx = [];
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; if (t) idx.push(i, j, n + i, j, n + j, n + i); else idx.push(n, i, j); }
    return { v: v, i: idx };
}
// one part of a tag (plate, outline or bar): its own mesh and material, behind the text
function tagPart(t, name, order) {
    if (t[name]) return t[name];
    var o = mkEspObj(null, 5), c = core();
    o.mat = overlayMat([1, 1, 1, 1]);
    if (o.mat) { keep(o.mat); getComp(o.go, G.Renderer).method("set_sharedMaterial").invoke(o.mat); o.mat.method("set_renderQueue").invoke(3990 + order); }
    o.mesh = c.class("UnityEngine.Mesh").new(); keep(o.mesh);
    getComp(o.go, c.class("UnityEngine.MeshFilter")).method("set_sharedMesh").invoke(o.mesh);
    o.t.method("SetParent", 2).invoke(t.t, false);
    o.z = 0.012 - order * 0.004;
    return (t[name] = o);
}
function tagShape(o, x, w, h, r, ring) {
    var key = [x, w, h, r, ring].map(function (n) { return n.toFixed(3); }).join();
    if (o.key === key) return;
    o.key = key;
    tagMesh(o, tagGeo(w, h, r, ring));
    o.t.method("set_localPosition").invoke([x, 0, o.z]);
}
function tagMesh(o, g) {
    var arr = Il2Cpp.array(G.Vector3, g.v.length), at = arr.elements.handle;
    g.v.forEach(function (q, i) { var e = at.add(i * 12); e.writeFloat(q[0]); e.add(4).writeFloat(q[1]); e.add(8).writeFloat(0); });
    o.mesh.method("set_vertices").invoke(arr);
    if (!o.tris) {   // the same points every time, only somewhere else
        o.tris = true;
        var ti = Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), g.i.length), th = ti.elements.handle;
        g.i.forEach(function (n, i) { th.add(i * 4).writeS32(n); });
        o.mesh.method("set_triangles").invoke(ti);
    }
    o.mesh.method("RecalculateBounds", 0).invoke();
}
// the app's logo, a cookie with a V in it, left of the tag of someone who has the menu
function logoGeo(isV) {
    if (isV) return { v: [[-0.52, 0.34], [-0.27, 0.34], [0, -0.12], [0.27, 0.34], [0.52, 0.34], [0, -0.54]], i: [0, 1, 2, 0, 2, 5, 5, 2, 4, 2, 3, 4] };
    var v = [], idx = [], n = 96;
    for (var i = 0; i < n; i++) { var a = -i / n * 2 * Math.PI, r = 0.93 + 0.07 * Math.cos(a * 12); v.push([Math.cos(a) * r, Math.sin(a) * r]); idx.push(n, i, (i + 1) % n); }
    return { v: v.concat([[0, 0]]), i: idx };
}
function tagLogo(t, icons, alone) {
    var on = icons.indexOf(-1) >= 0, s = p.nameSize * (alone ? 0.085 : 0.065), n = icons.length;
    // next to the name: to the left, the first one closest. on their own: in a row in the middle, over the text if there is one
    var at = icons.map(function (q, i) { return [alone ? (i - (n - 1) / 2) * s * 2.2 : t.left - s * 1.25 - i * s * 2.2, alone && t.h ? t.h / 2 + s * 1.15 : 0]; });
    ["logo", "logoV"].forEach(function (name, i) {
        if (!on) { if (t[name]) setActive(t[name], false); return; }
        var o = tagPart(t, name, i + 1);
        setActive(o, true); tagZ(t, o);
        if (!o.tris) tagMesh(o, logoGeo(i));
        logoSpot(o, at[0], s);
        tagTint(o, i ? [1, 1, 1, 1] : [0.5, 0.32, 0.95, 1]);
    });
    var k = 0, m = n > (on ? 1 : 0) ? mcMat() : null;
    if (m) {
        if (m.z !== t.z) { m.z = t.z; opt(function () { setMatInt(m.m, core().class("UnityEngine.Material"), "unity_GUIZTestMode", t.z); }, 0); }
        icons.forEach(function (q, i) { if (q >= 0) { var o = tagIcon(t, k++, m.m, q); setActive(o, true); logoSpot(o, at[i], s); } });
    }
    (t.icons || []).forEach(function (o, i) { if (i >= k) setActive(o, false); });
}
function logoSpot(o, at, s) {
    var key = at.concat(s).map(function (n) { return n.toFixed(3); }).join();
    if (o.key === key) return;
    o.key = key; o.t.method("set_localPosition").invoke([at[0], at[1], o.z]); o.t.method("set_localScale").invoke([s, s, 1]);
}
function tagIcon(t, k, mat, cell) {   // a square that shows one place of the logo sheet
    var o = (t.icons || (t.icons = []))[k], c = core();
    if (!o) {
        o = t.icons[k] = mkEspObj(null, 5); o.mat = null; o.z = 0.004;
        getComp(o.go, G.Renderer).method("set_sharedMaterial").invoke(mat);
        o.mesh = c.class("UnityEngine.Mesh").new(); keep(o.mesh);
        getComp(o.go, c.class("UnityEngine.MeshFilter")).method("set_sharedMesh").invoke(o.mesh);
        o.t.method("SetParent", 2).invoke(t.t, false);
        tagMesh(o, { v: [[-1, 1], [1, 1], [1, -1], [-1, -1]], i: [0, 1, 2, 0, 2, 3] });
        var white = Il2Cpp.array(c.class("UnityEngine.Color32"), 4);
        white.elements.handle.writeByteArray([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]);
        o.mesh.method("set_colors32").invoke(white);
    }
    if (o.cell !== cell) {
        o.cell = cell;
        var x = cell % MC_COLS / MC_COLS, y = 1 - Math.floor(cell / MC_COLS) / MC_ROWS, w = 1 / MC_COLS, h = 1 / MC_ROWS, uv = Il2Cpp.array(c.class("UnityEngine.Vector2"), 4);
        [x, y, x + w, y, x + w, y - h, x, y - h].forEach(function (n, i) { uv.elements.handle.add(i * 4).writeFloat(n); });
        o.mesh.method("set_uv").invoke(uv);
    }
    return o;
}
function tagZ(t, o) { if (o.zAt !== t.z && o.mat) { o.zAt = t.z; opt(function () { setMatInt(o.mat, core().class("UnityEngine.Material"), "_ZTest", t.z); }, 0); } }
function tagTint(o, c) { var k = c.map(function (n) { return n.toFixed(2); }).join(); if (o.col === k || !o.mat) return; o.col = k; o.mat.method("set_color").invoke(c); }
// Status / Their Colour / Custom / one of the ESP colours
function tagCol(mode, custom, r, inf, role) {
    if (mode === "Status") return role ? role.col : inf ? [1, 0.3, 0.3] : [1, 1, 1];
    if (mode === "Custom") return custom.slice(0, 3);
    if (mode !== "Their Colour") return palCol(mode, 1).slice(0, 3);
    var c = opt(function () { var q = r.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Number(q.field(k).value); }); }, [1, 1, 1]);
    var top = Math.max(c[0], c[1], c[2]);   // black gorillas would be black text on a dark plate
    return top < 0.65 ? c.map(function (n) { return n + 0.65 - top; }) : c;
}
function tagBare(t, a, icons) {
    var txt = p.mcTag && p.modCheck ? mcTag(a) : "";
    if (txt) txt = "<size=" + Math.round(p.tagInfoSize) + "%>" + txt + "</size>";
    tagWrite(t, txt); tagWalls(t);
    ["plate", "edge", "bar"].forEach(function (n) { if (t[n]) setActive(t[n], false); });
    tagLogo(t, icons, true);
}
function nameTagStep() {
    var bare = !p.nameTags && ((p.menuSee && p.menuTag && Object.keys(here.on).length > 0) || (p.modCheck && p.mcLogo && Object.keys(mc.got).length > 0));
    if (!p.nameTags && !bare) { if (Object.keys(tagPool).length) tagsClear(); return; }
    var rigs = otherRigs(), now = Date.now();
    var mgr = rigs.length && !bare ? tagManager() : null, ctx = rigs.length && !bare ? espCtx() : null;
    var head = myHead();
    var seen = {}, texts = 0;
    for (var i = 0; i < rigs.length; i++) {
        var r = rigs[i], key = r.handle.toString();
        seen[key] = 1;
        var t = tagPool[key], ic = null;
        if (bare) {
            var w = tagWant[key];
            if (!w || now - w.at >= 500) { var who = actorOf(rigNet(r)); w = tagWant[key] = { at: now, a: who, ic: tagIcons(who) }; }
            ic = w.ic;
            if (!ic.length) { if (t) setActive(t, false); continue; }
        }
        var rp = espPos(r), d = len3(sub3(rp, head));
        if (d > p.tagMax || (!bare && p.tagWho && !espShow(r, ctx).show)) { if (t) setActive(t, false); continue; }
        if (!t) { t = mkTag(r.field("playerText1").value); tagPool[key] = t; t.tmp.method("set_richText").invoke(true); }
        setActive(t, true);
        if (!t.textAt || (now - t.textAt >= 300 && texts < 1)) { texts++; t.textAt = now; if (bare) tagBare(t, tagWant[key].a, ic); else tagText(t, r, rp, head, mgr, ctx); }   // new text makes the game rebuild its letters: 3 times a second is plenty, one player per frame
        var s = Math.round((1 + p.tagGrow * Math.max(0, d / 4 - 1)) * 20) / 20;   // in small steps, so walking around doesn't resize it every frame
        var at = add3(rp, [0, p.tagHeight + (s - 1) * (t.h || 0) / 2, 0]);
        place(t, at, lookQ(sub3(at, head)), [s, s, s]);
    }
    for (var k in tagPool) { if (!seen[k]) { tagKill(tagPool[k]); delete tagPool[k]; } }
}
function hex(c) { return "#" + c.slice(0, 3).map(function (n) { return ("0" + Math.round(clamp(n, 0, 1) * 255).toString(16)).slice(-2); }).join(""); }
function tagText(t, r, rp, head, mgr, ctx) {
    var net = rigNet(r);
    var name = opt(function () { return str(r.field("playerNameVisible").value); }, "");
    if (!name || name === "null") name = opt(function () { return str(net.method("get_NickName").invoke()); }, "player");
    name = name.replace(/[<>]/g, "");   // names can't bring their own text tags
    var inf = mgr ? isInfected(mgr, net) : false, role = modeRole(r, ctx), bits = [];
    if (p.tagStatus && (role || inf)) bits.push("<color=" + hex(role ? role.col : [1, 0.35, 0.35]) + ">" + (role ? role.txt : "TAGGED") + "</color>");
    if (p.modCheck && p.mcTag) { var mods = mcTag(actorOf(net)); if (mods) bits.push(mods); }
    if (p.tagDist) bits.push(len3(sub3(rp, head)).toFixed(0) + "m");
    if (p.tagFps) bits.push(rigFps(r) + " fps");
    if (p.tagPlat) bits.push(netPlat(net));
    if (p.tagSpeed) bits.push(opt(function () { return len3(X(r.method("LatestVelocity").invoke())).toFixed(1); }, "?") + " m/s");
    if (p.tagCode) bits.push(opt(function () { var c = r.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Math.round(Number(c.field(k).value) * 9); }).join(" "); }, "?"));
    if (p.tagHost && opt(function () { return !!net.method("get_IsMasterClient").invoke(); }, false)) bits.push("host");
    var nm = "<color=" + hex(tagCol(p.tagNameCol, p.tagNameCustom, r, inf, role)) + ">" + (p.tagBold ? "<b>" + name + "</b>" : name) + "</color>";
    var info = bits.length ? "<size=" + Math.round(p.tagInfoSize) + "%>" + bits.join(" | ") + "</size>" : "";
    var txt = !info ? nm : p.tagLayout === "Above The Name" ? info + "\n" + nm : nm + (p.tagLayout === "Next To It" ? "  " : "\n") + info;
    tagWrite(t, txt);
    tagBack(t, r, inf, role);
    tagLogo(t, tagIcons(actorOf(net)), false);
}
function tagWrite(t, txt) {
    if (t.font === p.nameSize && txt === t.txt) return;
    if (t.font !== p.nameSize) { t.tmp.method("set_fontSize").invoke(p.nameSize); t.font = p.nameSize; }
    t.tmp.method("set_text").invoke(Il2Cpp.string(txt)); t.txt = txt;
    t.w = txt ? Number(t.tmp.method("get_preferredWidth").invoke()) : 0; t.h = txt ? Number(t.tmp.method("get_preferredHeight").invoke()) : 0;
}
function tagWalls(t) {
    if (t.walls !== p.tagWalls) {   // text and parts drawn over everything, or hidden behind walls like a normal object
        t.walls = p.tagWalls;
        var Mat = core().class("UnityEngine.Material"), z = p.tagWalls ? 8 : 4, fm = opt(function () { return t.tmp.method("get_fontMaterial").invoke(); }, null);
        ["unity_GUIZTestMode", "_ZTestMode", "_ZTest"].forEach(function (n) { if (fm) opt(function () { setMatInt(fm, Mat, n, z); }, 0); });
        t.z = z; ["plate", "edge", "bar", "logo", "logoV"].forEach(function (n) { if (t[n]) t[n].zAt = 0; });
    }
}
// what's behind the text
function tagBack(t, r, inf, role) {
    var L = p.tagLook, u = p.nameSize * 0.1, fill = L.indexOf("Plate") === 0 || L === "Glass", ring = L === "Glass" || L === "Outline", bar = L === "Plate + Bar";   // u = one line of text, about
    [["plate", fill], ["edge", ring], ["bar", bar]].forEach(function (q) { if (t[q[0]]) setActive(t[q[0]], q[1]); });
    tagWalls(t);
    t.left = -t.w / 2 - u * 0.1;
    if (!fill && !ring) return;
    var extra = bar ? u * 0.55 : 0, w = t.w + u * 1.1 + extra, h = t.h + u * 0.5, rad = p.tagRound * Math.min(h / 2, u * 1.3), c = tagCol(p.tagBarCol, p.tagBarCustom, r, inf, role);
    t.left = -(w + extra) / 2;
    var draw = function (name, order, x, ww, hh, rr, ringW, col) {
        var o = tagPart(t, name, order);
        setActive(o, true); tagZ(t, o);
        tagShape(o, x, ww, hh, rr, ringW); tagTint(o, col);
    };
    if (fill) draw("plate", 0, -extra / 2, w, h, rad, 0, L === "Glass" ? [1, 1, 1, p.tagPlateA * 0.3] : p.tagPlateCol.slice(0, 3).concat(p.tagPlateA));
    if (ring) draw("edge", 1, 0, w, h, rad, u * 0.09, c.concat(0.9));
    if (bar) draw("bar", 1, -w / 2 - extra / 2 + u * 0.55, u * 0.16, h - u * 0.7, u * 0.08, 0, c.concat(1));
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
    var off = p.throwType === "Off", fire = !off && bindDown(p.throwBtn);
    if (off || !(fire || gripHolds(p.throwBtn))) { thrN = 0; thrAway(); if (thrWant.told) thrWant.l = ""; thrList(now); return; }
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
function mineT(k, o) { var t = G[k]; if (!t) { t = G[k] = tr(o); keep(t); } return t; }   // yours never change while the game runs
function headT() { return G.headT || mineT("headT", G.tagger.field("headCollider").value); }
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
    if (espMats[k] === undefined) espMats[k] = espKeepMat(overlayMat([c[0], c[1], c[2], ESP_KIND[kind] || p.espAlpha]));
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
    paint(go, [0.6, 0.85, 1, 1]);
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
var RIG_POSES = { "Helicopter": 1, "Beyblade": 1, "Still Beyblade": 1, "Fan": 1, "Dance": 1, "Griddy": 1, "Chicken": 1, "Paralyze": 1, "Minecraft": 1, "Ghost Animations": 1, "Bees": 1, "Lay Down": 1, "Crawl": 1, "Backwards": 1 };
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
        case "Lay Down": case "Crawl": case "Backwards":   // only the body turns, head and hands stay where yours are
            setP(rt, add3(bpos, [0, m === "Backwards" ? 0.15 : -0.1, 0])); setR(rt, qmul(brot, m === "Lay Down" ? euler(-85, 0, 0) : m === "Crawl" ? euler(80, 0, 0) : euler(0, 180, 0)));
            setP(lh, pos3(G.leftHand)); setP(rh, pos3(G.rightHand)); setR(lh, getR(tr(G.leftHand))); setR(rh, getR(tr(G.rightHand))); setR(hd, getR(headT()));
            break;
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
            if (!guiShader) keep(guiShader = core().class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("GUI/Text Shader")));
            var mat = rend.method("get_material").invoke();
            port.bones[key] = { sk: sk, rend: rend, mat: mat, shader: mat.method("get_shader").invoke(), en: !!sk.method("get_enabled").invoke(), ren: !!rend.method("get_enabled").invoke() };
            keep(mat); keep(port.bones[key].shader);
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
    if (!(p.leftRight || p.fwdBack)) return;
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
    if (arms.style === "Normal") return;
    var fast = arms.style === "Velocity", hp = fast ? null : myHead(), s = arms.size;
    [true, false].forEach(function (left) {
        var ct = ctrlT(left);
        if (fast) { setP(ct, add3(getP(ct), mul3(handVel(left), p.velArmPow))); return; }
        var d = sub3(hp, pos3(left ? G.leftHand : G.rightHand));
        if (arms.style === "Vertical") d = [d[0], d[1] * s, d[2]];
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
    if ((p.grSpawn === "Off" && p.siSpawn === "Off") || !input.grip(1) || now - jk.spawnAt < 250) return;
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
function myHead() { return (fr.head || (fr.head = getP(headT()))).slice(); }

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

// ---- shirts: the PC mod GorillaShirts. its files only load on Windows, so convert.py (Dumps/gorillashirts) turned them into
// plain meshes + textures. they're on SH_URL and get saved in imgui_plugins/shirts the first time somebody wears them. what you wear travels as the mod's own message: PC players see it, we see theirs ----
var SH_EV = 176, SH_FALL = ["", "Longsleeve Shirt", "Turtleneck", "Tee Shirt", "Hoodie", "Overcoat", "Croptop", "Silly's Croptop", "Steady's Hoodie"];
var SH_URL = "https://raw.githubusercontent.com/idiotthemodder/universalmenu-store/main/shirts/";
var sh = { list: [], by: {}, wait: {}, bad: {}, queue: [], dl: null, asked: false, pics: null, pic: {}, load: {}, rigs: {}, got: {}, told: {}, at: 0, sentAt: 0, id: 0, cat: { v: 0 }, sel: { v: [] }, q: { v: "" }, slot: { v: 0 } };
function shList() {
    if (sh.dir) return sh.list;
    sh.dir = str(core().class("UnityEngine.Application").method("get_persistentDataPath").invoke()) + "/imgui_plugins/shirts/";
    var H = cs().class("StaticHashExt").method("GetStaticHash").overload("System.String").invoke(Il2Cpp.string("GorillaShirts"));
    sh.id = Number(cs().class("StaticHash").method("Compute").overload("System.Int32").invoke(H));
    Il2Cpp.corlib.class("System.IO.Directory").method("CreateDirectory", 1).invoke(Il2Cpp.string(sh.dir));
    opt(function () { shUse(JSON.parse(File.readAllText(sh.dir + "index.json"))); }, 0);
    return sh.list;
}
function shUse(t) {
    var l = t.shirts.filter(function (s) { return /^[0-9a-f]{12}$/.test(s.f) && s.n > 0 && s.n < 8e6 && Array.isArray(s.on) && typeof s.id === "string"; }), at = 0;
    if (!l.length) throw new Error("no shirts in the list");
    sh.list = l; sh.by = {}; sh.rows = null; sh.pic = {}; sh.picsN = t.pics;
    if (sh.pics && sh.pics.byteLength !== t.pics) sh.pics = null;
    l.forEach(function (s) { sh.by[s.id] = s; s.at = at; at += s.p; });
    for (var a in sh.got) sh.got[a].ids = null;
}
// ---- downloads: one at a time through the game's own web requests ----
function shText(b) { var u = new Uint8Array(b), t = ""; for (var i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return t; }
function shGet(name, size, then) {
    if (sh.wait[name] || Date.now() < (sh.bad[name] || 0)) return;
    sh.wait[name] = true; sh.queue.push({ name: name, size: size, then: then });
}
function shIndex() { sh.asked = true; shGet("index.json", 0, function (b) { shUse(JSON.parse(shText(b))); }); }
function shNet(now) {
    var d = sh.dl, code = 0, ok = false;
    if (!d) {
        if (!(d = sh.queue.shift())) return;
        try {
            d.req = anyClass("UnityEngine.Networking.UnityWebRequest").method("Get").overload("System.String").invoke(Il2Cpp.string(SH_URL + d.name));
            d.pin = gcHold(d.req); d.at = now; sh.dl = d;
            d.req.method("set_timeout").invoke(60);
            d.req.method("SendWebRequest").invoke();
            return;
        } catch (e) { log("shirts: " + e); }
    } else {
        if (!d.req.method("get_isDone").invoke() && now - d.at < 65000) return;
        try {
            code = Number(d.req.method("get_responseCode").invoke());
            var a = code === 200 ? d.req.method("get_downloadHandler").invoke().method("get_data").invoke() : null;
            if (a && !a.isNull() && a.length && (!d.size || a.length === d.size)) {
                var b = a.elements.handle.readByteArray(a.length);
                if (d.then) d.then(b);   // before saving: a list that can't be read isn't kept
                File.writeAllBytes(sh.dir + d.name, b);
                ok = true;
            }
        } catch (e) { log("shirts: " + d.name + ": " + e); }
    }
    sh.dl = null; delete sh.wait[d.name];
    if (d.pin) { undo(function () { d.req.method("Dispose").invoke(); }); gcFree(d.pin); }
    if (ok) return;
    sh.bad[d.name] = now + 30000;
    log("shirts: couldn't download " + d.name + " (" + code + ")");
    if (!sh.told404) { sh.told404 = true; notify("Couldn't download shirts, trying again in a bit", 4, "warn", "Shirts"); }
}
function shMine() { return String(p.shWorn || "").split("\n").filter(function (id) { return sh.by[id]; }); }
// like on PC: two shirts only go together when they don't cover the same body part
function shToggle(s) {
    var was = shMine(), had = was.indexOf(s.id) >= 0;
    var now = was.filter(function (id) { return id !== s.id && (had || !sh.by[id].on.some(function (b) { return s.on.indexOf(b) >= 0; })); });
    p.shWorn = (had ? now : now.concat(s.id)).join("\n");
}
// own: 0 = its own colour, 1 / 3 = the player's colour (1 never goes fully black)
function shTint(c, own) { var v = Math.max(c[0], c[1], c[2]); return own !== 1 ? c : v ? mul3(c, (v * 0.9 + 0.1) / v) : [0.1, 0.1, 0.1]; }
function shMat(m, tex) {   // the shader and keyword sets are ones the game's own materials use, others aren't in the build
    var Mat = core().class("UnityEngine.Material"), cut = m.k === "c", clear = m.k === "t", x = keep(Mat.alloc());
    var shader = cs().class("UberShader").method(cut ? "get_ReferenceShaderNonSRP" : "get_ReferenceShader").invoke();
    if (!alive(shader)) throw new Error("the game's shader isn't there");
    pickM(x, Mat, ".ctor", 1, function (ps) { return ps[0].type.name === "UnityEngine.Shader"; }).invoke(shader);
    x.method("set_hideFlags").invoke(32);
    var kw = ["_UV_SOURCE__UV0"].concat(tex ? "_USE_TEXTURE" : [], cut ? "_ALPHATEST_ON" : []), a = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), kw.length);
    kw.forEach(function (k, i) { a.set(i, Il2Cpp.string(k)); });
    x.method("set_shaderKeywords").invoke(a);
    if (tex) pickM(x, Mat, "SetTexture", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_BaseMap"), tex);
    [["_Cull", m.u], ["_SrcBlend", clear ? 5 : 1], ["_DstBlend", clear ? 10 : 0], ["_ZWrite", clear ? 0 : 1], ["_AlphaToMask", cut ? 1 : 0]].forEach(function (q) { setMatInt(x, Mat, q[0], q[1]); });
    if (cut) pickM(x, Mat, "SetFloat", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_Cutoff"), m.x);
    x.method("set_renderQueue").invoke(clear ? 3000 : cut ? 2450 : 2000);
    shCol(x, m.c);
    return x;
}
function shCol(x, c) { pickM(x, core().class("UnityEngine.Material"), "SetColor", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_BaseColor"), c); }
function shLoad(id, H) {   // H: sh or hp
    var s = H.by[id], file = s.f + ".bin";
    if (sh.wait[file]) return;
    var raw = opt(function () { return File.readAllBytes(sh.dir + file); }, null);
    if (!raw || raw.byteLength !== s.n) { shGet(file, s.n); return; }
    var L = H.load[id] = { tex: [], mats: [], parts: [], snd: [], at: Date.now() };   // stays empty when the file is broken, so it isn't tried over and over
    var n = new DataView(raw).getUint32(0, true), head = JSON.parse(String.fromCharCode.apply(null, new Uint8Array(raw, 4, n)));
    var arr = function (klass, len, at, size) { var a = Il2Cpp.array(klass, len); a.elements.handle.writeByteArray(raw.slice(4 + n + at, 4 + n + at + size)); return a; };
    var Tex = core().class("UnityEngine.Texture2D"), V2 = core().class("UnityEngine.Vector2"), Int = Il2Cpp.corlib.class("System.Int32"), Byte = Il2Cpp.corlib.class("System.Byte");
    head.tex.forEach(function (t) {
        var x = keep(Tex.alloc());
        pickM(x, Tex, ".ctor", 5, function (ps) { return /TextureFormat$/.test(ps[2].type.name) && ps[3].type.name === "System.Boolean"; }).invoke(t.w, t.h, t.f, true, false);
        x.method("set_hideFlags").invoke(32);
        L.tex.push(x);
        pickM(x, Tex, "LoadRawTextureData", 1, function (ps) { return ps[0].type.name === "System.Byte[]"; }).invoke(arr(Byte, t.n, t.o, t.n));
        x.method("Apply", 2).invoke(false, true);
        if (t.p) x.method("set_filterMode").invoke(0);
        if (t.l) x.method("set_wrapMode").invoke(1);
    });
    L.head = head; L.def = head.mats;
    L.mats = head.mats.map(function (m) { return m.own ? null : shMat(m, L.tex[m.t]); });   // coloured ones are made per player
    head.parts.forEach(function (q) {
        var me = lbHide(core().class("UnityEngine.Mesh").new());
        L.parts.push({ b: q.b, m: q.m, mesh: me, f: q.f, g: q.g });
        me.method("set_vertices").invoke(arr(G.Vector3, q.n, q.v, q.n * 12));
        me.method("set_normals").invoke(arr(G.Vector3, q.n, q.r, q.n * 12));
        me.method("set_uv").invoke(arr(V2, q.n, q.u, q.n * 8));
        me.method("set_triangles").invoke(arr(Int, q.t, q.i, q.t * 4));
        me.method("RecalculateBounds", 0).invoke();
        me.method("UploadMeshData").invoke(true);
    });
    (head.snd || []).forEach(function (q) {
        var Clip = anyClass("UnityEngine.AudioClip"), One = Il2Cpp.corlib.class("System.Single"), x = lbHide(Clip.method("Create", 5).invoke(Il2Cpp.string("holdable"), q.n, 1, q.r, false));
        L.snd.push({ x: x, v: q.v, k: q.k });
        var pcm = Float32Array.from(new Int16Array(raw.slice(4 + n + q.o, 4 + n + q.o + q.n * 2)), function (v) { return v / 32768; }), a = Il2Cpp.array(One, q.n);
        a.elements.handle.writeByteArray(pcm.buffer);
        pickM(x, Clip, "SetData", 2, function (ps) { return ps[0].type.name === "System.Single[]"; }).invoke(a, 0);
    });
}
function shFree(id, H) {
    var L = H.load[id]; delete H.load[id];
    L.parts.map(function (q) { return q.mesh; }).concat(L.mats, L.tex, L.snd.map(function (q) { return q.x; })).forEach(function (o) { if (o) destroyNow(o); });
}
function shPut(st, t, at) {   // moves the name or badge in front of the cloth, and remembers where it was
    var h = t.handle.toString();
    if (!st.moved[h]) st.moved[h] = { t: keep(t), at: X(t.method("get_localPosition").invoke()), rot: (function (q) { return ["x", "y", "z", "w"].map(function (k) { return Number(q.field(k).value); }); })(t.method("get_localRotation").invoke()) };
    if (len3(sub3(X(t.method("get_localPosition").invoke()), at)) > 0.001) t.method("SetLocalPositionAndRotation").invoke(at.slice(0, 3), at.slice(3));
}
function shOff(h) {
    var st = sh.rigs[h]; if (!st) return;
    delete sh.rigs[h];
    st.gos.concat(st.own.map(function (o) { return o.x; })).forEach(function (o) { if (o) destroyNow(o); });
    for (var k in st.moved) { var m = st.moved[k]; if (alive(m.t)) m.t.method("SetLocalPositionAndRotation").invoke(m.at, m.rot); }
    if (st.body && alive(st.r)) st.r.field("bodyRenderer").value.method("SetCosmeticBodyType").invoke(st.me ? BODY[p.body] : 0);
}
function shBones(r) {
    var bs = r.field("mainSkin").value.method("get_bones").invoke(), bones = {};
    for (var i = 0; i < bs.length; i++) { var b = bs.get(i); if (!b || b.isNull()) continue;
        // the skin has bones of its own ("body_new") lying on the ones everything else hangs on ("body")
        var nm = str(b.method("get_name").invoke()), base = nm.replace(/_(new|nhd|skl)$/, "");
        bones[base] = base === nm ? b : b.method("get_parent").invoke();
    }
    return bones;
}
function shPiece(up, mesh) {   // an object on a bone that draws one mesh
    var go = keep(newGO("shirt")), F = addComp(go, core().class("UnityEngine.MeshFilter"));
    tr(go).method("SetParent", 2).invoke(up, false);
    F.method("set_sharedMesh").invoke(mesh);
    return { go: go, F: F, R: addComp(go, core().class("UnityEngine.MeshRenderer")) };
}
function shOn(r, ids, key, me) {
    var h = r.handle.toString(), st = { r: keep(r), key: key, me: me, gos: [], own: [], moved: {}, body: 0, tag: null, badge: null };
    shOff(h); sh.rigs[h] = st;
    var bones = shBones(r);
    ids.forEach(function (id, n) {
        var s = sh.by[id], L = sh.load[id], mine = {};
        L.at = Date.now();
        L.parts.forEach(function (q) {
            if (!bones[q.b]) return;
            var w = shPiece(bones[q.b], q.mesh), R = w.R, o = mine[q.m], def = L.def[q.m];
            st.gos.push(w.go);
            if (me && q.b === "head") w.go.method("set_layer").invoke(22);   // MirrorOnly: a hat or face would sit in front of your eyes
            if (!def.own) { R.method("set_sharedMaterial").invoke(L.mats[q.m]); return; }
            if (!o) st.own.push(o = mine[q.m] = { x: shMat(def, L.tex[def.t]), own: def.own, a: def.c[3], n: n, was: "" });
            R.method("set_sharedMaterial").invoke(o.x);
        });
        if (s.body && st.body !== -1) st.body = s.body < 0 ? -1 : Math.max(st.body, s.body);
        // the oldest shirts don't say where the name goes: as far out as on the hoodie
        var tag = s.tag || (s.on.indexOf("body") >= 0 ? [0, 0, 0.036, 0, 0, 0, 1] : null);
        if (tag && (!st.tag || tag[2] > st.tag[2])) st.tag = tag;
        if (s.badge && (!st.badge || s.badge[2] > st.badge[2])) st.badge = s.badge;
    });
    if (!st.gos.length) throw new Error("no bones to hang " + ids.join() + " on: " + Object.keys(bones).slice(0, 6));
    log("shirts: " + (me ? "you wear " : rigName(r) + " wears ") + ids.join(", ") + ", " + st.gos.length + " pieces");
    if (st.body && !(me && p.body !== "Default")) r.field("bodyRenderer").value.method("SetCosmeticBodyType").invoke(st.body);
    st.names = getComp(r.method("get_gameObject").invoke(), cs().class("VRRigAnchorOverrides"));
    if (st.names) keep(st.names);
    st.chest = bones.body ? bones.body.handle.toString() : "";
}
function shLook(st, cols, off) {   // colours follow the player
    var c = null;
    st.own.forEach(function (o) {
        if (!c) { var q = st.r.field("playerColor").value; c = ["r", "g", "b"].map(function (k) { return Number(q.field(k).value); }); }
        var t = shTint(cols[o.n] || c, o.own).concat(o.a), k = t.map(function (v) { return v.toFixed(3); }).join();
        if (o.was !== k) { o.was = k; shCol(o.x, t); }
    });
    if (!st.names) return;
    var name = st.names.field("nameTransform").value, badge = st.names.method("get_CurrentBadgeTransform").invoke();
    if (st.tag && alive(name) && name.method("get_parent").invoke().handle.toString() === st.chest) shPut(st, name, [st.tag[0], st.tag[1], st.tag[2] + off * 0.02].concat(st.tag.slice(3)));
    if (st.badge && alive(badge)) shPut(st, badge, st.badge);
}
// a colour as the mod sends it: 0-9 per part, -1 = the player's own colour
function shPack(c) { return [0, 1, 2].reduce(function (n, i) { return n | Math.ceil(clamp(c[i], 0, 1) * 9) << i * 8; }, 0); }
function shUnpack(n) { return n < 0 ? null : [0, 8, 16].map(function (s) { return Math.min(9, n >> s & 255) / 9; }); }
// runs inside the OnEvent hook: other game parts use this event too, so it only looks
function shRecv(data, sender) {
    if (gKind(data) !== OBJS || gNum(gAt(data, 0)) !== sh.id || gKind(gAt(data, 1)) !== HASH || !take("shirts:" + sender, [1, 5], Date.now())) return;
    var h = new Il2Cpp.Object(gAt(data, 1)), get = function (k) { var v = h.method("get_Item").overload("System.Object").invoke(Il2Cpp.string(k)); return v && !v.isNull() ? v.handle : NULL; };
    var ints = function (a) { var out = []; if (gKind(a) === "System.Int32[]") for (var i = 0; i < Math.min(gLen(a), 16); i++) out.push(a.add(0x20 + i * 4).readS32()); return out; };
    var g = sh.got[sender], names = get("Shirts"), off = gNum(get("TagOffset"));
    if (!g) { g = sh.got[sender] = { names: [], col: [], fb: [], ids: null, cols: [], off: 0 }; log("shirts: " + actorName(sender) + " has GorillaShirts"); }
    if (Math.abs(off) <= 20) g.off = off;
    if (gKind(names) !== "System.String[]") return;
    g.col = ints(get("Colours")); g.fb = ints(get("Fallbacks")); g.names = []; g.ids = null;
    for (var i = 0; i < Math.min(gLen(names), 16); i++) g.names.push(gStr(gAt(names, i)));
}
function shKnown(g) {   // their shirts as ours
    g.ids = []; g.cols = [];
    g.names.forEach(function (id, i) {
        if (!sh.by[id]) id = "Default/" + (SH_FALL[g.fb[i]] || "");   // one we don't have
        if (sh.by[id] && g.ids.indexOf(id) < 0) { g.ids.push(id); g.cols.push(shUnpack(i < g.col.length ? g.col[i] : -1)); }
    });
}
function shSend(to, ids, col) {   // shortcut: keep() holds these small objects for good, free them if this ever sends often
    var lib = Il2Cpp.corlib, m = photonNet().method("RaiseEvent", 4);
    var list = function (kind, l, box) { var a = Il2Cpp.array(lib.class(kind), l.length); keep(a); l.forEach(function (v, i) { a.set(i, box ? box(v) : v); }); return a; };
    var H = keep(anyClass(HASH).new()), put = function (k, v) { H.method("set_Item").overload("System.Object", "System.Object").invoke(Il2Cpp.string(k), v); };
    put("Fallbacks", list("System.Int32", ids.map(function (id) { return sh.by[id].fb || 0; })));
    put("Colours", list("System.Int32", ids.map(function () { return col; })));
    put("Shirts", list("System.String", ids, function (v) { return Il2Cpp.string(v); }));
    var ro = keep(m.parameters[2].type.class.new());
    ro.field("TargetActors").value = list("System.Int32", to);
    m.invoke(SH_EV, list("System.Object", [keep(boxPrim("System.Int32", sh.id)), H]), ro, m.parameters[3].type.class.field("SendReliable").value);
}
function shStep(now) {
    if (now - sh.at < 250) return;
    sh.at = now;
    shList();
    shNet(now);
    if (!inRoomNow()) { sh.got = {}; sh.told = {}; }
    if (!sh.list.length) {   // the list is only fetched when somebody has a shirt on, or you open the page
        if (p.shOn && (p.shWorn || Object.keys(sh.got).some(function (a) { return sh.got[a].names.length; }))) shIndex();
        return;
    }
    if (!p.shOn) shClear();
    var mine = p.shOn ? shMine() : [], col = p.shCustom ? p.shCol.slice(0, 3) : null, seen = {}, loads = 0;
    var wear = function (r, ids, cols, off, me) {
        ids = ids.filter(function (id) { return sh.load[id] || !(now < sh.bad[sh.by[id].f + ".bin"]); });   // the others don't wait for one that can't be downloaded
        var h = r.handle.toString(), st = sh.rigs[h], key = ids.join("\n");
        if (!ids.length) return;
        seen[h] = 1;
        if (!st || st.key !== key || (st.gos.length && !alive(st.gos[0]))) {
            // one file per round (a missing one is downloaded first), so a full room doesn't freeze a frame. until then they keep what they had on
            if (!ids.every(function (id) { if (!sh.load[id] && !loads++) shLoad(id, sh); return sh.load[id]; })) return;
            shOn(r, ids, key, me); st = sh.rigs[h];
        }
        shLook(st, cols, off);
    };
    safe("shirts, mine", function () { wear(G.localRig, mine, mine.map(function () { return col; }), 0, true); });
    var here = otherRigs().map(function (r) { return { r: r, a: actorOf(rigNet(r)) }; });
    if (p.shOn && p.shOthers) here.forEach(function (o) { var g = sh.got[o.a]; if (g) safe("shirts, others", function () { if (!g.ids) shKnown(g); wear(o.r, g.ids, g.cols, g.off, false); }); });
    for (var h in sh.rigs) if (!seen[h]) shOff(h);
    // files nobody wears anymore
    var idle = Object.keys(sh.load).filter(function (id) { for (var k in sh.rigs) if (sh.rigs[k].key.split("\n").indexOf(id) >= 0) return false; return now - sh.load[id].at > 20000; });
    if (Object.keys(sh.load).length > 12) idle.forEach(function (id) { shFree(id, sh); });
    var ids = p.shShare ? mine : [], c = col ? shPack(col) : -1, key = ids.length ? ids.join("\n") + "|" + c : "";
    var to = now - sh.sentAt < 1000 ? [] : here.map(function (o) { return o.a; }).filter(function (a) { return a > 0 && (sh.told[a] || "") !== key; });
    if (!to.length) return;
    sh.sentAt = now;
    to.forEach(function (a) { sh.told[a] = key; });
    shSend(to, ids, c);
}
function shClear() { for (var h in sh.rigs) shOff(h); for (var id in sh.load) shFree(id, sh); }
// saved outfits: { w: shirts like shWorn, c: custom colour or null }, null = empty
var SH_SLOTS = 6;
function shSlots() {
    var a = opt(function () { return JSON.parse(p.shSlots); }, []), out = [];
    for (var i = 0; i < SH_SLOTS; i++) { var o = Array.isArray(a) ? a[i] : null; out.push(o && typeof o.w === "string" && o.w ? { w: o.w, c: Array.isArray(o.c) && o.c.length >= 3 ? o.c : null } : null); }
    return out;
}
function shName(id) { return id.split("/").slice(1).join("/"); }
function shSlotsDraw(ui, worn) {
    var a = shSlots(), i = sh.slot.v, o = a[i], put = function (v) { a[i] = v; p.shSlots = JSON.stringify(a); };
    ui.chips("Saved outfits##shslot", sh.slot, a.map(function (q, n) { var l = q ? q.w.split("\n") : 0; return l ? shName(l[0]) + (l.length > 1 ? " +" + (l.length - 1) : "") : "Slot " + (n + 1); }), { multi: false });
    if (o) {
        if (ui.button("Wear##shslot")) { p.shWorn = o.w; p.shCustom = !!o.c; if (o.c) p.shCol = o.c; }
        ui.sameLine(); if (ui.button("Delete##shslot")) put(null);
        if (worn.length) ui.sameLine();
    } else if (!worn.length) ui.textDisabled("empty. put shirts on first, then save them here");
    if (worn.length && ui.button((o ? "Replace" : "Save What I'm Wearing") + "##shslot")) put({ w: worn.join("\n"), c: p.shCustom ? p.shCol : null });
}
// every word has to be in the shirt's name, its pack or who made it
function shFind(rows, q) { var w = q.toLowerCase().split(/\s+/); return rows.filter(function (r) { var t = (r.s.id + " " + (r.s.by || "")).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }); }
function shPic(s) {
    if (!sh.pics || !ui.imageFromBytes) return null;
    if (sh.pic[s.f] === undefined) sh.pic[s.f] = opt(function () { return ui.imageFromBytes(sh.pics.slice(s.at, s.at + s.p)); }, null);
    return sh.pic[s.f];
}
function shDraw(ui) {
    var L = shList(), packs = [], worn = shMine();
    if (!sh.asked) shIndex();   // once per game start, for new shirts
    if (!L.length) { if (!sh.wait["index.json"]) shIndex(); ui.textDisabled(sh.wait["index.json"] ? "getting the shirt list..." : "couldn't get the shirt list, trying again soon"); return; }
    if (!sh.pics && !sh.wait["pics.bin"]) {
        var b = opt(function () { return File.readAllBytes(sh.dir + "pics.bin"); }, null);
        if (b && b.byteLength === sh.picsN) sh.pics = b; else shGet("pics.bin", sh.picsN);
    }
    if (!sh.rows) sh.rows = L.map(function (s) {   // getters: only the rows on screen load a picture
        return { s: s, label: shName(s.id), get sub() { return sh.wait[s.f + ".bin"] ? "downloading..." : "by " + (s.by || "?"); }, get icon() { return shPic(s); } };
    });
    L.forEach(function (s) { var k = s.id.split("/")[0]; if (packs.indexOf(k) < 0) packs.push(k); });
    WR.want = Date.now();
    if (WR.at && WR.rt) ui.image(WR.rt.t, 240, 240); else ui.textDisabled(WR.err || "preview loading...");
    ui.sliderFloat("Turn##sh", WR.turn, -180, 180);
    shSlotsDraw(ui, worn);
    ui.inputText("Search", sh.q);
    if (ui.chips("##shcat", sh.cat, ["Wearing " + worn.length].concat(packs), { multi: false })) sh.q.v = "";   // a pack ends the search
    var find = sh.q.v.trim(), pack = find ? "?" : packs[sh.cat.v - 1], rows = find ? shFind(sh.rows, find) : sh.rows.filter(function (q) { return pack ? q.s.id.indexOf(pack + "/") === 0 : worn.indexOf(q.s.id) >= 0; });
    if (find && ui.button("Clear Search (" + rows.length + " found)##sh")) sh.q.v = "";
    if (!rows.length) { ui.textDisabled(find ? "no shirt, pack or maker is called that" : "nothing on, pick a pack"); return; }
    var on = rows.map(function (q, i) { return worn.indexOf(q.s.id) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    sh.sel.v = on.slice();
    if (ui.listBox("##shlist" + (pack || ""), sh.sel, rows, { rows: 6, multi: true })) rows.forEach(function (q, i) { if ((on.indexOf(i) >= 0) !== (sh.sel.v.indexOf(i) >= 0)) shToggle(q.s); });
}

// ---- holdables: the PC mod HoldablePad. hold.py (Dumps/holdablepad) makes the files, they're kept and downloaded like the shirts.
// what you hold travels as the mod's own player properties: HP_Left / HP_Right = file name, "None" = empty ----
var hp = { list: [], by: {}, load: {}, held: {}, shots: [], at: 0, told: "", toldAt: 0, sel: [{ v: 0 }, { v: 0 }] };
function hpUse(t) {
    hp.list = t.list.filter(function (s) { return /^[0-9a-f]{12}$/.test(s.f) && s.n > 0 && s.n < 8e6 && typeof s.id === "string" && typeof s.name === "string"; });
    hp.by = {};
    hp.list.forEach(function (s) { hp.by[s.id] = s; });
}
function hpList() {   // the saved list right away, a new one once per game start
    if (!hp.read) { hp.read = true; opt(function () { hpUse(JSON.parse(File.readAllText(sh.dir + "hold.json"))); }, 0); }
    if (hp.list.length && hp.asked) return;
    hp.asked = true; shGet("hold.json", 0, function (b) { hpUse(JSON.parse(shText(b))); });
}
function hpTrail(up, q, L) {
    var go = keep(newGO("trail")), t = addComp(go, core().class("UnityEngine.TrailRenderer"));
    tr(go).method("SetParent", 2).invoke(up, false);
    tr(go).method("set_localPosition").invoke(q.at);
    t.method("set_time").invoke(q.s);
    t.method("set_startWidth").invoke(q.w);
    t.method("set_endWidth").invoke(0);
    t.method("set_sharedMaterial").invoke(L.mats[q.m]);
    return go;
}
function hpOff(k) {
    var st = hp.held[k]; delete hp.held[k];
    st.gos.concat(st.own.map(function (o) { return o.x; })).forEach(destroyNow);
}
function hpOn(k, r, s, me) {
    if (hp.held[k]) hpOff(k);
    var L = hp.load[s.id], st = hp.held[k] = { r: keep(r), s: s, me: me, L: L, gos: [], own: [], next: 0, n: 0 }, palm = shBones(r)["palm.01." + (s.l ? "L" : "R")];
    if (!palm) throw new Error("no palm for " + s.id);
    st.palm = keep(palm); st.flame = L.parts.filter(function (q) { return q.f !== undefined; });
    L.parts.forEach(function (q) {
        if (q.g || q.f) return;   // bullets, and the flame's other pictures
        var w = shPiece(palm, q.mesh), def = L.def[q.m], x = L.mats[q.m];
        st.gos.push(w.go);
        if (q.f === 0) st.F = keep(w.F);
        if (def.own) st.own.push({ x: x = shMat(def, L.tex[def.t]), own: def.own, a: def.c[3], n: 0, was: "" });
        w.R.method("set_sharedMaterial").invoke(x);
    });
    L.head.trail.forEach(function (q) { st.gos.push(hpTrail(palm, q, L)); });
    L.snd.forEach(function (q) {
        var a = addComp(st.gos[0], anyClass("UnityEngine.AudioSource"));
        a.method("set_clip").invoke(q.x);
        a.method("set_volume").invoke(q.v);
        a.method("set_spatialBlend").invoke(1);
        a.method("set_loop").invoke(q.k === "l");
        if (q.k === "g") st.bang = keep(a); else a.method("Play", 0).invoke();
    });
    log("holdables: " + (me ? "you hold " : rigName(r) + " holds ") + s.id);
}
function hpFire(st, g) {
    if (st.bang) st.bang.method("Play", 0).invoke();
    if (st.me && g.amp) G.tagger.method("StartVibration").invoke(st.s.l, g.amp, g.dur);
    if (hp.shots.length >= 24) return;
    var at = X(st.palm.method("TransformPoint", 1).invoke(g.at)), up = X(st.palm.method("get_up").invoke()), go = keep(newGO("bullet")), t = keep(tr(go));
    hp.shots.push({ go: go, t: t, at: at, v: mul3([up[0], up[1] - 0.18, up[2]], g.v), end: Date.now() + g.life * 1000 });
    t.method("SetPositionAndRotation", 2).invoke(at, getR(st.palm));
    st.L.parts.forEach(function (q) { if (q.g) shPiece(t, q.mesh).R.method("set_sharedMaterial").invoke(st.L.mats[q.m]); });
    if (g.trail) hpTrail(t, g.trail, st.L);
}
function hpFly(now, dt) {
    hp.shots = hp.shots.filter(function (b) {
        var step = mul3(b.v, dt), gone = now > b.end || !alive(b.go) || rayHit(b.at, norm3(step), len3(step));
        if (gone) { destroyNow(b.go); return false; }
        setP(b.t, b.at = add3(b.at, step)); b.v[1] -= 9.81 * dt;
        return true;
    });
}
function hpPlay(st, now) {   // the flame's pictures and the trigger
    var g = st.L.head.gun;
    if (!st.gos.length || !alive(st.gos[0])) return;
    if (st.F && now - (st.turned || 0) > 90) { st.turned = now; st.n = (st.n + 1) % st.flame.length; st.F.method("set_sharedMesh").invoke(st.flame[st.n].mesh); }
    if (!g || now < st.next || (st.me && menuUp())) return;   // in the menu the trigger clicks
    if (Number(st.r.field(st.s.l ? "leftIndex" : "rightIndex").value.field("calcT").value) < 0.65) return;
    st.next = now + g.cool * 1000;
    hpFire(st, g);
}
function hpSend(l, r) {
    var H = keep(anyClass(HASH).new()), put = H.method("set_Item").overload("System.Object", "System.Object");
    put.invoke(Il2Cpp.string("HP_Left"), Il2Cpp.string(l || "None"));
    put.invoke(Il2Cpp.string("HP_Right"), Il2Cpp.string(r || "None"));
    photonNet().method("get_LocalPlayer").invoke().method("SetCustomProperties", 3).invoke(H, NULL, NULL);
    hp.sent = true;
}
function hpStep(now, dt) {
    if (hp.shots.length) hpFly(now, dt);
    for (var h in hp.held) hpPlay(hp.held[h], now);
    if (now - hp.at < 250) return;
    hp.at = now;
    shList();
    var room = inRoomNow(), seen = {}, real = function (id) { return !!id && id !== "None"; };
    var theirs = !(room && p.hpOn && p.hpOthers) ? [] : otherRigs().map(function (r) { var v = {}; opt(function () { mcProps(rigNet(r), v); }, 0); return { r: r, l: v.HP_Left, d: v.HP_Right }; });
    if (p.hpOn && (p.hpL || p.hpR || theirs.some(function (o) { return real(o.l) || real(o.d); }))) hpList();
    var hold = function (r, id, left, me) {
        var s = hp.by[id], k = r.handle.toString() + (left ? "L" : "R"), st = hp.held[k];
        if (!s || s.l !== left) return;
        seen[k] = 1;
        if (st && st.s === s && !(st.gos.length && !alive(st.gos[0]))) return;
        if (!hp.load[id]) shLoad(id, hp);   // shortcut: stays loaded until the plugin is off, free unused ones if the list ever gets long
        if (hp.load[id]) hpOn(k, r, s, me);
    };
    if (p.hpOn) safe("holdables, mine", function () { hold(G.localRig, p.hpL, true, true); hold(G.localRig, p.hpR, false, true); });
    theirs.forEach(function (o) { safe("holdables, others", function () { hold(o.r, o.l, true, false); hold(o.r, o.d, false, false); }); });
    for (var k in hp.held) { var st = hp.held[k]; if (!seen[k]) hpOff(k); else if (st.own.length) shLook(st, [], 0); }
    var mine = p.hpOn && p.hpShare ? [p.hpL, p.hpR].map(function (id) { return hp.by[id] ? id : ""; }) : ["", ""], key = mine.join("") && mine.join("|");
    if (room && !hp.room) hp.told = hp.sent ? null : "";   // told again in every new room
    hp.room = room;
    if (!room || key === hp.told || now - hp.toldAt < 1000) return;
    hp.told = key; hp.toldAt = now;
    hpSend(mine[0], mine[1]);
}
function hpClear() {
    for (var k in hp.held) hpOff(k);
    hp.shots.forEach(function (b) { destroyNow(b.go); }); hp.shots = [];
    for (var id in hp.load) shFree(id, hp);
    if (hp.told) { hp.told = ""; hpSend("", ""); }
}
function hpDraw(ui) {
    shList(); hpList();
    if (!hp.list.length) { ui.textDisabled(sh.wait["hold.json"] ? "getting the list..." : "couldn't get the list, trying again soon"); return; }
    [["Left Hand", "hpL", true], ["Right Hand", "hpR", false]].forEach(function (q, n) {
        var l = hp.list.filter(function (s) { return s.l === q[2]; }), ref = hp.sel[n];
        ref.v = l.map(function (s) { return s.id; }).indexOf(p[q[1]]) + 1;
        if (ui.chips(q[0] + "##hp", ref, ["Nothing"].concat(l.map(function (s) { return s.name; })), { multi: false })) p[q[1]] = ref.v > 0 ? l[ref.v - 1].id : "";
    });
}

// ---- defensive: event guard + rate limiter + freeze watchdog + snap-back ----
// The hook sits on LoadBalancingClient.OnEvent: PhotonNetwork.OnEvent is only one of its listeners, so a drop there never
// reached RoomSystem, signals or map scripts. Voice chat is a second client and comes through here too.
// A bad event is renamed to DEAD_EV, which nothing listens to, instead of skipping the call: the game's function then never
// runs on top of JS, where a C# error would abort the game.
var DEAD_EV = 173, OBJS = "System.Object[]", HASH = "ExitGames.Client.Photon.Hashtable";
var rl = { on: false, cnt: {}, win: 0, dropped: 0, droppedBy: {}, ring: [], ringN: 0, me: -1, time: 0, lastTold: 0, told: 0, wipeAt: 0 };
// [per second, burst] for one player. far above what the game itself sends
var EV_RATE = { 52: [1, 3], 53: [1, 3], 176: [30, 60], 177: [30, 60], 180: [30, 60], 186: [30, 60], 199: [0.5, 3], 202: [3, 15] };
var ROOM_RATE = { 0: [20, 40], 1: [20, 40], 2: [0.5, 3], 3: [5, 10], 5: [5, 10], 6: [5, 10], 9: [5, 10], 12: [5, 10], 13: [1, 3], 14: [5, 10], 15: [20, 40] };
var RPC_RATE = {
    RPC_RequestCosmetics: [1, 4], RPC_UpdateCosmetics: [2, 8], RPC_UpdateCosmeticsWithTryon: [2, 8], RPC_UpdateCosmeticsWithTryonPacked: [2, 8],
    RPC_UpdateCosmeticsWithCollectablesPacked: [2, 8], RPC_InitializeNoobMaterial: [2, 6], RPC_PlaySplashEffect: [10, 20], RPC_PlayHandTap: [20, 40],
    CreateItemsRPC: [1, 4], JoinWithItemsRPC: [1, 12], PieceCreatedByShelfRPC: [15, 80],
    SendTableDataRPC: [120, 240],   // loading a block table or reactor is a real burst
};
var bucket = {}, voiceSeq = {}, kinds = {};
function take(key, rate, now, cost) {
    var b = bucket[key] || (bucket[key] = { n: rate[1], t: now });
    b.n = Math.min(rate[1], b.n + (now - b.t) * rate[0] / 1000); b.t = now;
    if (b.n < (cost || 1)) return false;
    b.n -= cost || 1;
    return true;
}
// raw reads: this runs for every event and the bridge is too slow for that
function gKind(o) {
    if (o.isNull()) return "";
    var k = o.readPointer(), id = k.toString();
    return kinds[id] || (kinds[id] = new Il2Cpp.Object(o).class.type.name);
}
function gLen(a) { return a.add(0x18).readU32(); }
function gAt(a, i) { return i < gLen(a) ? a.add(0x20 + i * 8).readPointer() : NULL; }
function gNum(o) {
    var k = gKind(o), v = k && o.add(0x10);
    return k === "System.Int32" ? v.readS32() : k === "System.Byte" ? v.readU8() : k === "System.Single" ? v.readFloat() : k === "System.Double" ? v.readDouble() : NaN;
}
function gStr(o) { return gKind(o) === "System.String" ? new Il2Cpp.String(o).content : ""; }
function gKey(hash, key) { return rl.hashGet(hash, key, NULL); }
function gVecMax(o) {
    if (gKind(o) !== "UnityEngine.Vector3") return NaN;
    var v = o.add(0x10);
    return Math.max(Math.abs(v.readFloat()), Math.abs(v.add(4).readFloat()), Math.abs(v.add(8).readFloat()));
}
function gBytes(o) {   // { n, at(i) } of a byte[] or Photon's pooled slice of one
    var k = gKind(o), slice = k === "ExitGames.Client.Photon.ByteArraySlice", buf = slice ? o.add(0x10).readPointer() : o, off = slice ? o.add(0x18).readS32() : 0;
    if ((!slice && k !== "System.Byte[]") || buf.isNull()) return null;
    var n = slice ? o.add(0x1c).readS32() : gLen(o);
    return off < 0 || n < 0 || off + n > gLen(buf) ? null : { n: n, at: function (i) { return buf.add(0x20 + off + i).readU8(); } };
}
// each check answers why the event has to go, or "" when it's fine
function guardRoom(data, sender, now) {
    if (gKind(data) !== OBJS || gLen(data) < 2) return "broken event";
    var sub = gNum(gAt(data, 1)), arg = gAt(data, 2);
    if (!(sub >= 0) || gKind(arg) !== OBJS) return "broken event";
    if (p.antiKick && (sub === 4 || sub === 10 || sub === 11)) return "kick";
    if (p.antiFling && (sub === 8 || (sub === 9 && gNum(gAt(arg, 2)) === rl.me))) return "fling";
    if (!p.guard) return "";
    if (sub === 3 && !(gNum(gAt(arg, 1)) <= 1)) return "loud sound";
    return ROOM_RATE[sub] && !take(sender + ":3:" + sub, ROOM_RATE[sub], now) ? "effect spam" : "";
}
function guardRpc(data, sender, now) {
    if (gKind(data) !== HASH) return "broken RPC";
    var id = gNum(gKey(data, 5)), name = id >= 0 ? rl.rpcs[id] : gStr(gKey(data, 3)), args = gKey(data, 4), has = gKind(args) === OBJS;
    if (!name) return "broken RPC";
    var arg = function (i) { return has ? gAt(args, i) : NULL; };
    if (p.modCheck && ((name === "OnHandTapRPC" && gNum(arg(4)) > 1000) || (name === "RPC_PlayHandTap" && gNum(arg(2)) > 1000))) mcHear(sender, "taps");
    if (p.antiFling && (name === "GrabbedByPlayer" || name === "DroppedByPlayer" || (name === "SetVelocity" && !(gVecMax(arg(2)) <= 30)))) return "fling";
    if (!p.guard) return "";
    if (name === "RemoteSingleDoorState" && !(gNum(arg(0)) >= 0)) return "crash";
    if (name === "RemoteCrittersActorGrabbedby" && gNum(arg(0)) === gNum(arg(1))) return "crash";
    if (name === "ArcadeGame_JoinGameData_RPC" && rl.time && !(Math.abs(gNum(arg(0)) - rl.time) <= 300)) return "crash";
    return take(sender + ":" + name, RPC_RATE[name] || [40, 80], now) ? "" : "RPC spam";
}
function guardEvent(code, data, sender, now) {
    if (code === 3) return guardRoom(data, sender, now);
    if (code === 200) return guardRpc(data, sender, now);
    if (code === 203) return p.antiKick ? "kick" : "";
    if (code === 180 && p.antiKick && gKind(data) === OBJS && gStr(gAt(data, 0)) === "leaveGame" && gNum(gAt(data, 1)) === rl.me) return "kick";
    if (!p.guard) return "";
    if (code === 176 || code === 177 || code === 186) { if (gKind(data) !== OBJS || gKind(gAt(data, 0)) !== "System.Int32") return "broken event"; }
    else if (code === 180) { if (gKind(data) !== OBJS || gKind(gAt(data, 0)) !== "System.String") return "broken event"; }
    else if (code === 202 || code === 204 || code === 207) {
        if (gKind(data) !== HASH) return "broken event";
        var id = gNum(gKey(data, 0));
        // PUN view ids are owner * 1000 + n
        if (code === 204 ? Math.floor(id / 1000) === rl.me : code === 207 && id !== sender) return "ghosting";
    }
    return EV_RATE[code] && !take(sender + ":" + code, EV_RATE[code], now) ? "event spam" : "";
}
// a voice stream announcement: the game casts these without checking, and a wrong type kills its voice handling
function voiceOk(d) {
    if (gKind(d).indexOf("System.Collections.Generic.Dictionary") !== 0) return false;
    var o = new Il2Cpp.Object(d), get = function (k) { return o.method("ContainsKey").invoke(k) ? o.method("get_Item").invoke(k).handle : NULL; };
    var is = function (k, kind) { return gKind(get(k)) === kind; };
    return is(1, "System.Byte") && is(11, "System.Byte") && !get(12).isNull() && gNum(get(10)) > 0 &&
        [2, 3, 4, 5].every(function (k) { return is(k, "System.Int32"); }) && [6, 7, 8, 9].every(function (k) { return is(k, "System.Int32") || is(k, ""); });
}
function guardVoice(code, data, sender, now) {
    if (code === 203) {
        var b = gBytes(data);
        if (!b || b.n < 3 || b.n > 500 || b.at(0) < 3 || b.at(0) > b.n) return "voice crash";
        // the receiver fills every gap in the numbering with an empty frame, so a gap costs as much as the frames it makes
        var key = sender + ":" + b.at(1), seq = b.at(2), gap = voiceSeq[key] === undefined ? 1 : (seq - voiceSeq[key]) & 255;
        voiceSeq[key] = seq;
        return take("v" + sender, [120, 150], now, gap < 1 || gap > 128 ? 1 : Math.min(gap, 16)) ? "" : "voice flood";
    }
    if (code !== 202) return "";
    if (gKind(data) !== OBJS || gLen(data) < 3) return "voice crash";
    var body = gAt(data, 2), f = gBytes(body);
    if (gNum(gAt(data, 0)) === 0) {   // stream control: 1 adds streams, 2 removes them. a player has one
        if (!take("c" + sender, [2, 10], now)) return "voice flood";
        var sub = gNum(gAt(data, 1)), n = sub === 1 && gKind(body) === OBJS ? gLen(body) : sub === 2 && f ? f.n : 0;
        if (n < 1 || n > 4) return "voice crash";
        for (var i = 0; sub === 1 && i < n; i++) if (!voiceOk(gAt(body, i))) return "voice crash";
        return "";
    }
    return !f || f.n < 1 || f.n > 500 ? "voice crash" : take("v" + sender, [120, 150], now) ? "" : "voice flood";
}
function checkEvent(ev, code, voice) {
    var rig = !voice && (code === 201 || code === 206);
    if (rig && !p.crashWatch) return "";
    var sender = rl.sender(ev, NULL), now = Date.now();
    if (!voice && p.crashWatch) { rl.ring[rl.ringN % 16] = { c: code, s: sender, t: now }; rl.ringN++; }
    if (rig || sender <= 0 || (!voice && sender === rl.me)) return "";
    if (p.modCheck && !voice && code < 200 && !MC_GAME_EV[code]) mcHear(sender, code);
    var own = voice ? null : code === PROJ_EV ? projRecv : code === COS_EV ? cosRecv : code === PLAT_EV ? platRecv : null;
    if (own) {
        safe(code === PROJ_EV ? "projectile recv" : code === COS_EV ? "cosmetics recv" : "platform recv", function () { own(new Il2Cpp.Object(ev), sender); });
        return "own";
    }
    if (!voice && p.rpcLimit) {
        if (now - rl.win > 1000) { rl.win = now; rl.cnt = {}; }
        if ((rl.cnt[sender] = (rl.cnt[sender] || 0) + 1) > p.rpcMax) return blocked(sender, "flood");
    }
    if (!voice && code === SH_EV && sh.id && p.shOn && p.shOthers) safe("shirts recv", function () { shRecv(rl.data(ev, NULL), sender); });
    if (!(p.guard || p.antiKick || p.antiFling)) return "";
    var data = rl.data(ev, NULL), why = voice ? (p.guard ? guardVoice(code, data, sender, now) : "") : guardEvent(code, data, sender, now);
    if (why && voice && gKind(data) === "ExitGames.Client.Photon.ByteArraySlice") rl.release(data, NULL);   // back to Photon's pool
    return why && blocked(voice ? "voice" : sender, why);
}
function blocked(who, why) {
    var d = rl.droppedBy[who] || (rl.droppedBy[who] = { n: 0 });
    d.n++; d.why = why; rl.dropped++;
    if (p.modCheck && who !== "voice") mcHear(who, why);
    return why;
}
// a voice stream announced with impossible settings gets normal ones, so its decoder is built safely
function voiceFix(info) {
    [[4, [8000, 12000, 16000, 24000, 48000], 24000], [8, [1, 2], 1], [12, [2500, 5000, 10000, 20000, 40000, 60000], 20000]].forEach(function (f) {
        var at = info.add(f[0]);
        if (f[1].indexOf(at.readS32()) < 0) { at.writeS32(f[2]); blocked("voice", "voice crash"); }
    });
}
// the game stores the rope part a player says they hold without checking it, and crashes on one the rope doesn't have
function ropeFix(args, nodesAt) {
    var nodes = args[0].add(nodesAt).readPointer(), bone = args[2].toInt32(), n = nodes.isNull() ? 0 : gLen(nodes);
    if (n < 1 || (bone >= 0 && bone < n)) return;
    args[2] = ptr(n - 1);
    blocked(args[1].toInt32(), "rope crash");
}
function rpcHookOn() {
    if (rl.on || rl.failed) return;
    rl.hooks = [];
    try {
        var E = anyClass("ExitGames.Client.Photon.EventData"), codeAt = E.field("Code").offset;
        var fn = function (m, ret, args) { return new NativeFunction(m.virtualAddress, ret, args, { exceptions: "propagate" }); };
        rl.sender = fn(E.method("get_Sender"), "int", ["pointer", "pointer"]);
        rl.data = fn(E.method("get_CustomData"), "pointer", ["pointer", "pointer"]);
        rl.hashGet = fn(anyClass(HASH).method("get_Item").overload("System.Byte"), "pointer", ["pointer", "uint8", "pointer"]);
        rl.release = fn(anyClass("ExitGames.Client.Photon.ByteArraySlice").method("Release"), "bool", ["pointer", "pointer"]);
        var list = photonNet().method("get_PhotonServerSettings").invoke().field("RpcList").value;
        rl.rpcs = [];
        for (var i = 0, n = list.method("get_Count").invoke(); i < n; i++) rl.rpcs.push(str(list.method("get_Item").invoke(i)));
        rl.main = photonNet().field("NetworkingClient").value.handle;
        rl.hooks.push(Interceptor.attach(anyClass("Photon.Realtime.LoadBalancingClient").method("OnEvent").virtualAddress, {
            onEnter: function (args) {
                var at = args[1].add(codeAt), code = at.readU8();
                if (code >= 220) return;
                try { if (checkEvent(args[1], code, !args[0].equals(rl.main))) at.writeU8(DEAD_EV); }
                catch (e) { if (!seenErr.guard) { seenErr.guard = String(e); log("guard: " + e); } }
            },
        }));
        rl.on = true;
        safe("rope guard", function () {
            var Rope = cs().class("GorillaLocomotion.Gameplay.GorillaRopeSwing"), nodesAt = Rope.field("nodes").offset;
            rl.hooks.push(Interceptor.attach(Rope.method("AttachRemotePlayer").virtualAddress, { onEnter: function (args) { if (p.guard) ropeFix(args, nodesAt); } }));
        });
        safe("voice guard", function () {
            rl.hooks.push(Interceptor.attach(anyClass("Photon.Voice.VoiceClient").method("onVoiceInfo").virtualAddress, { onEnter: function (args) { if (p.guard) voiceFix(args[5]); } }));
        });
        log("guard: on, " + rl.rpcs.length + " RPCs known");
    } catch (e) {
        rpcHookOff(); rl.failed = true;
        log("guard, rate limiter + watchdog unavailable: " + e);
        notify("The crash guard doesn't work in this game version", 6, "warn", "Guard");
    }
}
function rpcHookOff() { (rl.hooks || []).forEach(function (h) { h.detach(); }); rl.hooks = []; rl.on = false; }
function actorName(actor) {
    return opt(function () { return netName(netSys().method("GetNetPlayerByID").invoke(actor)); }, "") || ("#" + actor);
}
var wd = { lastNow: 0 };
var at = { last: null, selfAt: 0, inRoom: false, joinAt: 0 };
function defenseStep(dt, now) {
    var want = !!(p.guard || p.antiKick || p.antiFling || p.rpcLimit || p.crashWatch || p.projSync || p.cosSync || p.platSee || p.modCheck || (p.shOn && p.shOthers));
    if (want !== rl.on) { if (want) rpcHookOn(); else rpcHookOff(); }
    if (rl.on && now - d4.at > 1000) {
        d4.at = now;
        rl.me = opt(function () { return Number(netSys().method("get_LocalPlayerID").invoke()); }, -1);
        rl.time = opt(function () { return Number(photonNet().method("get_Time").invoke()); }, 0);
        rl.main = opt(function () { return photonNet().field("NetworkingClient").value.handle; }, rl.main);
        if (now - rl.wipeAt > 60000) { rl.wipeAt = now; bucket = {}; voiceSeq = {}; }   // players who left
    }
    if (rl.dropped > rl.told && now - rl.lastTold > 5000) {
        var who = [];
        for (var k in rl.droppedBy) who.push((k === "voice" ? "voice chat" : actorName(Number(k))) + " x" + rl.droppedBy[k].n + " (" + rl.droppedBy[k].why + ")");
        log("guard: blocked " + who.join(", "));
        notify("Blocked " + (rl.dropped - rl.told) + " bad events: " + who.join(", "), 4, "warn", "Guard");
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
        if (now - (at.roomAt || 0) > 250) { at.roomAt = now; at.room = opt(function () { return !!netSys().method("get_InRoom").invoke(); }, false); }
        var inRoom = at.room;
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

// ---- anticheat flags: the game keeps every flag it raised in this room in one list, this only reads it ----
var ACF_WHY = [[/far tag/, "tagged from too far away"], [/too many rpc/i, "sent too much at once"], [/kick attempt/, "tried to kick someone"], [/name ban/, "banned name"], [/^Long Name/, "name is too long"],
    [/others player names|othr plyr/, "changed someone else's data"], [/VoiceLink|voice link/, "bad voice stream"], [/detsroy/, "destroyed someone's objects"], [/InstantSpam|extinstantiate|creat/i, "spawned something they can't"], [/room|public|private|game mode/, "messed with the room"],
    [/projectile|impact|catch|invlProj/, "bad projectile"], [/when not a guardian/, "used guardian powers without being one"], [/weren't the master/, "acted as host without being it"],
    [/^inappropriate tag data being sent/, "sent bad data"], [/BANNED|admnbdge/, "has an item they shouldn't"], [/^msng/, "platform info missing"], [/^empty rig/, "no body"]];
var acf = { at: 0, seen: {} };
// what a game Dictionary (values) or HashSet holds. a free slot has a negative hash, the pointer is the last thing in a slot
function slotPtrs(o, arr, count) {
    var a = o.field(arr).value, n = o.field(count).value, out = [];
    if (!a || a.isNull()) return out;
    for (var i = 0, sz = a.elementSize; i < n; i++) {
        var e = a.elements.handle.add(i * sz);
        if (e.readS32() >= 0 && !e.add(sz - 8).readPointer().isNull()) out.push(new Il2Cpp.Object(e.add(sz - 8).readPointer()));
    }
    return out;
}
function acFlagStep(now) {
    if (!p.acFlags || now - acf.at < 250) return;
    acf.at = now;
    var ag = cs().class("MonkeAgent").field("instance").value, cur = {}, me = null;
    if (!ag || ag.isNull()) return;
    slotPtrs(ag.field("queuedReports").value, "_entries", "_count").forEach(function (set) {
        slotPtrs(set, "_slots", "_lastIndex").forEach(function (f) {
            var id = cstr(f.field("SusId").value), raw = cstr(f.field("SusReason").value), key = id + "|" + cstr(f.field("SusName").value) + "|" + raw;
            cur[key] = 1;
            if (acf.seen[key]) return;
            if (me === null) me = opt(function () { return cstr(localNet().method("get_UserId").invoke()); }, "");
            var mine = !!id && id === me, who = mine ? "you" : cstr(f.field("SusName").value).replace(/[<>]/g, "") || "someone", why = ACF_WHY.filter(function (w) { return w[0].test(raw); })[0];
            raw = raw.replace(/[<>]/g, "");
            log("anticheat flagged " + who + ": " + raw);
            notify(why ? why[1] + "\n" + raw : raw, 6, mine ? "error" : "warning", "Anticheat flagged " + who);
        });
    });
    acf.seen = cur;   // the game empties its list with every new room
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
// ---- refuse: game methods that do nothing while their toggle is on ----
// all of them return void or bool, so one empty callback answers "nothing" / "no" for every one
var REFUSE = {
    noKnock: ["GorillaLocomotion.GTPlayer.ApplyKnockback", "GorillaLocomotion.GTPlayer.ApplyClampedKnockback"],   // the second one is for Super Infection blasters
    // the first tells others you can't be grabbed, the second stops clients that grab anyway
    noGrabMe: ["TakeMyHand_HandLink.CanBeGrabbed", "TakeMyHand_HandLink.CheckFormLinkWithRemoteGrab"],
    noGroupPull: ["RoomSystem.SearchForNearby", "RoomSystem.SearchForElevator", "RoomSystem.SearchForShuttle"],
    noJoinTrig: ["GorillaNetworking.GorillaNetworkJoinTrigger.OnBoxTriggered", "GorillaNetworking.GorillaNetworkRankedJoinTrigger.OnBoxTriggered"],
    noQuitBox: ["GorillaQuitBox.OnBoxTriggered"],
    antiFling: ["SecondLookSkeleton.FloatPlayer", "SecondLookSkeleton.ChuckPlayer"],
};
var refused = {}, refuseCb = null;
function refuseStep() {
    for (var k in REFUSE) {
        var want = !!(p[k] || (k === "noKnock" && p.antiFling));
        if (want === !!refused[k]) continue;
        if (!want) { refuseOff(k); continue; }
        var on = refused[k] = [];
        if (!refuseCb) refuseCb = new NativeCallback(function () { return 0; }, "int", []);
        REFUSE[k].forEach(function (path) {
            safe(path, function () {
                var dot = path.lastIndexOf("."), addr = cs().class(path.slice(0, dot)).method(path.slice(dot + 1)).virtualAddress;
                Interceptor.replace(addr, refuseCb);
                on.push(addr);
            });
        });
        if (on.length < REFUSE[k].length) notify(defOf(k).label + (on.length ? " only partly works" : " doesn't work") + " in this game version", 4, "warn");
    }
}
function refuseOff(k) { refused[k].forEach(function (addr) { Interceptor.revert(addr); }); delete refused[k]; }

// ---- master watch: master being passed around, and a master that lags (it decides the tags) ----
var mw = { at: 0, id: -1, swaps: [], lag: false, since: 0 };
function masterStep(now) {
    if (!(p.masterSpam || p.tagLag) || now - mw.at < 100) return;
    mw.at = now;
    var pn = photonNet(), id = pn.method("get_InRoom").invoke() ? actorOf(pn.method("get_MasterClient").invoke()) : -1;
    if (id < 0) { mw.id = -1; mw.swaps = []; mw.lag = false; mw.since = 0; return; }
    if (mw.id >= 0 && id !== mw.id) mw.swaps.push(now);
    mw.id = id;
    mw.swaps = mw.swaps.filter(function (t) { return now - t < 3000; });
    if (p.masterSpam && mw.swaps.length >= 5) {
        mw.swaps = [];
        pn.method("Disconnect", 0).invoke();
        notify("Left: the master client kept changing", 6, "warn", "Master spam");
        return;
    }
    if (!p.tagLag) { mw.lag = false; mw.since = 0; return; }
    var rig = otherRigs().filter(function (r) { return actorOf(rigNet(r)) === id; })[0];   // none when you're master
    var late = !!rig && opt(function () {
        var h = rig.field("velocityHistoryList").value;   // empty right after their body respawns, and reading past the end closes the game
        return Number(h.method("get_Count").invoke()) > 0 ? Number(pn.method("get_Time").invoke()) - Number(h.method("get_Item").invoke(0).field("time").value) : 0;
    }, 0) > 0.8;
    if (late === mw.lag) { mw.since = 0; return; }
    if (!mw.since) mw.since = now;
    if (now - mw.since < (late ? 2000 : 3000)) return;
    mw.lag = late; mw.since = 0;
    notify(late ? "The master is lagging, tags count late" : "Tag lag is over", 4, late ? "warn" : "success", "Tag lag");
}
function port4Step(dt, now) {
    safe("refuse", refuseStep);
    safe("master watch", function () { masterStep(now); });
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
    safe("anticheat flags", function () { acFlagStep(now); });
    safe("volumes", function () { volumeStep(now); });
    safe("room info", function () { roomInfoStep(now, dt); });
    safe("tag feed", function () { tagFeedStep(now); });
    safe("ambush", function () { ambushStep(now); });
    safe("follow", function () { followStep(dt, now); });
}
function port4Clear() {
    for (var k in refused) refuseOff(k);
    rpcHookOff(); tagFeedOff(); volumeClear(); ambushClear();
    if (ri.tag) { destroyNow(ri.tag.go); ri.tag = null; }
    var d = defOf("targetSel"); if (d) d.label = "Target Player";
    at.last = null; wd.lastNow = 0;
}

// ------------------------------------------------------------------------------------------
// v3.5: ideas from the ii's Stupid Menu, hamburbur, external.lol and NotMonk mod lists, written from scratch for this plugin.
// Only things that change you or what you see.
// ------------------------------------------------------------------------------------------
var hm = { last: null, v: [[0, 0, 0], [0, 0, 0]] };
// how fast each hand moves next to your body (0 = left), so flying around doesn't count as moving your hands
function handMoves(dt) {
    if (!(p.airGrab || p.birdFly)) { hm.last = null; return; }
    var root = pos3(G.player), rel = [true, false].map(function (left) { return sub3(X(ctrlT(left).method("get_position").invoke()), root); });
    // a jump of 0.3 m in one frame is a snap turn or a teleport, not a hand
    hm.v = rel.map(function (r, i) { var d = hm.last ? sub3(r, hm.last[i]) : [0, 0, 0]; return dt > 0.001 && len3(d) < 0.3 ? mul3(d, 1 / dt) : [0, 0, 0]; });
    hm.last = rel;
}
function airGrabStep() {
    if (!p.airGrab) return;
    var held = [0, 1].filter(function (i) { return input.grip(i); });
    if (!held.length) return;
    var want = held.reduce(function (a, i) { return add3(a, mul3(hm.v[i], -p.airGrabPow / held.length)); }, [0, 0, 0]), cur = vel();
    setVel(add3(cur, mul3(sub3(want, cur), 0.5)));
}
function birdStep(dt) {
    if (!p.birdFly) return;
    var l = Math.max(0, -hm.v[0][1]), r = Math.max(0, -hm.v[1][1]), v = vel();
    if (l > 0.8 && r > 0.8) v = add3(v, add3([0, (l + r) * p.birdPow * dt, 0], mul3(flatNorm(fwdOf(headT())), (l + r) * p.birdPow * 0.4 * dt)));
    else if (v[1] < -2 && hm.last && len3(sub3(hm.last[0], hm.last[1])) > 0.9 * bodyScale()) v = [v[0], v[1] + (-2 - v[1]) * Math.min(1, 6 * dt), v[2]];   // arms out: glide
    else return;
    setVel(v);
}
var hold = { y: null, climb: [null, null] };
function holdStep() {
    if (p.airStuck && bindDown(p.airStuckBtn)) { setVel([0, 0, 0]); addForce([0, 9.81, 0], FM.accel); }
    if (!p.lockHeight) { hold.y = null; return; }
    var y = bodyPos()[1], v = vel();
    if (hold.y === null || Math.abs(y - hold.y) > 5) hold.y = y;   // further off = you teleported
    setVel([v[0], clamp((hold.y - y) * 5, -3, 3), v[2]]);
    addForce([0, 9.81, 0], FM.accel);
}
function climbStep(dt) {
    if (!p.climbAny) { hold.climb = [null, null]; return; }
    var pull = [0, 0, 0], n = 0;
    [true, false].forEach(function (left, i) {
        if (!input.grip(i)) { hold.climb[i] = null; return; }
        var at = X(ctrlT(left).method("get_position").invoke());
        if (!hold.climb[i]) { if (!handTouching(left)) return; hold.climb[i] = at; }
        pull = add3(pull, sub3(hold.climb[i], at)); n++;
    });
    if (!n || dt < 0.001) return;
    var v = mul3(pull, 0.5 / n / dt), l = len3(v);
    setVel(l > 12 ? mul3(v, 12 / l) : v);
}
function swimStep(dt) {
    if (!p.fastSwim || !G.player.method("get_InWater").invoke()) return;
    var v = vel(), l = len3(v);
    if (l > 0.5 && l < p.swimMax) setVel(mul3(v, Math.min(p.swimMax / l, 1 + 2 * dt)));
}
// the game's own surface table: how slippery each material is. a hook on the slide check could take the game down when it throws
var slip = { on: "Normal", items: null, was: null };
function slipSet(mode) {
    if (slip.was) {
        for (var i = 0; i < slip.was.length; i++) { var o = slip.items.elements.handle.add(i * 0x28); o.add(0x18).writeU8(slip.was[i][0]); o.add(0x1c).writeFloat(slip.was[i][1]); }
        G.player.field("defaultSlideFactor").value = slip.base;
        slip.was = null;
    }
    slip.on = mode;
    if (mode === "Normal") return;
    var list = G.player.method("get_materialData").invoke(), n = Number(list.method("get_Count").invoke()), items = list.field("_items").value;
    if (items.elementSize !== 0x28) throw new Error("surface table changed");
    slip.items = items; keep(new Il2Cpp.Object(items.handle)); slip.base = Number(G.player.field("defaultSlideFactor").value); slip.was = [];
    for (var k = 0; k < n; k++) {
        var e = items.elements.handle.add(k * 0x28);
        slip.was.push([e.add(0x18).readU8(), e.add(0x1c).readFloat()]);
        e.add(0x18).writeU8(1); e.add(0x1c).writeFloat(mode === "All Ice" ? 1 : 0);
    }
    G.player.field("defaultSlideFactor").value = mode === "All Ice" ? 1 : 0;
}
function slipStep() { if (p.slip !== slip.on) { try { slipSet(p.slip); } catch (e) { slip.on = p.slip; throw e; } } }

// ---- macro: record a run, play it back ----
var mac = { rec: [], recOn: false, from: 0, i: 0 };
function macroStep(now) {
    if (!p.macro) { mac.recOn = false; mac.from = 0; return; }
    var rec = bindDown(p.macroRecBtn), play = !rec && bindDown(p.macroPlayBtn);
    if (rec) {
        if (!mac.recOn) { mac.recOn = true; mac.rec = []; mac.at = now; }
        if (now - mac.at < 60000) mac.rec.push({ t: now - mac.at, body: bodyPos(), l: pos3(G.leftHand), r: pos3(G.rightHand), v: vel() });
        return;
    }
    if (mac.recOn) { mac.recOn = false; notify("Macro saved, " + (mac.rec[mac.rec.length - 1].t / 1000).toFixed(1) + " s"); }
    if (!play || !mac.rec.length) { mac.from = 0; return; }
    if (!mac.from) { mac.from = now; mac.i = 0; }
    if (mac.i >= mac.rec.length) return;   // done, let go to run it again
    while (mac.i < mac.rec.length - 1 && mac.rec[mac.i + 1].t <= now - mac.from) mac.i++;
    var s = mac.rec[mac.i];
    teleportTo(s.body);
    tr(G.leftHand).method("set_position").invoke(s.l); tr(G.rightHand).method("set_position").invoke(s.r);
    setVel(s.v);
    if (mac.i === mac.rec.length - 1) mac.i++;
}

// ---- teleport to a map: the places the game's own alarm clock can wake you up in ----
var trip = null;
function rawInt(o, field) { return o.handle.add(o.class.field(field).offset).readS32(); }
function mapGo() {
    if (!init()) throw new Error("not ready");
    var zone = MAPS[p.mapSel], spot = null, zones = null;
    var am = cs().class("GorillaTagScripts.Subscription.AlarmClocks.AlarmClockManager").method("get_Instance").invoke();
    var clocks = am && !am.isNull() ? am.field("_clockData").value : null;
    for (var i = 0; clocks && i < clocks.length && !spot; i++) {
        var c = clocks.get(i), z = c.field("Zones").value, sp = c.field("SpawnPoint").value;
        if (!z || z.isNull() || !z.length || z.elements.handle.readS32() !== zone || !sp || sp.isNull()) continue;
        if (c.field("VIMOnly").value) { notify(p.mapSel + " is for VIM members"); return; }
        spot = X(sp.method("get_position").invoke()); zones = z;
    }
    var pc = staticInstance(cs().class("GorillaNetworking.PhotonNetworkController")), list = pc.field("allJoinTriggers").value, door = null;
    for (var k = 0, n = Number(list.method("get_Count").invoke()); k < n && !door; k++) { var t = list.method("get_Item").invoke(k); if (alive(t) && rawInt(t, "zone") === zone) door = t; }
    if (!spot && !door) { notify("The game has no spawn point for " + p.mapSel); return; }
    if (!zones) { zones = Il2Cpp.array(cs().class("GTZone"), 1); zones.elements.handle.writeS32(zone); }
    var zm = cs().class("ZoneManagement");
    zm.method("SetActiveZones").invoke(zones);
    if (door && !p.noJoinTrig) door.method("OnBoxTriggered").invoke();   // same room switch as walking in
    trip = { to: spot || pos3(door), zone: zone, name: p.mapSel, at: Date.now() };
}
function tripStep(now) {
    if (!trip) return;
    setVel([0, 0, 0]);   // the old map unloads under your feet
    if (now - trip.at < 500) return;
    var zm = cs().class("ZoneManagement").field("instance").value, late = now - trip.at > 10000;
    if (zm.method("AnyActiveLoadOps").invoke() && !late) return;
    var t = trip; trip = null;
    teleportTo(t.to);
    if (late) notify(t.name + " is still loading");
}

// every loaded object of a class, looked up again every 2 s. the list holds them in memory until then, so one the game threw away can still be asked if it's alive
var scene = {};
function sceneDrop(name) {
    var s = scene[name]; delete scene[name];
    if (s && s.pin) gcFree(s.pin);
}
function sceneList(name, now) {
    var s = scene[name];
    if (s && now - s.at < 2000) return s.list;
    sceneDrop(name);
    s = scene[name] = { at: now, list: findObjs(cs().class(name)), pin: null };
    if (s.list) s.pin = gcHold(s.list);
    return s.list;
}

// ---- Super Infection: your own gadgets never run out ----
var si = { at: 0, on: false, yo: {} };
function siUses(o, name) { var c = o.field(name).value; if (Number(c.field("usesRemaining").value) <= 0) c.method("Reset").invoke(); }
var SI_FILL = {
    SIGadgetWristJet: function (o) { o.field("currentFuel").value = o.field("fuelSize").value; },
    SIGadgetTentacleArm: function (o) { o.field("currentFuel").value = o.field("fuelSize").value; },
    SIGadgetPlatformDeployer: function (o) { o.field("remainingRechargeTime").value = 0; },
    SIGadgetAirJuke: function (o) { siUses(o, "_groundedUseCounter"); },
    SIGadgetAirGrab: function (o) { siUses(o, "_groundedUseCounter"); },
    SIGadgetLaserZipline: function (o) { o.field("coolingDownUntilTimestamp").value = 0; siUses(o, "groundedCooldown"); },
    SIGadgetDashYoyo: function (o) {
        var f = o.field("_cooldownDuration"), was = Number(f.value);
        if (was > 0.2) { si.yo[o.handle.toString()] = was; f.value = 0.2; }
    },
};
function siOff() {
    var list = scene.SIGadget && scene.SIGadget.list;
    for (var i = 0; list && i < list.length; i++) { var o = list.get(i), was = si.yo[o.handle.toString()]; if (was && alive(o)) o.field("_cooldownDuration").value = was; }
    si.yo = {}; si.on = false; sceneDrop("SIGadget");
}
function siStep(now) {
    if (!p.siInf) { if (si.on) siOff(); return; }
    if (now - si.at < 100) return;
    si.at = now; si.on = true;
    var mgr = cs().class("SuperInfectionManager").field("activeSuperInfectionManager").value;
    if (!mgr || mgr.isNull()) { sceneDrop("SIGadget"); return; }
    var list = sceneList("SIGadget", now);
    for (var i = 0; list && i < list.length; i++) {
        var o = list.get(i), fill = SI_FILL[o.class.name];
        if (fill && alive(o) && (o.field("activatedLocally").value || o.method("IsEquippedLocal").invoke())) fill(o);
    }
}

// ---- messing with the map: everyone sees these. the rates stay low so they annoy people without lagging the room ----
var mess = { door: {}, lift: 0, open: false, rope: 0, spin: 0, ask: {} };
function randTurn() { return euler(Math.random() * 360, Math.random() * 360, Math.random() * 360); }
function inRoomNow() { return !!photonNet().method("get_InRoom").invoke(); }
// a door only listens to Opening while closed and to Closing while open, so follow what it's doing
function doorStep(now) {
    if (!p.doorSpam) return;
    var list = sceneList("GTDoor", now);
    for (var i = 0; list && i < list.length; i++) {
        var d = list.get(i), k = d.handle.toString();
        if (now - (mess.door[k] || 0) < 600 || !alive(d)) continue;
        var st = rawInt(d, "currentState"), next = st === 0 ? 5 : st === 3 || st === 6 ? 2 : 0;   // closed: open it, open / held open: close it
        if (!next) continue;
        mess.door[k] = now;
        if (!inRoomNow()) { d.method("ChangeDoorStateShared").invoke(next); return; }
        var pv = d.field("photonView").value;
        pickM(pv, pv.class, "RPC", 3, function (ps) { return ps[1].type.name === "Photon.Pun.RpcTarget"; })
            .invoke(Il2Cpp.string("ChangeDoorState"), 5, Il2Cpp.array(Il2Cpp.corlib.class("System.Object"), [boxIt({ i: next })]));   // 5 = everyone, through the server
        return;   // one a frame
    }
}
function liftStep(now) {
    if (!p.liftSpam || now - mess.lift < 900) return;
    mess.lift = now;
    var K = cs().class("GRElevatorManager"), m = K.field("_instance").value;
    if (!alive(m)) return;
    mess.open = !mess.open;
    K.method("ElevatorButtonPressed").invoke(mess.open ? 4 : 5, rawInt(m, "currentLocation"));   // the open and close buttons, never a destination
}
// other games only believe rope pulls from within 5 m, and a rope with somebody on it would throw them
function ropeStep(now) {
    if (!p.ropeSpaz || now - mess.rope < 200) return;
    mess.rope = now;
    var list = sceneList("GorillaLocomotion.Gameplay.GorillaRopeSwing", now), me = bodyPos(), near5 = [];
    if (!list) return;
    var busy = otherRigs().map(function (r) { var c = r.field("currentRopeSwing").value; return c && !c.isNull() ? c.handle.toString() : ""; });
    for (var i = 0; i < list.length; i++) {
        var r = list.get(i);
        if (!alive(r) || busy.indexOf(r.handle.toString()) >= 0) continue;
        var nodes = r.field("nodes").value;
        for (var b = nodes.length - 1; b > 0; b -= 3) if (len3(sub3(pos3(r.method("GetBone").invoke(b)), me)) < 4.5) { near5.push([r, b]); break; }
    }
    if (!near5.length) return;
    var pick = near5[Math.floor(Math.random() * near5.length)], ang = Math.random() * Math.PI * 2;
    cs().class("GorillaLocomotion.Gameplay.RopeSwingManager").method("get_instance").invoke()
        .method("SendSetVelocity_RPC").invoke(pick[0].field("ropeId").value, pick[1], [Math.cos(ang) * 18, 4, Math.sin(ang) * 18], true);
}
function shake(o) { var t = tr(o); t.method("SetPositionAndRotation", 2).invoke(add3(X(t.method("get_position").invoke()), [0, 1, 2].map(function () { return (Math.random() - 0.5) * 0.3; })), randTurn()); }
function askFor(o, now, ask) { var k = o.handle.toString(); if (now - (mess.ask[k] || 0) > 1500) { mess.ask[k] = now; ask(); } }
function spazStep(now) {
    if (!(p.gliderSpaz || p.bugSpaz) || now - mess.spin < 60) return;
    mess.spin = now;
    var on = inRoomNow();
    if (p.gliderSpaz) {
        var list = sceneList("GliderHoldable", now);
        for (var i = 0; list && i < list.length; i++) {
            var g = list.get(i);
            if (!alive(g) || Number(g.field("syncedState").value.field("riderId").value) !== -1) continue;   // someone is flying it
            if (!on || g.method("get_IsMine").invoke()) shake(g);
            else askFor(g, now, function () { g.method("OnHover").invoke(NULL, NULL); });   // the game asks for a glider when a hand gets close
        }
    }
    if (p.bugSpaz) {
        bugCache(now);
        (jk.bugs || []).concat(jk.bat ? [jk.bat] : []).forEach(function (b) {
            if (!alive(b) || [0, 128].indexOf(rawInt(b, "currentState")) < 0) return;   // someone is holding it
            var w = b.field("worldShareableInstance").value;
            if (!on || (alive(w) && w.field("guard").value.method("get_isMine").invoke())) shake(b);
            else if (alive(w)) askFor(b, now, function () { b.method("WorldShareableRequestOwnership").invoke(); });
        });
    }
}

// ---- looks ----
var look = { rain: false, fog: false, fogAt: 0 };
function lookStep(now, off) {
    var noRain = !off && !!p.noRain, noFog = !off && !!p.noFog;
    if (noRain !== look.rain) {
        var m = cs().class("BetterDayNightManager").field("instance").value;
        if (noRain) m.method("SetFixedWeather").invoke(0, true); else m.method("ClearFixedWeather").invoke(true);
        look.rain = noRain;
    }
    if (noFog ? now - look.fogAt < 1000 : !look.fog) return;
    look.fogAt = now; look.fog = noFog;
    var Z = cs().class("GorillaTag.Rendering.ZoneShaderSettings"), Sh = core().class("UnityEngine.Shader");
    if (noFog) pickM(Sh, Sh, "SetGlobalColor", 2, function (ps) { return ps[0].type.name === "System.Int32"; }).invoke(Z.field("groundFogColor_shaderProp").value, [0, 0, 0, 0]);
    else { var z = Z.method("get_activeInstance").invoke(); if (alive(z)) z.method("ApplyValues").invoke(); }
}
// staff items are left out on purpose, same as the other anti staff mods
var RARE = { "LBADE.": "Finger Painter badge", "LBAGS.": "Illustrator badge", "LBANI.": "Creator badge", "LBARJ.": "GT Winner item", "LMAWP.": "Gold Lemming" };
var rare = { at: 0, told: {} };
function rareStep(now) {
    if (!p.rareAlert || now - rare.at < 2000) return;
    rare.at = now;
    otherRigs().forEach(function (r) {
        var set = r.field("_playerOwnedCosmetics").value, net = rigNet(r);
        if (!set || set.isNull() || !net || net.isNull()) return;
        var who = netPlayerInfo(net), key = who.uid || who.name;
        for (var id in RARE) {
            if (rare.told[key + id] || !set.method("Contains").invoke(Il2Cpp.string(id))) continue;
            rare.told[key + id] = 1;
            notify(who.name + " has the " + RARE[id], 6, "success", "Rare cosmetic");
        }
    });
}
// Weeping Angel: somebody within 20 m has you in the middle of their view
function watched() {
    var me = bodyPos();
    return otherRigs().some(function (r) {
        var h = r.field("head").value.field("rigTarget").value, d = sub3(me, X(h.method("get_position").invoke()));
        return len3(d) < 20 && dot3(norm3(d), fwdOf(h)) > 0.75;
    });
}
function port5Step(dt, now) {
    safe("hand speed", function () { handMoves(dt); });
    safe("air grab", airGrabStep);
    safe("bird fly", function () { birdStep(dt); });
    safe("climb anything", function () { climbStep(dt); });
    safe("fast swim", function () { swimStep(dt); });
    safe("hold still", holdStep);
    safe("surfaces", slipStep);
    safe("macro", function () { macroStep(now); });
    safe("map teleport", function () { try { tripStep(now); } catch (e) { trip = null; throw e; } });
    safe("infinite gadgets", function () { siStep(now); });
    safe("door spam", function () { doorStep(now); });
    safe("elevator spam", function () { liftStep(now); });
    safe("rope spaz", function () { ropeStep(now); });
    safe("glider and bug spaz", function () { spazStep(now); });
    safe("weather and fog", function () { lookStep(now); });
    safe("rare cosmetics", function () { rareStep(now); });
}
function port5Clear() {
    trip = null;
    [function () { slipSet("Normal"); }, siOff, function () { lookStep(Date.now(), true); }, function () { Object.keys(scene).forEach(sceneDrop); }].forEach(function (f) { try { f(); } catch (e) { log("v3.5 cleanup: " + e); } });
}

// ------------------------------------------------------------------------------------------
// frame loop
// ------------------------------------------------------------------------------------------
var last = Date.now();
onFrame(function () {
    var now = Date.now(); var dt = Math.min(0.1, (now - last) / 1000); last = now; lastDt = dt;
    frameStart(now);
    if (!init()) return;
    cost.frames++;
    if (now - cost.from > 60000) { if (cost.from) log("ms per frame: " + costText(8) + (p.compOn ? " (computer " + ((cost.by.computer || 0) / cost.frames).toFixed(2) + ")" : "")); if (cost.from) opt(function () { perf(); }, 0); cost.by = {}; cost.frames = 0; cost.from = now; }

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
    safe("platform sync", function () { platNetStep(now); });
    safe("cosmetics sync", function () { cosSyncStep(now); });
    safe("throwable", function () { throwStep(now); });
    safe("guns", gunsStep);
    safe("extra", function () { extraStep(dt); });
    safe("splash", function () { splashStep(now); });
    safe("nametags", nameTagStep);
    safe("computer", function () { computerStep(dt, now); });
    safe("leaderboards", function () { boardsStep(now); });
    safe("shirts", function () { shStep(now); });
    safe("holdables", function () { hpStep(now, dt); });
    safe("joins", function () { joinStep(now); });
    safe("menu users", function () { hereStep(now); });
    safe("mod checker", function () { mcStep(now); });
    safe("modded lobbies", function () { moddedStep(now); });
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
    safe("port5", function () { port5Step(dt, now); });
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
    undo(function () { platsClear(); });
    undo(function () { platNetClear(); });
    undo(function () { if (clipped) setColliders(true); });
    undo(toysClear);
    undo(modHookOff);
    undo(espClear);
    undo(arrowsClear);
    undo(gunClear);
    undo(chamsRestore);
    undo(aimClear);
    undo(tagsClear);
    undo(compRestore);
    undo(lbClear);
    undo(shClear);
    undo(hpClear);
    undo(hereDrop);
    undo(allowHookOff);
    try { portClear(); } catch (e) { log("port cleanup: " + e); }
    try { port2Clear(); } catch (e) { log("port2 cleanup: " + e); }
    try { jokerClear(); } catch (e) { log("joker cleanup: " + e); }
    try { port4Clear(); } catch (e) { log("port4 cleanup: " + e); }
    undo(port5Clear);
    undo(function () { if (handClip) { pl.field("leftHandHolding").value = false; pl.field("rightHandHolding").value = false; handClip = false; } });
    undo(function () { if (cpObj) { G.UObject.method("Destroy", 1).invoke(cpObj); cpObj = null; } });
    undo(function () { if (slideOn) pl.field("slideControl").value = G.base.slide; });
    undo(function () { if (noWindOn) { var wo = gfind("Environment Objects/LocalObjects_Prefab/Forest/Environment/Forest_ForceVolumes/"); if (wo && !wo.isNull()) wo.method("SetActive", 1).invoke(true); } });
    undo(thrAway);
    undo(projDrop);
    undo(function () { if (speedOn) { pl.field("maxJumpSpeed").value = G.base.maxJump; pl.method("set_jumpMultiplier").invoke(G.base.jump); } });
    undo(function () { if (velOn) { pl.field("velocityLimit").value = G.base.velLimit; pl.field("slideVelocityLimit").value = G.base.slideLimit; } });
    undo(function () { if (arms.now !== 1) armsTo(1); });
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
    var K = core().class("UnityEngine.RenderTexture"), t = K.alloc(), ctor = null, pin = gcHold(t);
    K.methods.forEach(function (m) { if (!ctor && m.name === ".ctor" && m.parameterCount === 3 && m.parameters.every(function (q) { return q.type.name === "System.Int32"; })) ctor = m; });
    ctor.bind(t).invoke(size, size, depth);
    t.method("set_hideFlags").invoke(32); // DontUnloadUnusedAsset: survives map loads
    t.method("Create").invoke();
    return { t: t, pin: pin };
}
function wrKill(o) { try { core().class("UnityEngine.Object").method("Destroy", 1).invoke(o); } catch (e) {} }
function wrFree() {
    if (WR.go) wrKill(WR.go);
    Object.keys(WR.pics).map(function (k) { return WR.pics[k]; }).concat([WR.rt]).forEach(function (x) { if (x) { try { x.t.method("Release").invoke(); } catch (e) {} wrKill(x.t); gcFree(x.pin); } });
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
    hereAsk(ui);
    playerTree(ui);
    if (G.ok && ui.collapsingHeader("Cosmetics Switcher", false)) wrDraw(ui);
    if (G.ok && p.shOn && ui.collapsingHeader("Shirts", false)) shDraw(ui);
    if (G.ok && p.hpOn && ui.collapsingHeader("Holdables", false)) hpDraw(ui);
    if (G.ok && p.modCheck && ui.collapsingHeader("Mod Checker", false)) mcDraw(ui);
    if (!ui.collapsingHeader("Status", false)) return;
    ui.text("init: " + (G.ok ? "ok" : ("not ready" + (G.initErr ? " - " + G.initErr : ""))));
    if (G.ok) {
        var mgr = null, rigsN = -1;
        try { mgr = tagManager(); } catch (e) {}
        try { rigsN = otherRigs().length; } catch (e) {}
        ui.text("tag manager: " + (mgr ? mgr.class.name : "none (not an infection room)") + "   other rigs: " + rigsN);
    }
    ui.text("menu users: " + hereState(Date.now()));
    var keys = Object.keys(seenErr);
    if (keys.length) { ui.text("errors (first time each):"); keys.slice(0, 8).forEach(function (k) { ui.text(" " + k + ": " + String(seenErr[k]).slice(0, 70)); }); }
    else ui.text("errors: none so far");
    ui.text("slowest, ms per frame: " + costText(5));
    if (p.compOn) ui.text("computer: " + (comp.own ? "our screen" : "the game's screen") + "  " + comp.terms.filter(function (c) { return c.on; }).length + " of " + comp.terms.length + " computers  text writes " + comp.writes);
});

log("gorilla tag plugin v3.5 loaded");

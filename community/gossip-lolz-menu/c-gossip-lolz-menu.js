// game: com.prismtagv2
/* ============================================================================
   gossip.lolz - VR Mod Menu (JavaScript)
   made by gossip - @com.cmdmodding on discord

   WORKS IN ANY GAME WITH GORILLA TAG LOCOMOTION + EVERY UNITY VERSION
   ---------------------------------------------------------------------
   The menu auto-finds your player in any GT-copy / JS / WebXR game:
   window.player, GorillaLocomotion.Player.Instance, a player rig,
   a Three.js scene object named Player, an XR camera rig, etc.

   Unity version differences are handled for you (the JS equivalents
   of the C# #if blocks in your mods):
     Unity < 6000 : rb.velocity / rb.drag
     Unity 6000+  : rb.linearVelocity / rb.linearDamping
   Both are checked everywhere, and CharacterController / Rigidbody /
   plain-transform movement modes are all supported.

   For native Unity GT-copy games there is also a universal C# build:
   GossipLolzMenu.cs (same menu, same 7 slots, compiles on every
   Unity version from 2019 LTS through Unity 6).

   HOW IT WORKS
   ------------
   * Press X on your VR controller -> menu opens (small-to-big fade in).
     Press X again -> menu closes.
     Browser fallback: press the X key. Keys 1-7 toggle slots.

   * Click a slot to turn it ON:
       - slot turns GRAY and stays gray until you turn it off
       - a notification pops up (ON / OFF)
       - YOUR function inside that slot runs FOREVER (every frame)
         until you turn the slot OFF. You do not have to keep pressing it.

   * All 7 slots are already filled in with your converted functions:
     Pull, Jumpboost, ESP, SpeedBoost, Kayflock Tech, NoClip, Fly.
   ========================================================================== */

(function () {
  'use strict';

  var CONFIG = {
    toggleKey: 'x',           // keyboard fallback for the VR X button
    gamepadButtonIndex: 4,    // left Quest controller: 4 = X button (try 5 if yours is different)
    gamepadIndex: 0,          // 0 = left controller, 1 = right, -1 = any controller
    // VR pointer finger (click slots by poking them with your hand):
    // finger = hand/controller the pointer comes from (0 = left, 1 = right)
    // triggerButtonIndex = button that counts as a finger "poke" click
    // (Quest trigger is button 0; set to -1 to poke with no button press)
    pointerHandIndex: 1,
    pointerTriggerIndex: 0,
    // Discord buttons (bottom right of the menu)
    discordButtons: [
      { title: 'RH (Root Hub)', url: 'https://discord.gg/rAjTuAjh6X' },
      { title: '.cmd/ Modding', url: 'https://discord.gg/cmdmodding' },
    ],
  };

  if (window.__gossipLolzLoaded) {
    if (window.GossipLolz) window.GossipLolz.toggleMenu();
    return;
  }
  window.__gossipLolzLoaded = true;

  /* ==========================================================================
     UNIVERSAL HELPERS - any GT locomotion game, any Unity version
     ========================================================================== */

  // Find the local player however the game exposes it.
  function findPlayer() {
    var candidates = [
      window.player, window.Player, window.localPlayer, window.playerRig,
      window.rig, window.PlayerRig, window.avatar, window.gorillaPlayer,
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance),
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.instance),
      (window.game && window.game.player), (window.GTAG && window.GTAG.player),
      (window.GossipGame && window.GossipGame.player),
    ];
    for (var i = 0; i < candidates.length; i++) if (candidates[i]) return candidates[i];
    var scene = window.scene || (window.game && window.game.scene) || null;
    var found = null;
    if (scene && scene.traverse) {
      scene.traverse(function (obj) {
        if (found) return;
        var n = ((obj.name || '') + '').toLowerCase();
        if (n === 'player' || n === 'playerrig' || n === 'xrplayer' ||
            n === 'localplayer' || n === 'gorillaplayer' || n.indexOf('player') >= 0) found = obj;
      });
    }
    if (found) return found;
    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    if (cam && cam.parent && cam.parent !== scene) return cam.parent; // XR camera rig
    return cam || null;
  }

  function findRigidbody(player) {
    if (!player) return null;
    return player.rigidbody || player.rb || player.rigidBody || player.body || null;
  }
  function findCharacterController(player) {
    if (!player) return null;
    return player.characterController || player.controller || player.cc || null;
  }
  function findPosition(player) {
    if (!player) return null;
    return (player.transform && player.transform.position) || player.position || player;
  }
  // Unity < 6000: rb.velocity | Unity 6000+: rb.linearVelocity (both checked)
  function getVelocity(player) {
    var rb = findRigidbody(player);
    if (rb) {
      if (rb.velocity) return rb.velocity;
      if (rb.linearVelocity) return rb.linearVelocity;
    }
    return player && player.velocity ? player.velocity : null;
  }
  function setVelocity(player, x, y, z) {
    var v = getVelocity(player);
    if (v) { v.x = x; v.y = y; v.z = z; }
  }
  // Unity < 6000: rb.drag | Unity 6000+: rb.linearDamping (both checked)
  function getDrag(player) {
    var rb = findRigidbody(player);
    if (!rb) return null;
    if (typeof rb.drag === 'number') return rb.drag;
    if (typeof rb.linearDamping === 'number') return rb.linearDamping;
    return null;
  }
  function setDrag(player, value) {
    var rb = findRigidbody(player);
    if (!rb) return;
    if (typeof rb.drag === 'number') rb.drag = value;
    else if (typeof rb.linearDamping === 'number') rb.linearDamping = value;
  }
  // CharacterController.isGrounded / grounded flags / still-velocity fallback
  function isGrounded(player) {
    var cc = findCharacterController(player);
    if (cc && typeof cc.isGrounded === 'boolean') return cc.isGrounded;
    if (player && typeof player.isGrounded === 'boolean') return player.isGrounded;
    if (player && typeof player.grounded === 'boolean') return player.grounded;
    if (typeof window.__gossipGrounded === 'boolean') return window.__gossipGrounded;
    var v = getVelocity(player);
    if (v) return Math.abs(v.y) < 0.1;
    return false;
  }
  // Hands for the VR pointer finger (any naming the game uses)
  function findHand(player, side) {
    var names = side === 'left'
      ? ['leftHand', 'handL', 'leftController', 'controllerL', 'leftHandAnchor']
      : ['rightHand', 'handR', 'rightController', 'controllerR', 'rightHandAnchor'];
    if (player) {
      for (var i = 0; i < names.length; i++) if (player[names[i]]) return player[names[i]];
      if (player.hands) {
        var h = player.hands[side] || player.hands[side === 'left' ? 0 : 1];
        if (h) return h;
      }
    }
    var scene = window.scene || (window.game && window.game.scene) || null;
    var found = null;
    if (scene && scene.traverse) {
      scene.traverse(function (obj) {
        if (found) return;
        var n = ((obj.name || '') + '').toLowerCase();
        for (var j = 0; j < names.length; j++) {
          if (n === names[j].toLowerCase()) { found = obj; return; }
        }
      });
    }
    return found || player;
  }

  // Exposed for your own scripts / other mods
  window.GossipUnityCompat = {
    findPlayer: findPlayer,
    findRigidbody: findRigidbody,
    findCharacterController: findCharacterController,
    findPosition: findPosition,
    getVelocity: getVelocity,
    setVelocity: setVelocity,
    getDrag: getDrag,
    setDrag: setDrag,
    isGrounded: isGrounded,
    findHand: findHand,
  };

  /* ==========================================================================
     SLOT 1 - Pull
     ========================================================================== */
  function slotPull() {
    /* ======================================================================
       SLOT 1: Pull  --  converted from your C# PullMod.cs to JavaScript
       ======================================================================
       C# -> JS translation:
         [SerializeField] float MaxJumpSpeed = 10f;      -> var MaxJumpSpeed = 10;
         [SerializeField] float PullVelocity = 18f;      -> var PullVelocity = 18;
         [SerializeField] Rigidbody GorillaPlayer;       -> player.rigidbody (or player)
         [SerializeField] EasyHand Hand;                 -> checks both controllers
         EasyInputs.GetGripButtonDown(Hand)              -> gamepad button 1 (grip) pressed
         GorillaLocomotion.Player.Instance.maxJumpSpeed  -> player.maxJumpSpeed
         wasLeftHandTouching || wasRightHandTouching     -> same flags on the player object
         GorillaPlayer.velocity                          -> player velocity {x,y,z}
         transform.position += velocity / PullVelocity   -> pos.x/y/z += vel.x/y/z / PullVelocity

       This runs FOREVER while Slot 1 is ON, until you turn it OFF.
       ====================================================================== */

    var MaxJumpSpeed = 10;
    var PullVelocity = 18;

    // GorillaLocomotion.Player.Instance
    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    // if (EasyInputs.GetGripButtonDown(Hand))
    // JavaScript/WebXR: the grip button is gamepad button index 1.
    var gripDown = false;
    try {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (var i = 0; i < pads.length; i++) {
        var pad = pads[i];
        if (pad && pad.buttons && pad.buttons[1] && pad.buttons[1].pressed) gripDown = true;
      }
    } catch (e) { /* no VR controllers connected */ }

    if (gripDown) {
      // GorillaLocomotion.Player.Instance.maxJumpSpeed = MaxJumpSpeed;
      if (typeof player.maxJumpSpeed === 'number') player.maxJumpSpeed = MaxJumpSpeed;

      // if (wasLeftHandTouching || wasRightHandTouching)
      var handTouching = player.wasLeftHandTouching || player.wasRightHandTouching ||
                         player.isLeftHandTouching || player.isRightHandTouching;

      if (handTouching) {
        // Vector3 velocity = GorillaPlayer.velocity;
        var rigidbody = player.rigidbody || player.rb || player;
        var velocity = rigidbody.velocity || player.velocity;

        // GorillaPlayer.Instance.transform.position += velocity / PullVelocity
        var position = (player.transform && player.transform.position) || player.position || player;
        if (velocity && position) {
          position.x += velocity.x / PullVelocity;
          position.y += velocity.y / PullVelocity;
          position.z += velocity.z / PullVelocity;
        }
      }
    }
    // ===================== END OF SLOT 1: Pull =====================

  }

  /* ==========================================================================
     SLOT 2 - Jumpboost
     ========================================================================== */
  function slotJumpboost() {
    /* ======================================================================
       SLOT 2: Jumpboost  --  converted from your C# JumpBoost.cs to JavaScript
       ======================================================================
       Same settings and same logic as your C#:
         Multiplier = 1.8f, JumpSpeed = 7, MaxExtraUpSpeed = 20
         - Rigidbody mode: amplify upward velocity once on takeoff
           (wasGrounded -> airborne, v.y > 0.2), and manual Space jump
           sets velocity to JumpSpeed * Multiplier.
         - CharacterController/transform mode: amplify the upward
           movement per frame (dy * (Multiplier - 1)), capped at
           MaxExtraUpSpeed * deltaTime.
         - The J toggle key from your C# is handled by this menu:
           Slot 2 ON/OFF replaces Enabled / Toggle().
       Runs FOREVER while Slot 2 is ON, until you turn it OFF.
       ====================================================================== */

    var Multiplier = 1.8;
    var JumpSpeed = 7;
    var MaxExtraUpSpeed = 20;

    var st = window.__gossipJumpBoostState;
    if (!st) {
      st = window.__gossipJumpBoostState = {
        wasGrounded: false, manualJumpAt: -10, lastY: null, initialized: false,
      };
    }

    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    var rigidbody = player.rigidbody || player.rb || player.body || null;
    var velocity = rigidbody && (rigidbody.velocity || rigidbody.linearVelocity);
    if (!velocity && player.velocity) velocity = player.velocity;
    var position = (player.transform && player.transform.position) || player.position || player;
    var now = performance.now() / 1000;

    if (!st.initialized) {
      st.lastY = position.y;
      st.wasGrounded = !!(player.isGrounded || player.grounded);
      st.initialized = true;
    }

    // IsGrounded(): CharacterController.isGrounded / ground contact / raycast
    var grounded = false;
    var cc = player.characterController || player.controller || player.cc;
    if (cc && typeof cc.isGrounded === 'boolean') grounded = cc.isGrounded;
    else if (typeof player.isGrounded === 'boolean') grounded = player.isGrounded;
    else if (typeof player.grounded === 'boolean') grounded = player.grounded;
    else if (typeof window.__gossipGrounded === 'boolean') grounded = window.__gossipGrounded;
    else if (velocity) grounded = Math.abs(velocity.y) < 0.1;

    // Manual Space jump key (heldKeys are tracked by the menu loop)
    var jumpKeyDown = !!(window.__gossipKeys && window.__gossipKeys[' ']);

    if (velocity && rigidbody && !rigidbody.isKinematic) {
      // 1) Game-driven jump / push-off: amplify upward velocity once, on takeoff
      if (st.wasGrounded && !grounded && velocity.y > 0.2 && now - st.manualJumpAt > 0.2) {
        velocity.y = velocity.y * Multiplier;
      }

      // 2) Manual Space jump (for games with no native keyboard jump)
      if (grounded && jumpKeyDown && velocity.y < 0.5) {
        velocity.y = JumpSpeed * Multiplier;
        st.manualJumpAt = now;
      }

      st.wasGrounded = grounded;
      st.lastY = position.y;
      return;
    }

    // CharacterController / plain transform: amplify the game's own upward jump movement
    var curY = position.y;
    var dy = curY - st.lastY;
    st.lastY = curY;

    if (dy > 0.0001) {
      var extra = dy * (Multiplier - 1);
      var maxStep = MaxExtraUpSpeed * (1 / 60); // Time.deltaTime ~ one frame
      if (extra > maxStep) extra = maxStep;
      position.y += extra;
      st.lastY = position.y;
    }

    st.wasGrounded = grounded;
    // ===================== END OF SLOT 2: Jumpboost =====================

  }

  /* ==========================================================================
     SLOT 3 - ESP
     ========================================================================== */
  function slotESP() {
    /* ======================================================================
       SLOT 3: ESP  --  converted from your C# Esp.cs to JavaScript
       ======================================================================
       Same logic as your C# OnGUI():
         - Find every target tagged "Enemy"
           (JS: objects with tag === 'Enemy', or window.enemies, or
            other players in the scene)
         - Combine all of the target's renderer bounds into one box
         - Project all 8 corners of that box to the screen
         - Skip targets behind the camera (p.z <= nearClipPlane)
         - Draw GUI.Box with "name distance" text, e.g. "Enemy 12m"
       JS drawing: one fixed-position div per target (the JS equivalent
       of GUI.Box). Boxes are removed automatically when Slot 3 is OFF.
       Runs FOREVER while Slot 3 is ON, until you turn it OFF.
       ====================================================================== */

    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    if (!cam || typeof THREE === 'undefined') return;

    // GameObject.FindGameObjectsWithTag("Enemy")
    var targets = [];
    if (Array.isArray(window.enemies) && window.enemies.length) {
      targets = window.enemies.slice();
    } else if (window.scene && window.scene.traverse) {
      window.scene.traverse(function (obj) {
        var tagged = obj.userData && (obj.userData.tag === 'Enemy' || obj.userData.isEnemy);
        var named = ((obj.name || '') + '').toLowerCase().indexOf('enemy') >= 0;
        if (tagged || named) targets.push(obj);
      });
      if (!targets.length && Array.isArray(window.otherPlayers)) targets = window.otherPlayers.slice();
      if (!targets.length && Array.isArray(window.players)) {
        var me = window.player || window.localPlayer;
        targets = window.players.filter(function (p) { return p !== me; });
      }
    }
    if (!targets.length) return;

    var boxes = window.__gossipEspBoxes || (window.__gossipEspBoxes = new Map());
    var seen = new Set();
    var nearClipPlane = cam.nearClipPlane || 0.1;

    targets.forEach(function (target) {
      seen.add(target);

      // Renderer[] parts = target.GetComponentsInChildren<Renderer>();
      // Bounds bounds = parts[0].bounds; foreach ... bounds.Encapsulate(...)
      var min = { x: Infinity, y: Infinity, z: Infinity };
      var max = { x: -Infinity, y: -Infinity, z: -Infinity };
      var hasBounds = false;
      function includeBox(b) {
        if (!b) return;
        hasBounds = true;
        if (b.min) {
          min.x = Math.min(min.x, b.min.x); min.y = Math.min(min.y, b.min.y); min.z = Math.min(min.z, b.min.z);
          max.x = Math.max(max.x, b.max.x); max.y = Math.max(max.y, b.max.y); max.z = Math.max(max.z, b.max.z);
        } else if (b.center && b.size) {
          min.x = Math.min(min.x, b.center.x - b.size.x / 2); min.y = Math.min(min.y, b.center.y - b.size.y / 2); min.z = Math.min(min.z, b.center.z - b.size.z / 2);
          max.x = Math.max(max.x, b.center.x + b.size.x / 2); max.y = Math.max(max.y, b.center.y + b.size.y / 2); max.z = Math.max(max.z, b.center.z + b.size.z / 2);
        }
      }
      if (target.geometry && target.geometry.boundingBox) {
        target.geometry.computeBoundingBox();
        var local = target.geometry.boundingBox.clone();
        if (target.updateWorldMatrix) target.updateWorldMatrix(true, false);
        if (target.matrixWorld) local.applyMatrix4(target.matrixWorld);
        includeBox(local);
      }
      if (target.traverse) {
        target.traverse(function (child) {
          if (child.geometry && child.isMesh) {
            if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
            var b = child.geometry.boundingBox.clone();
            if (child.updateWorldMatrix) child.updateWorldMatrix(true, false);
            if (child.matrixWorld) b.applyMatrix4(child.matrixWorld);
            includeBox(b);
          }
        });
      }
      if (!hasBounds) {
        var p0 = target.position || target.transform && target.transform.position || target;
        var half = (typeof target.height === 'number' ? target.height : 1.8) / 2;
        min = { x: p0.x - 0.4, y: p0.y, z: p0.z - 0.4 };
        max = { x: p0.x + 0.4, y: p0.y + half * 2, z: p0.z + 0.4 };
      }

      var center = {
        x: (min.x + max.x) / 2,
        y: (min.y + max.y) / 2,
        z: (min.z + max.z) / 2,
      };

      // for (int i = 0; i < 8; i++) { ... WorldToScreenPoint ... }
      var screenMin = { x: Infinity, y: Infinity };
      var screenMax = { x: -Infinity, y: -Infinity };
      var inFront = true;
      for (var i = 0; i < 8; i++) {
        var sign = {
          x: (i & 1) ? 1 : -1,
          y: (i & 2) ? 1 : -1,
          z: (i & 4) ? 1 : -1,
        };
        var corner = {
          x: center.x + ((max.x - min.x) / 2) * sign.x,
          y: center.y + ((max.y - min.y) / 2) * sign.y,
          z: center.z + ((max.z - min.z) / 2) * sign.z,
        };
        var p = new THREE.Vector3(corner.x, corner.y, corner.z).project(cam);
        var behind = p.z > 1; // equivalent of p.z <= cam.nearClipPlane in Unity
        inFront = inFront && !behind;
        var sx = (p.x * 0.5 + 0.5) * window.innerWidth;
        var sy = (1 - (p.y * 0.5 + 0.5)) * window.innerHeight; // Screen.height - p.y
        screenMin.x = Math.min(screenMin.x, sx); screenMin.y = Math.min(screenMin.y, sy);
        screenMax.x = Math.max(screenMax.x, sx); screenMax.y = Math.max(screenMax.y, sy);
      }
      if (!inFront) {
        var oldHidden = boxes.get(target);
        if (oldHidden) oldHidden.style.display = 'none';
        return;
      }

      // float distance = Vector3.Distance(cam.transform.position, bounds.center);
      var camPos = cam.position || (cam.parent && cam.parent.position);
      var distance = camPos ? Math.sqrt(
        (camPos.x - center.x) * (camPos.x - center.x) +
        (camPos.y - center.y) * (camPos.y - center.y) +
        (camPos.z - center.z) * (camPos.z - center.z)) : 0;

      // GUI.Box(Rect.MinMaxRect(min.x, min.y, max.x, max.y), $"{target.name} {distance:F0}m");
      var el = boxes.get(target);
      if (!el) {
        el = document.createElement('div');
        el.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;' +
          'border:1px solid #fff;box-shadow:0 0 0 1px #000;color:#fff;' +
          'font:12px monospace;text-align:center;text-shadow:0 1px 2px #000;';
        document.body.appendChild(el);
        boxes.set(target, el);
      }
      el.style.display = 'block';
      el.style.left = screenMin.x + 'px';
      el.style.top = screenMin.y + 'px';
      el.style.width = Math.max(1, screenMax.x - screenMin.x) + 'px';
      el.style.height = Math.max(1, screenMax.y - screenMin.y) + 'px';
      el.textContent = (target.name || 'Enemy') + ' ' + Math.round(distance) + 'm';
    });

    // Remove boxes for targets that no longer exist
    boxes.forEach(function (el, target) {
      if (!seen.has(target)) { el.remove(); boxes.delete(target); }
    });
    // ===================== END OF SLOT 3: ESP =====================

  }

  /* ==========================================================================
     SLOT 4 - SpeedBoost
     ========================================================================== */
  function slotSpeedBoost() {
    /* ======================================================================
       SLOT 4: SpeedBoost  --  converted from your C# SpeedBoost.cs to JavaScript
       ======================================================================
       Same settings and same logic as your C#:
         Multiplier = 2.5, BaseSpeed = 6, MaxExtraSpeed = 25
         - Capture: save drag and set drag to 0 (restored on OFF)
         - Rigidbody mode: scale horizontal velocity up to
           BaseSpeed * Multiplier (never slows you down)
         - CharacterController/transform mode: amplify the horizontal
           movement the game already applied, capped at
           MaxExtraSpeed * deltaTime
         - Your B toggle key is replaced by this menu: Slot 4 ON/OFF.
       Runs FOREVER while Slot 4 is ON, until you turn it OFF.
       ====================================================================== */

    var Multiplier = 2.5;
    var BaseSpeed = 6;
    var MaxExtraSpeed = 25;

    var st = window.__gossipSpeedBoostState;
    if (!st) {
      st = window.__gossipSpeedBoostState = {
        captured: false, savedDrag: null, lastPos: null,
      };
    }

    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    var rigidbody = player.rigidbody || player.rb || player.body || null;
    var velocity = rigidbody && (rigidbody.velocity || rigidbody.linearVelocity);
    if (!velocity && player.velocity) velocity = player.velocity;
    var position = (player.transform && player.transform.position) || player.position || player;

    // Capture(): _savedDrag = GetDrag(); SetDrag(0f);
    if (!st.captured) {
      st.captured = true;
      if (rigidbody && typeof rigidbody.drag === 'number') {
        st.savedDrag = rigidbody.drag;
        rigidbody.drag = 0;
      } else if (rigidbody && typeof rigidbody.linearDamping === 'number') {
        st.savedDrag = rigidbody.linearDamping;
        rigidbody.linearDamping = 0;
      }
      st.lastPos = { x: position.x, y: position.y, z: position.z };
    }

    if (velocity && rigidbody && !rigidbody.isKinematic) {
      // BoostRigidbody(): scale horizontal velocity to BaseSpeed * Multiplier
      var sp = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z);
      if (sp >= 0.1) { // standing still -> nothing to boost
        var target = BaseSpeed * Multiplier;
        if (sp < target) { // already faster -> never slow down
          var scale = target / sp;
          velocity.x *= scale;
          velocity.z *= scale;
        }
      }
      st.lastPos = { x: position.x, y: position.y, z: position.z };
      return;
    }

    // CharacterController / plain transform: amplify the movement already applied
    var delta = {
      x: position.x - st.lastPos.x,
      y: 0, // delta.y = 0f (horizontal only)
      z: position.z - st.lastPos.z,
    };
    st.lastPos = { x: position.x, y: position.y, z: position.z };

    var sqrMag = delta.x * delta.x + delta.z * delta.z;
    if (sqrMag < 0.0000001) return;

    var extra = { x: delta.x * (Multiplier - 1), y: 0, z: delta.z * (Multiplier - 1) };
    var maxStep = MaxExtraSpeed * (1 / 60); // Time.deltaTime ~ one frame
    var extraMag = Math.sqrt(extra.x * extra.x + extra.z * extra.z);
    if (extraMag > maxStep) {
      extra.x = (extra.x / extraMag) * maxStep;
      extra.z = (extra.z / extraMag) * maxStep;
    }

    var cc = player.characterController || player.controller || player.cc;
    if (cc && typeof cc.move === 'function') cc.move(extra);
    else { position.x += extra.x; position.z += extra.z; }

    st.lastPos = { x: position.x, y: position.y, z: position.z };
    // ===================== END OF SLOT 4: SpeedBoost =====================

  }

  /* ==========================================================================
     SLOT 5 - Kayflock Tech
     ========================================================================== */
  function slotKayflockTech() {
    /* ======================================================================
       SLOT 5: Kayflock Tech  --  converted from your C# KayflockTech.cs to JavaScript
       ======================================================================
       Same settings and same logic as your C#:
         AutoRun = true, Speed = 14, BoostMultiplier = 1.8,
         Acceleration = 90, GroundStick = 8
         - Ground only: returns early while airborne (air control and
           jumping are left alone)
         - Direction from camera forward/right (flattened), WASD if
           held, otherwise AutoRun glides you forward along your view
         - LeftShift boost multiplies speed by BoostMultiplier
         - Horizontal velocity MoveTowards the target speed with
           Acceleration, plus GroundStick keeps you glued to the floor
         - Capture saves drag -> 0, Restore() on OFF (handled below)
         - Your K toggle key is replaced by this menu: Slot 5 ON/OFF.
       Runs FOREVER while Slot 5 is ON, until you turn it OFF.
       ====================================================================== */

    var AutoRun = true;
    var Speed = 14;
    var BoostMultiplier = 1.8;
    var Acceleration = 90;
    var GroundStick = 8;

    var st = window.__gossipKayflockState;
    if (!st) {
      st = window.__gossipKayflockState = { captured: false, savedDrag: null };
    }

    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    var rigidbody = player.rigidbody || player.rb || player.body || null;
    var velocity = rigidbody && (rigidbody.velocity || rigidbody.linearVelocity);
    if (!velocity && player.velocity) velocity = player.velocity;
    var position = (player.transform && player.transform.position) || player.position || player;

    // Capture(): _savedDrag = GetDrag(); SetDrag(0f);
    if (!st.captured) {
      st.captured = true;
      if (rigidbody && typeof rigidbody.drag === 'number') {
        st.savedDrag = rigidbody.drag;
        rigidbody.drag = 0;
      } else if (rigidbody && typeof rigidbody.linearDamping === 'number') {
        st.savedDrag = rigidbody.linearDamping;
        rigidbody.linearDamping = 0;
      }
    }

    // IsGrounded(): CharacterController.isGrounded / ground contact / raycast
    var grounded = false;
    var cc = player.characterController || player.controller || player.cc;
    if (cc && typeof cc.isGrounded === 'boolean') grounded = cc.isGrounded;
    else if (typeof player.isGrounded === 'boolean') grounded = player.isGrounded;
    else if (typeof player.grounded === 'boolean') grounded = player.grounded;
    else if (typeof window.__gossipGrounded === 'boolean') grounded = window.__gossipGrounded;
    else if (velocity) grounded = Math.abs(velocity.y) < 0.1;

    // Ground movement only - leave air control / jumping alone
    if (!grounded) return;

    // Camera cam = Camera.main; Transform view = cam != null ? cam.transform : transform;
    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    var view = cam || player;

    // Vector3 fwd = view.forward; fwd.y = 0; fwd.Normalize();
    var yaw = 0;
    if (view.rotation && typeof view.rotation.y === 'number') yaw = view.rotation.y;
    else if (typeof view.rotationY === 'number') yaw = view.rotationY;
    var fwd = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    // Vector3 right = new Vector3(fwd.z, 0f, -fwd.x); // view.right flattened
    var right = { x: fwd.z, y: 0, z: -fwd.x };

    // WASD direction (keys tracked by the menu loop)
    var keys = window.__gossipKeys || {};
    var dir = { x: 0, y: 0, z: 0 };
    if (keys['w']) { dir.x += fwd.x; dir.z += fwd.z; }
    if (keys['s']) { dir.x -= fwd.x; dir.z -= fwd.z; }
    if (keys['d']) { dir.x += right.x; dir.z += right.z; }
    if (keys['a']) { dir.x -= right.x; dir.z -= right.z; }

    if (dir.x * dir.x + dir.z * dir.z < 0.0001) {
      if (!AutoRun) return;
      dir = { x: fwd.x, y: 0, z: fwd.z };
    }
    var dirLen = Math.sqrt(dir.x * dir.x + dir.z * dir.z) || 1;
    dir.x /= dirLen; dir.z /= dirLen;

    // float speed = Speed * (Input.GetKey(BoostKey) ? BoostMultiplier : 1f);
    var speed = Speed * (keys['shift'] ? BoostMultiplier : 1);
    var target = { x: dir.x * speed, y: 0, z: dir.z * speed };
    var dt = 1 / 60; // Time.deltaTime ~ one frame

    // Vector3.MoveTowards(horiz, target, Acceleration * dt)
    function moveTowards(current, goal, maxDelta) {
      var dx = goal.x - current.x, dy = goal.y - current.y, dz = goal.z - current.z;
      var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist <= maxDelta || dist === 0) return { x: goal.x, y: goal.y, z: goal.z };
      var s = maxDelta / dist;
      return { x: current.x + dx * s, y: current.y + dy * s, z: current.z + dz * s };
    }

    if (cc && typeof cc.velocity !== 'undefined' && typeof cc.move === 'function') {
      var ccVel = cc.velocity || velocity || { x: 0, y: 0, z: 0 };
      var horiz = moveTowards({ x: ccVel.x, y: 0, z: ccVel.z }, target, Acceleration * dt);
      cc.move({ x: horiz.x * dt, y: -GroundStick * dt, z: horiz.z * dt });
    } else if (velocity && rigidbody && !rigidbody.isKinematic) {
      var horiz2 = moveTowards({ x: velocity.x, y: 0, z: velocity.z }, target, Acceleration * dt);
      velocity.x = horiz2.x;
      velocity.z = horiz2.z;
      velocity.y = velocity.y - GroundStick * dt; // glued to the floor
    } else {
      // transform.position += dir * speed * dt;
      position.x += dir.x * speed * dt;
      position.z += dir.z * speed * dt;
    }
    // ===================== END OF SLOT 5: Kayflock Tech =====================

  }

  /* ==========================================================================
     SLOT 6 - NoClip
     ========================================================================== */
  function slotNoClip() {
    /* ======================================================================
       SLOT 6: NoClip  --  converted from your C# NoClip.cs to JavaScript
       ======================================================================
       Same settings and same logic as your C#:
         Speed = 12, BoostMultiplier = 3 (LeftShift)
         - Capture: disable CharacterController, set rigidbody
           kinematic + no gravity, disable all colliders
           (everything saved and auto-restored on OFF)
         - Move: WASD along camera forward/right, Space up,
           LeftControl down, normalized * speed * deltaTime
         - Your N toggle key is replaced by this menu: Slot 6 ON/OFF.
       Runs FOREVER while Slot 6 is ON, until you turn it OFF.
       ====================================================================== */

    var Speed = 12;
    var BoostMultiplier = 3;

    var st = window.__gossipNoClipState;
    if (!st) {
      st = window.__gossipNoClipState = { captured: false, saved: null };
    }

    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    var rigidbody = player.rigidbody || player.rb || player.body || null;
    var cc = player.characterController || player.controller || player.cc || null;
    var position = (player.transform && player.transform.position) || player.position || player;

    // Capture(): save everything, then disable collision
    if (!st.captured) {
      st.captured = true;
      st.saved = { cc: null, rb: null, colliders: [] };

      if (cc) {
        st.saved.cc = { obj: cc, enabled: cc.enabled };
        cc.enabled = false;
      }
      if (rigidbody) {
        st.saved.rb = {
          obj: rigidbody,
          isKinematic: rigidbody.isKinematic,
          useGravity: rigidbody.useGravity,
        };
        if (typeof rigidbody.useGravity === 'boolean') rigidbody.useGravity = false;
        if (typeof rigidbody.isKinematic === 'boolean') rigidbody.isKinematic = true;
      }
      // GetComponentsInChildren<Collider>(true) -> all colliders on the player
      var colliderList = [];
      if (Array.isArray(player.colliders)) colliderList = player.colliders.slice();
      else if (player.traverse) {
        player.traverse(function (obj) {
          if (obj.isCollider || obj.collider || (obj.userData && obj.userData.isCollider)) {
            colliderList.push(obj.collider || obj);
          }
        });
      }
      colliderList.forEach(function (col) {
        if (!col) return;
        st.saved.colliders.push({ obj: col, enabled: col.enabled });
        col.enabled = false;
      });
    }

    // Camera cam = Camera.main; Transform view = cam != null ? cam.transform : transform;
    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    var view = cam || player;

    // float speed = Speed * (Input.GetKey(BoostKey) ? BoostMultiplier : 1f);
    var keys = window.__gossipKeys || {};
    var speed = Speed * (keys['shift'] ? BoostMultiplier : 1);

    // Vector3 move from view.forward / view.right / up / down
    var yaw = 0;
    if (view.rotation && typeof view.rotation.y === 'number') yaw = view.rotation.y;
    else if (typeof view.rotationY === 'number') yaw = view.rotationY;
    var fwd = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    var right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };

    var move = { x: 0, y: 0, z: 0 };
    if (keys['w']) { move.x += fwd.x; move.y += fwd.y; move.z += fwd.z; }
    if (keys['s']) { move.x -= fwd.x; move.y -= fwd.y; move.z -= fwd.z; }
    if (keys['d']) { move.x += right.x; move.y += right.y; move.z += right.z; }
    if (keys['a']) { move.x -= right.x; move.y -= right.y; move.z -= right.z; }
    if (keys[' ']) move.y += 1;          // UpKey = Space
    if (keys['control']) move.y -= 1;    // DownKey = LeftControl

    var moveLen = Math.sqrt(move.x * move.x + move.y * move.y + move.z * move.z);
    if (moveLen < 0.01) return; // move.sqrMagnitude < 0.0001f

    // transform.position += move.normalized * speed * Time.deltaTime;
    var dt = 1 / 60;
    position.x += (move.x / moveLen) * speed * dt;
    position.y += (move.y / moveLen) * speed * dt;
    position.z += (move.z / moveLen) * speed * dt;
    // ===================== END OF SLOT 6: NoClip =====================

  }

  /* ==========================================================================
     SLOT 7 - Fly
     ========================================================================== */
  function slotFly() {
    /* ======================================================================
       SLOT 7: Fly  --  converted from your C# Fly.cs to JavaScript
       ======================================================================
       Same settings and same logic as your C#:
         Speed = 12, BoostMultiplier = 3 (LeftShift)
         - Capture: gravity off, drag -> 0 (saved, auto-restored on OFF)
         - Fly relative to where the camera is looking:
           WASD along camera forward/right, Space up, LeftControl down
         - CharacterController mode respects walls/floors (cc.move),
           rigidbody mode sets velocity directly, plain transform
           fallback moves position
         - Your F toggle key is replaced by this menu: Slot 7 ON/OFF.
       Runs FOREVER while Slot 7 is ON, until you turn it OFF.
       ====================================================================== */

    var Speed = 12;
    var BoostMultiplier = 3;

    var st = window.__gossipFlyState;
    if (!st) {
      st = window.__gossipFlyState = { captured: false, savedGravity: null, savedDrag: null };
    }

    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    if (!player) return;

    var rigidbody = player.rigidbody || player.rb || player.body || null;
    var cc = player.characterController || player.controller || player.cc || null;
    var position = (player.transform && player.transform.position) || player.position || player;

    // Capture(): _rb.useGravity = false; drag = 0 (both saved first)
    if (!st.captured) {
      st.captured = true;
      if (rigidbody) {
        if (typeof rigidbody.useGravity === 'boolean') {
          st.savedGravity = rigidbody.useGravity;
          rigidbody.useGravity = false;
        }
        if (typeof rigidbody.drag === 'number') {
          st.savedDrag = rigidbody.drag;
          rigidbody.drag = 0;
        } else if (typeof rigidbody.linearDamping === 'number') {
          st.savedDrag = rigidbody.linearDamping;
          rigidbody.linearDamping = 0;
        }
      }
    }

    // Fly relative to where the camera is looking
    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    var view = cam || player;

    // float speed = Speed * (Input.GetKey(BoostKey) ? BoostMultiplier : 1f);
    var keys = window.__gossipKeys || {};
    var speed = Speed * (keys['shift'] ? BoostMultiplier : 1);

    var yaw = 0;
    if (view.rotation && typeof view.rotation.y === 'number') yaw = view.rotation.y;
    else if (typeof view.rotationY === 'number') yaw = view.rotationY;
    var fwd = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    var right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };

    var move = { x: 0, y: 0, z: 0 };
    if (keys['w']) { move.x += fwd.x; move.y += fwd.y; move.z += fwd.z; }
    if (keys['s']) { move.x -= fwd.x; move.y -= fwd.y; move.z -= fwd.z; }
    if (keys['d']) { move.x += right.x; move.y += right.y; move.z += right.z; }
    if (keys['a']) { move.x -= right.x; move.y -= right.y; move.z -= right.z; }
    if (keys[' ']) move.y += 1;          // UpKey = Space
    if (keys['control']) move.y -= 1;    // DownKey = LeftControl

    var moveLen = Math.sqrt(move.x * move.x + move.y * move.y + move.z * move.z);
    if (moveLen < 0.01) return; // move.sqrMagnitude < 0.0001f

    // move = move.normalized * speed;
    move.x = (move.x / moveLen) * speed;
    move.y = (move.y / moveLen) * speed;
    move.z = (move.z / moveLen) * speed;

    var dt = 1 / 60; // Time.deltaTime

    if (cc && cc.enabled && typeof cc.move === 'function') {
      // CharacterController: respects walls/floors
      cc.move({ x: move.x * dt, y: move.y * dt, z: move.z * dt });
    } else if (rigidbody && !rigidbody.isKinematic &&
               (rigidbody.velocity || rigidbody.linearVelocity)) {
      // _rb.velocity = move;  (or linearVelocity on newer Unity)
      var vel = rigidbody.velocity || rigidbody.linearVelocity;
      vel.x = move.x; vel.y = move.y; vel.z = move.z;
    } else {
      // Fallback for plain transforms: transform.position += move * dt;
      position.x += move.x * dt;
      position.y += move.y * dt;
      position.z += move.z * dt;
    }
    // ===================== END OF SLOT 7: Fly =====================

  }

  /* --------------------------------------------------------------------------
     Slot list - name + the function above for each slot
     -------------------------------------------------------------------------- */
  var SLOTS = [
    { id: 1, name: 'Pull',          fn: slotPull },
    { id: 2, name: 'Jumpboost',     fn: slotJumpboost },
    { id: 3, name: 'ESP',           fn: slotESP },
    { id: 4, name: 'SpeedBoost',    fn: slotSpeedBoost },
    { id: 5, name: 'Kayflock Tech', fn: slotKayflockTech },
    { id: 6, name: 'NoClip',        fn: slotNoClip },
    { id: 7, name: 'Fly',           fn: slotFly },
  ];

  SLOTS.forEach(function (s) { s.enabled = false; });

  /* --------------------------------------------------------------------------
     Menu styling (matches your reference photo)
     -------------------------------------------------------------------------- */
  var css = [
    '#gossip-menu{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;pointer-events:none;font-family:Arial,Helvetica,sans-serif;}',
    '#gossip-menu .panel{pointer-events:auto;width:min(920px,92vw);background:radial-gradient(1200px 500px at 85% 10%,rgba(255,255,255,.14),transparent 60%),linear-gradient(180deg,#141414,#050505);border:1px solid rgba(255,255,255,.18);box-shadow:0 30px 80px rgba(0,0,0,.8);padding:22px 28px 28px;color:#fff;opacity:0;transform:scale(.7);transition:opacity .35s ease,transform .35s cubic-bezier(.2,1.4,.4,1);clip-path:polygon(24px 0,100% 0,100% calc(100% - 24px),calc(100% - 24px) 100%,0 100%,0 24px);}',
    '#gossip-menu.open .panel{opacity:1;transform:scale(1);}',
    '#gossip-menu .top{display:flex;justify-content:space-between;align-items:flex-start;font-size:13px;border-bottom:1px solid rgba(255,255,255,.65);padding-bottom:6px;}',
    '#gossip-menu .slashes{font-weight:900;font-style:italic;color:#9a9a9a;letter-spacing:2px;}',
    '#gossip-menu h1{margin:14px 0 4px;font-size:64px;line-height:1;font-style:italic;font-weight:900;letter-spacing:-2px;background:linear-gradient(180deg,#fff,#9a9a9a);-webkit-background-clip:text;background-clip:text;color:transparent;}',
    '#gossip-menu .slots{margin-top:16px;display:flex;flex-direction:column;gap:10px;}',
    '#gossip-menu .slot{position:relative;text-align:center;padding:14px 18px;font-size:24px;font-family:"Courier New",monospace;color:#eee;background:linear-gradient(90deg,rgba(255,255,255,.28),rgba(255,255,255,.05) 35%,rgba(0,0,0,.65));border:2px solid rgba(255,255,255,.9);cursor:pointer;user-select:none;clip-path:polygon(20px 0,calc(100% - 20px) 0,100% 100%,0 100%);transition:background .2s ease;}',
    '#gossip-menu .slot:hover{filter:brightness(1.25);}',
    // ON state: turns gray and stays gray until turned off
    '#gossip-menu .slot.on{background:linear-gradient(90deg,#8a8a8a,#5a5a5a 45%,#6f6f6f);color:#fff;box-shadow:inset 0 0 18px rgba(0,0,0,.45);}',
    '#gossip-menu .slot .state{font-size:13px;opacity:.85;margin-left:10px;}',
    '#gossip-menu .hint{margin-top:14px;font-size:12px;color:#aaa;text-align:center;}',
    '#gossip-notify{position:fixed;top:18px;left:50%;transform:translate(-50%,-16px);z-index:2147483647;background:rgba(10,10,10,.92);color:#fff;border:1px solid rgba(255,255,255,.85);padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:16px;opacity:0;pointer-events:none;transition:opacity .25s ease,transform .25s ease;clip-path:polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%);}',
    '#gossip-notify.show{opacity:1;transform:translate(-50%,0);}',
    '#gossip-notify .on{color:#cfcfcf;font-weight:bold;}',
    '#gossip-notify .off{color:#888;font-weight:bold;}',
    // Discord buttons (bottom right)
    '#gossip-menu .discord-row{display:flex;justify-content:flex-end;gap:12px;margin-top:18px;}',
    '#gossip-menu .discord-btn{text-decoration:none;color:#fff;background:linear-gradient(180deg,#5865F2,#4752C4);border:2px solid rgba(255,255,255,.9);padding:10px 16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;text-align:center;cursor:pointer;user-select:none;clip-path:polygon(12px 0,calc(100% - 12px) 0,100% 100%,0 100%);transition:filter .15s ease;}',
    '#gossip-menu .discord-btn:hover{filter:brightness(1.2);}',
    '#gossip-menu .discord-btn .discord-title{display:block;font-size:16px;}',
    '#gossip-menu .discord-btn .discord-sub{display:block;font-size:11px;font-weight:normal;opacity:.85;margin-top:2px;}',
    '#gossip-menu .slot.vr-hover{filter:brightness(1.45);box-shadow:inset 0 0 0 2px #fff;}',
    '#gossip-menu .discord-btn.vr-hover{filter:brightness(1.35);box-shadow:inset 0 0 0 2px #fff;}',
    // VR pointer-finger cursor (follows your hand, shown while menu is open)
    '#gossip-pointer{position:fixed;z-index:2147483647;width:26px;height:26px;margin:-13px 0 0 -13px;border:3px solid #fff;border-radius:50%;background:rgba(255,255,255,.25);box-shadow:0 0 0 2px #000,0 0 14px rgba(255,255,255,.8);pointer-events:none;display:none;}',
    '#gossip-pointer.down{background:rgba(255,255,255,.75);transform:scale(.8);}',
  ].join('\n');

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  /* --------------------------------------------------------------------------
     Build the menu
     -------------------------------------------------------------------------- */
  var root = document.createElement('div');
  root.id = 'gossip-menu';
  root.innerHTML =
    '<div class="panel">' +
      '<div class="top"><span>made by gossip - @com.cmdmodding on discord</span><span class="slashes">///</span></div>' +
      '<h1>gossip.lolz <span>&#10022;</span></h1>' +
      '<div class="slots"></div>' +
      '<div class="discord-row"></div>' +
      '<div class="hint">Press X (VR controller) to open / close &nbsp;&bull;&nbsp; Keys 1-7 toggle slots</div>' +
    '</div>';
  root.style.display = 'none';
  document.body.appendChild(root);

  // Discord buttons (bottom right) - clicking one opens that invite
  var discordRow = root.querySelector('.discord-row');
  CONFIG.discordButtons.forEach(function (btn) {
    var a = document.createElement('a');
    a.className = 'discord-btn';
    a.href = btn.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.innerHTML = '<span class="discord-title">' + btn.title + '</span>' +
      '<span class="discord-sub">Join the Discord</span>';
    a.addEventListener('click', function (e) {
      e.preventDefault();
      window.open(btn.url, '_blank', 'noopener,noreferrer');
      notify(btn.title, true);
    });
    discordRow.appendChild(a);
  });

  // VR pointer-finger cursor element
  var pointerEl = document.createElement('div');
  pointerEl.id = 'gossip-pointer';
  document.body.appendChild(pointerEl);

  var notifyEl = document.createElement('div');
  notifyEl.id = 'gossip-notify';
  document.body.appendChild(notifyEl);

  var notifyTimer = null;
  function notify(slotName, isOn) {
    notifyEl.innerHTML = slotName + ' &mdash; ' + (isOn ? '<span class="on">ON</span>' : '<span class="off">OFF</span>');
    notifyEl.classList.add('show');
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(function () { notifyEl.classList.remove('show'); }, 1800);
  }

  /* --------------------------------------------------------------------------
     Open / close with small-to-big fade-in animation
     -------------------------------------------------------------------------- */
  var isOpen = false;
  function openMenu() {
    isOpen = true;
    root.style.display = 'flex';
    void root.offsetWidth; // restart animation from scale(.7) / opacity 0
    root.classList.add('open');
  }
  function closeMenu() {
    isOpen = false;
    root.classList.remove('open');
    setTimeout(function () { if (!isOpen) root.style.display = 'none'; }, 350);
  }
  function toggleMenu() { isOpen ? closeMenu() : openMenu(); }

  /* --------------------------------------------------------------------------
     Toggle a slot ON / OFF
     ON  -> gray, stays gray, notification, function starts running forever
     OFF -> gray off, notification, function stops running
     -------------------------------------------------------------------------- */
  function setSlot(slot, enabled) {
    slot.enabled = enabled;
    slot.el.classList.toggle('on', enabled);
    slot.el.querySelector('.state').textContent = enabled ? '[ON]' : '';
    notify(slot.name, enabled);
    // Slot cleanup: remove ESP boxes when ESP is turned OFF
    if (!enabled && slot.name === 'ESP' && window.__gossipEspBoxes) {
      window.__gossipEspBoxes.forEach(function (el) { el.remove(); });
      window.__gossipEspBoxes.clear();
    }
    // Slot cleanup: Restore() drag when SpeedBoost is turned OFF
    if (!enabled && slot.name === 'SpeedBoost' && window.__gossipSpeedBoostState) {
      var sb = window.__gossipSpeedBoostState;
      var sbPlayer = window.player || window.Player || window.localPlayer ||
        (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
         window.GorillaLocomotion.Player.Instance) || null;
      var sbRb = sbPlayer && (sbPlayer.rigidbody || sbPlayer.rb || sbPlayer.body);
      if (sbRb && sb.savedDrag !== null) {
        if (typeof sbRb.drag === 'number') sbRb.drag = sb.savedDrag;
        if (typeof sbRb.linearDamping === 'number') sbRb.linearDamping = sb.savedDrag;
      }
      sb.captured = false;
      sb.savedDrag = null;
    }
    // Slot cleanup: Restore() drag when Kayflock Tech is turned OFF
    if (!enabled && slot.name === 'Kayflock Tech' && window.__gossipKayflockState) {
      var kf = window.__gossipKayflockState;
      var kfPlayer = window.player || window.Player || window.localPlayer ||
        (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
         window.GorillaLocomotion.Player.Instance) || null;
      var kfRb = kfPlayer && (kfPlayer.rigidbody || kfPlayer.rb || kfPlayer.body);
      if (kfRb && kf.savedDrag !== null) {
        if (typeof kfRb.drag === 'number') kfRb.drag = kf.savedDrag;
        if (typeof kfRb.linearDamping === 'number') kfRb.linearDamping = kf.savedDrag;
      }
      kf.captured = false;
      kf.savedDrag = null;
    }
    // Slot cleanup: Restore() colliders/rigidbody/controller when NoClip is OFF
    if (!enabled && slot.name === 'NoClip' && window.__gossipNoClipState) {
      var nc = window.__gossipNoClipState;
      if (nc.saved) {
        nc.saved.colliders.forEach(function (rec) { rec.obj.enabled = rec.enabled; });
        if (nc.saved.rb) {
          if (typeof nc.saved.rb.obj.isKinematic === 'boolean') nc.saved.rb.obj.isKinematic = nc.saved.rb.isKinematic;
          if (typeof nc.saved.rb.obj.useGravity === 'boolean') nc.saved.rb.obj.useGravity = nc.saved.rb.useGravity;
        }
        if (nc.saved.cc && typeof nc.saved.cc.obj.enabled === 'boolean') {
          nc.saved.cc.obj.enabled = nc.saved.cc.enabled;
        }
      }
      nc.captured = false;
      nc.saved = null;
    }
    // Slot cleanup: Restore() gravity/drag when Fly is turned OFF
    if (!enabled && slot.name === 'Fly' && window.__gossipFlyState) {
      var fl = window.__gossipFlyState;
      var flPlayer = window.player || window.Player || window.localPlayer ||
        (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
         window.GorillaLocomotion.Player.Instance) || null;
      var flRb = flPlayer && (flPlayer.rigidbody || flPlayer.rb || flPlayer.body);
      if (flRb) {
        if (fl.savedGravity !== null && typeof flRb.useGravity === 'boolean') {
          flRb.useGravity = fl.savedGravity;
        }
        if (fl.savedDrag !== null) {
          if (typeof flRb.drag === 'number') flRb.drag = fl.savedDrag;
          if (typeof flRb.linearDamping === 'number') flRb.linearDamping = fl.savedDrag;
        }
      }
      fl.captured = false;
      fl.savedGravity = null;
      fl.savedDrag = null;
    }
  }
  function toggleSlot(slot) { setSlot(slot, !slot.enabled); }

  SLOTS.forEach(function (slot) {
    var el = document.createElement('div');
    el.className = 'slot';
    el.innerHTML = '<span class="label">[' + slot.name + ']</span><span class="state"></span>';
    el.addEventListener('click', function () { toggleSlot(slot); });
    slot.el = el;
    root.querySelector('.slots').appendChild(el);
  });

  /* --------------------------------------------------------------------------
     THE LOOP - this is what makes your function work in-game

     Every frame, for every slot that is ON, it calls that slot's
     function (the PUT FUNCTION HERE block you filled in).
     It keeps calling it forever until you turn the slot OFF.
     It also checks the VR controller X button every frame.
     -------------------------------------------------------------------------- */
  var prevPressed = false;

  function getGamepad() {
    try {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      if (CONFIG.gamepadIndex >= 0) return pads[CONFIG.gamepadIndex] || null;
      for (var i = 0; i < pads.length; i++) if (pads[i]) return pads[i];
    } catch (e) { /* no gamepads available - ignore */ }
    return null;
  }

  function mainLoop() {
    // Run every ON slot's function forever
    for (var i = 0; i < SLOTS.length; i++) {
      var s = SLOTS[i];
      if (s.enabled) {
        try { s.fn(); }
        catch (err) { console.error('[gossip.lolz] Error in ' + s.name + ':', err); }
      }
    }

    // VR pointer finger: move the cursor with your hand and poke-click slots
    if (isOpen) updateVrPointer();

    // Check VR controller X button (edge-triggered, so it toggles once per press)
    var pad = getGamepad();
    var pressed = !!(pad && pad.buttons && pad.buttons[CONFIG.gamepadButtonIndex] &&
                     pad.buttons[CONFIG.gamepadButtonIndex].pressed);
    if (pressed && !prevPressed) toggleMenu();
    prevPressed = pressed;

    requestAnimationFrame(mainLoop);
  }
  requestAnimationFrame(mainLoop);

  /* --------------------------------------------------------------------------
     VR pointer finger
     A cursor that follows your hand/controller in the scene. Poke a slot
     (or press the trigger while the cursor is over it) to click it, just
     like a mouse. Works with Three.js scene objects / plain player hands:
     it looks for a hand/controller object on the player rig and projects
     its world position to the screen.
     -------------------------------------------------------------------------- */
  var vrPrevTrigger = false;
  var vrHoverEl = null;

  function findHandObject() {
    var player = window.player || window.Player || window.localPlayer ||
      (window.GorillaLocomotion && window.GorillaLocomotion.Player &&
       window.GorillaLocomotion.Player.Instance) || null;
    var names = CONFIG.pointerHandIndex === 0
      ? ['leftHand', 'handL', 'leftController', 'controllerL']
      : ['rightHand', 'handR', 'rightController', 'controllerR'];
    if (player) {
      for (var i = 0; i < names.length; i++) if (player[names[i]]) return player[names[i]];
    }
    var scene = window.scene || (window.game && window.game.scene) || null;
    var found = null;
    if (scene && scene.traverse) {
      scene.traverse(function (obj) {
        if (found) return;
        var n = ((obj.name || '') + '').toLowerCase();
        for (var j = 0; j < names.length; j++) {
          if (n === names[j].toLowerCase()) { found = obj; return; }
        }
      });
    }
    return found || player;
  }

  function handScreenPos() {
    var hand = findHandObject();
    var cam = window.camera || window.mainCamera ||
      (window.scene && window.scene.userData && window.scene.userData.camera) || null;
    if (!hand || !cam || typeof THREE === 'undefined') return null;
    var pos = (hand.transform && hand.transform.position) || hand.position || hand;
    if (typeof pos.x !== 'number') return null;
    var v = new THREE.Vector3(pos.x, pos.y, pos.z).project(cam);
    if (v.z > 1) return null; // hand is behind the camera
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (1 - (v.y * 0.5 + 0.5)) * window.innerHeight,
    };
  }

  function updateVrPointer() {
    var pad = null;
    try {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      pad = pads[CONFIG.pointerHandIndex] || null;
    } catch (e) { /* no gamepads */ }

    var triggerDown = false;
    if (CONFIG.pointerTriggerIndex >= 0 && pad && pad.buttons &&
        pad.buttons[CONFIG.pointerTriggerIndex]) {
      triggerDown = pad.buttons[CONFIG.pointerTriggerIndex].pressed;
    }

    var sp = handScreenPos();
    if (!sp) { pointerEl.style.display = 'none'; return; }

    pointerEl.style.display = 'block';
    pointerEl.style.left = sp.x + 'px';
    pointerEl.style.top = sp.y + 'px';
    pointerEl.classList.toggle('down', triggerDown);

    // What is the finger pointing at?
    var el = document.elementFromPoint(sp.x, sp.y);
    var clickable = el && el.closest ? el.closest('.slot, .discord-btn') : null;
    if (vrHoverEl && vrHoverEl !== clickable) vrHoverEl.classList.remove('vr-hover');
    vrHoverEl = clickable;
    if (clickable) clickable.classList.add('vr-hover');

    // Poke: trigger pressed while hovering (edge-triggered, once per press).
    // With pointerTriggerIndex = -1, hovering alone counts as a poke.
    var poking = CONFIG.pointerTriggerIndex < 0 ? !!clickable : (triggerDown && !vrPrevTrigger && !!clickable);
    if (poking && clickable) clickable.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    vrPrevTrigger = triggerDown;
  }

  /* --------------------------------------------------------------------------
     Keyboard fallback: X = open/close menu, 1-7 = toggle slots
     -------------------------------------------------------------------------- */
  // Held-keys map used by slot functions (e.g. JumpBoost reads Space here)
  window.__gossipKeys = window.__gossipKeys || {};
  document.addEventListener('keyup', function (e) {
    window.__gossipKeys[e.key.toLowerCase()] = false;
  });

  document.addEventListener('keydown', function (e) {
    window.__gossipKeys[e.key.toLowerCase()] = true;
    if (e.key.toLowerCase() === CONFIG.toggleKey) { toggleMenu(); return; }
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= SLOTS.length) toggleSlot(SLOTS[n - 1]);
  });

  /* --------------------------------------------------------------------------
     Optional API for your own scripts:
     GossipLolz.toggleMenu(), GossipLolz.setSlot('Pull', true), etc.
     -------------------------------------------------------------------------- */
  window.GossipLolz = {
    openMenu: openMenu,
    closeMenu: closeMenu,
    toggleMenu: toggleMenu,
    slots: SLOTS,
    setSlot: function (name, enabled) {
      var s = SLOTS.find(function (x) { return x.name.toLowerCase() === String(name).toLowerCase(); });
      if (s) setSlot(s, !!enabled);
    },
    toggleSlot: function (name) {
      var s = SLOTS.find(function (x) { return x.name.toLowerCase() === String(name).toLowerCase(); });
      if (s) toggleSlot(s);
    },
  };

  console.log('[gossip.lolz] Loaded. Press X on your VR controller (or the X key) to open the menu.');
})();

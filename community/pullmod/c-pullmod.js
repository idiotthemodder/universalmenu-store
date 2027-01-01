// game: gg.prismtag
// name: Pull Mod (hold to push)
// description: Hold button -> disable hand colliders + push forward at editable speed

Il2Cpp.perform(() => {
    const asm = Il2Cpp.domain.assembly("Assembly-CSharp").image;
    const Player = asm.class("GorillaLocomotion.Player") || asm.class("Player");
    if (!Player) { console.log("Player not found"); return; }

    // ==== РЕДАКТИРУЕМЫЕ ПАРАМЕТРЫ ====
    const PUSH_SPEED = 12.0;     // скорость толчка (м/с)
    const DOWN_FORCE = 0.5;      // мягкое прижатие вниз (0 = выкл)
    // =================================

    let held = false; // флаг "кнопка зажата" — сюда вешай ввод из vrfrida
    let collidersDisabled = false;

    const getHandColliders = (player) => {
        const list = [];
        const lh = player.field("leftHandFollower").value;
        const rh = player.field("rightHandFollower").value;
        if (lh) {
            const cols = lh.GetComponentsInChildren(Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image.class("UnityEngine.Collider"), true);
            // проще: через gameObject.GetComponentInChildren<Collider>()
        }
        return list;
    };

    const setHandColliders = (player, enabled) => {
        // Отключаем/включаем коллайдеры на объектах рук
        const Collider = Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image.class("UnityEngine.Collider");

        const toggleOn = (transform, on) => {
            if (!transform) return;
            const cols = transform.GetComponentsInChildren(Collider, true);
            for (let i = 0; i < cols.length; i++) {
                const c = cols[i];
                if (c) c.enabled = on;
            }
        };

        const lh = player.field("leftHandFollower").value;
        const rh = player.field("rightHandFollower").value;
        toggleOn(lh, enabled);
        toggleOn(rh, enabled);
    };

    const update = Player.method("LateUpdate") || Player.method("Update");
    if (!update) { console.log("Update not found"); return; }

    update.implementation = function () {
        this.method("LateUpdate").invoke(); // оригинал

        const player = this;

        if (held) {
            // Отключаем коллайдеры рук один раз при нажатии
            if (!collidersDisabled) {
                setHandColliders(player, false);
                collidersDisabled = true;
            }

            const rb = player.field("playerRigidBody").value;
            const head = player.field("headCollider").value;
            if (!rb || !head) return;

            const fwd = head.transform.forward;
            fwd.y = 0;
            const len = Math.sqrt(fwd.x * fwd.x + fwd.z * fwd.z);
            if (len < 0.01) return;
            fwd.x /= len; fwd.z /= len;

            const vel = rb.velocity;
            rb.velocity = new Vector3(
                fwd.x * PUSH_SPEED,
                vel.y - DOWN_FORCE,
                fwd.z * PUSH_SPEED
            );
        } else {
            // Кнопка отпущена — возвращаем коллайдеры
            if (collidersDisabled) {
                setHandColliders(player, true);
                collidersDisabled = false;
            }
        }
    };

    // ==== ПРИВЯЗКА КНОПКИ ====
    // Если vrfrida даёт API кнопок — замени на него. Пример:
    // vrfrida.ui.addToggle("Pull Mod", (state) => { held = state; });
    // Или через XR: vrfrida.xr.onButton("A", (down) => { held = down; });
});
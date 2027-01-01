// fly module for a Gorilla Tag fan game
// called every frame from the agent's tick after the menu framework is up
// game: com.Tdiz.ClaudePlan
const PlayerClass = Il2Cpp.domain.assembly("Assembly-CSharp").image
                       .class("GorillaLocomotion.Player");   // newer fan games: GorillaLocomotion.GTPlayer
const player = PlayerClass.field("Instance").value;           // singleton

// toggle state comes from the framework's menu button, e.g.:
// const flyEnabled = framework.toggle("Fly");

if (flyEnabled && rightTrigger > 0.5) {
    const rb   = player.field("playerRigidBody").value;
    const head = player.field("headCollider").value;
    const fwd  = head.method("get_forward")().value;
    const dt   = Il2Cpp.corlib.class("UnityEngine.Time").method("get_deltaTime").invoke().value;

    const tr   = player.method("get_transform").invoke().value.object;
    const pos  = tr.method("get_position")().value;
    tr.method("set_position").invoke(
        new Il2Cpp.Vector3(pos.x + fwd.x * 10 * dt,
                           pos.y + fwd.y * 10 * dt,
                           pos.z + fwd.z * 10 * dt));
    rb.field("velocity").value = new Il2Cpp.Vector3(0, 0, 0); // no falling
}
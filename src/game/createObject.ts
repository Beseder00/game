import { Vec3, type World } from "cannon-es";
import type { Scene } from "three";
import { DELIVERY_RECIPE, ObjectDeliveryUnit } from "./ObjectDeliveryUnit";
import { launchVelocity } from "./resolvePhysicsTransform";

export type CreateObjectOptions = {
  position: Vec3;
  launchSpeed: number;
};

/** Create one cube and launch it with real initial velocity (kinematics). */
export function createObject(
  scene: Scene,
  world: World,
  options: CreateObjectOptions,
): ObjectDeliveryUnit {
  const v = launchVelocity(options.launchSpeed);
  return new ObjectDeliveryUnit(
    scene,
    world,
    options.position.clone(),
    new Vec3(v.x, v.y, v.z),
    DELIVERY_RECIPE,
  );
}

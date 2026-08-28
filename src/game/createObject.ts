import { Vec3, type World } from "cannon-es";
import type { Scene } from "three";
import { ObjectDeliveryUnit } from "./ObjectDeliveryUnit";

export type CreateObjectOptions = {
  position: Vec3;
  /** Initial motion into the transformer. */
  velocity: Vec3;
};

/** Creates one object and sends it toward the transformer. */
export function createObject(
  scene: Scene,
  world: World,
  options: CreateObjectOptions,
): ObjectDeliveryUnit {
  return new ObjectDeliveryUnit(
    scene,
    world,
    options.position.clone(),
    options.velocity.clone(),
    "delivery",
  );
}

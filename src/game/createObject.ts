import { Vec3, type World } from "cannon-es";
import type { Scene } from "three";
import { DELIVERY_RECIPE, ObjectDeliveryUnit } from "./ObjectDeliveryUnit";

export type CreateObjectOptions = {
  position: Vec3;
  velocity: Vec3;
};

/** Create one object and send it toward the transformer. */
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
    DELIVERY_RECIPE,
  );
}

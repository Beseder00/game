import { Vec3, type World } from "cannon-es";
import type { Scene } from "three";
import { ObjectDeliveryUnit } from "./ObjectDeliveryUnit";

export type SpawnerConfig = {
  position: Vec3;
  /** Base launch velocity toward control points. */
  launchVelocity: Vec3;
  intervalSeconds: number;
  /** Random horizontal jitter so paths vary slightly. */
  jitter: number;
};

/** Repeatedly launches Object Delivery Units into the level. */
export class Spawner {
  private elapsed = 0;
  private readonly config: SpawnerConfig;

  constructor(config: SpawnerConfig) {
    this.config = config;
  }

  update(
    dt: number,
    scene: Scene,
    world: World,
    spawn: (unit: ObjectDeliveryUnit) => void,
  ): void {
    this.elapsed += dt;
    if (this.elapsed < this.config.intervalSeconds) return;
    this.elapsed = 0;

    const j = this.config.jitter;
    const velocity = this.config.launchVelocity.clone();
    velocity.x += (Math.random() - 0.5) * j;
    velocity.y += (Math.random() - 0.5) * j * 0.25;
    velocity.z += (Math.random() - 0.5) * j;

    const unit = new ObjectDeliveryUnit(
      scene,
      world,
      this.config.position.clone(),
      velocity,
      "delivery",
    );
    spawn(unit);
  }
}

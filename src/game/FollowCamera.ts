import { Vector3, type Camera } from "three";

/**
 * Calm stage camera: frames the lane / control point.
 * Soft drift only — does not chase every spawned unit.
 */
export class FollowCamera {
  private readonly home = new Vector3(0, 9, 16);
  private readonly look = new Vector3(0, 1.5, 0);
  private readonly current = new Vector3(0, 9, 16);
  private ready = false;

  /** Optional soft nudge toward a point of interest (e.g. last transform). */
  nudgeToward(x: number, y: number, z: number): void {
    this.look.set(x * 0.35, Math.max(1.2, y * 0.4 + 1), z * 0.35);
  }

  update(camera: Camera, dt: number): void {
    if (!this.ready) {
      this.current.copy(this.home);
      camera.position.copy(this.home);
      camera.lookAt(this.look);
      this.ready = true;
      return;
    }

    const blend = 1 - Math.exp(-1.6 * dt);
    this.current.lerp(this.home, blend);
    camera.position.copy(this.current);
    camera.lookAt(this.look);
  }
}

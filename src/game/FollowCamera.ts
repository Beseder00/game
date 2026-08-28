import { Vector3, type Camera } from "three";

/** Fixed demo camera framing the transformer lane. */
export class FollowCamera {
  private readonly home = new Vector3(1.5, 9.2, 13);
  private readonly look = new Vector3(0, 1.6, 0);
  private ready = false;

  nudgeToward(_x: number, _y: number, _z: number): void {
    // Stage camera stays put — transformer demo, not chase cam.
  }

  update(camera: Camera, _dt: number): void {
    if (this.ready) return;
    camera.position.copy(this.home);
    camera.lookAt(this.look);
    this.ready = true;
  }
}

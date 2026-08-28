import { Vector3, type Camera, type Object3D } from "three";

/** Simple chase camera that keeps the latest action in frame. */
export class FollowCamera {
  private readonly offset = new Vector3(0, 8, 14);
  private readonly lookOffset = new Vector3(0, 0.5, 0);
  private readonly current = new Vector3();
  private readonly lookAt = new Vector3();
  private target: Object3D | null = null;

  setTarget(target: Object3D | null): void {
    this.target = target;
  }

  update(camera: Camera, dt: number): void {
    if (!this.target) return;

    const desired = this.target.position.clone().add(this.offset);
    const blend = 1 - Math.exp(-4 * dt);
    this.current.lerp(desired, blend);
    camera.position.copy(this.current);

    this.lookAt.copy(this.target.position).add(this.lookOffset);
    camera.lookAt(this.lookAt);
  }
}

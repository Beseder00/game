import type { IncomingPhysics, PhysicalSample } from "./types";

/** Base gravitational acceleration (m/s²), downward. cannon-es uses F = m * g. */
export const BASE_GRAVITY_Y = -3.2;

/**
 * Default launch speed (m/s). Paired with LAUNCH_ANGLE_RAD so a default-g
 * ballistic arc from the create bay returns to ring height at x = 0.
 */
export const DEFAULT_LAUNCH_SPEED = 7.2;

/** Fixed launch angle. Speed and gravity then change the real trajectory. */
export const LAUNCH_ANGLE_RAD = (19.5 * Math.PI) / 180;

export function gravityAccelY(gravityMultiplier: number): number {
  return BASE_GRAVITY_Y * gravityMultiplier;
}

/** Initial velocity from launch speed. This is kinematics, not a gate-time v *= s. */
export function launchVelocity(speed: number): {
  x: number;
  y: number;
  z: number;
} {
  return {
    x: speed * Math.cos(LAUNCH_ANGLE_RAD),
    y: speed * Math.sin(LAUNCH_ANGLE_RAD),
    z: 0,
  };
}

export function vectorLength(v: { x: number; y: number; z: number }): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function kineticEnergy(mass: number, speed: number): number {
  return 0.5 * mass * speed * speed;
}

export function weightFromGravity(mass: number, gravityAccel: number): number {
  return mass * Math.abs(gravityAccel);
}

/** Unit vector along travel, or +X if the body is at rest. */
export function travelDirection(velocity: {
  x: number;
  y: number;
  z: number;
}): { x: number; y: number; z: number } {
  const speed = vectorLength(velocity);
  if (speed < 1e-4) {
    return { x: 1, y: 0, z: 0 };
  }
  return {
    x: velocity.x / speed,
    y: velocity.y / speed,
    z: velocity.z / speed,
  };
}

/**
 * Instantaneous impulse J along travel.
 * J is momentum (kg·m/s), not a velocity kick: Δv = J / m.
 */
export function impulseAlongTravel(
  velocity: { x: number; y: number; z: number },
  magnitude: number,
): { x: number; y: number; z: number } {
  const dir = travelDirection(velocity);
  return {
    x: dir.x * magnitude,
    y: dir.y * magnitude,
    z: dir.z * magnitude,
  };
}

/**
 * Outgoing velocity from momentum conservation plus one impulse.
 * p' = m_in * v + J,   v' = p' / m_out
 * Gravity is not applied here — cannon-es integrates F = m g every step.
 */
export function outgoingVelocityFromImpulse(
  incoming: IncomingPhysics,
  impulseJ: { x: number; y: number; z: number },
  outgoingMass: number,
): { x: number; y: number; z: number } {
  const massOut = Math.max(outgoingMass, 1e-6);
  return {
    x: (incoming.mass * incoming.velocity.x + impulseJ.x) / massOut,
    y: (incoming.mass * incoming.velocity.y + impulseJ.y) / massOut,
    z: (incoming.mass * incoming.velocity.z + impulseJ.z) / massOut,
  };
}

export function measureIncomingPhysics(body: {
  mass: number;
  velocity: { x: number; y: number; z: number };
}): IncomingPhysics {
  return {
    mass: body.mass,
    speed: vectorLength(body.velocity),
    velocity: {
      x: body.velocity.x,
      y: body.velocity.y,
      z: body.velocity.z,
    },
  };
}

export function measurePhysicalSample(
  incoming: IncomingPhysics,
  gravityAccel: number,
  impulseMagnitude: number,
): PhysicalSample {
  return {
    ...incoming,
    kineticEnergy: kineticEnergy(incoming.mass, incoming.speed),
    impulseMagnitude,
    weight: weightFromGravity(incoming.mass, gravityAccel),
    gravityAccel: Math.abs(gravityAccel),
  };
}

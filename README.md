# Transformer Control Point — MVP

Browser prototype of the core loop:

1. A spawner launches **Object Delivery Units** (cyan cubes).
2. Units fly through the level with rigid-body physics.
3. Entering a yellow **Control Point** destroys the unit and spawns a transformed form (pink sphere).
4. Velocity is transferred (with optional scale + impulse) so momentum continues.

## Run

```bash
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173`).

## Modular layout

| Module | Role |
| --- | --- |
| `src/game/ObjectDeliveryUnit.ts` | Delivery / transformed rigid bodies |
| `src/game/ControlPoint.ts` | Trigger volume + transform + burst |
| `src/game/Spawner.ts` | Repeated launches toward control points |
| `src/game/FollowCamera.ts` | Chase camera on latest action |
| `src/game/Game.ts` | Scene, physics world, wiring |

## MVP knobs (on each Control Point)

- `gravityMultiplier`
- `velocityScale`
- `impulse` (optional world-space kick on transform)

## Out of scope (intentionally)

Multiple recipes, complex morphs, force fields, UI tools, save/load.

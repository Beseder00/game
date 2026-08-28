# Control Point Transformer

Not a game — a transformer.

1. **Create object** (a cube)
2. **Set physics** (launch velocity, gravity, impulse) and **expression** (methylation, plasticity, potency)
3. Object **passes through** — real Newtonian motion plus an epigenetic form change

## Two layers

**Layer 1 — physics** (cannon-es, honest mechanics)

- **Gravity** changes world `g`. cannon-es integrates `F = m g` each step, so weight and trajectory change. Gravity does not pick a mesh.
- **Velocity** is launch speed at create time. Incoming velocity is conserved unless a real force or impulse acts. There is no `v *= scale` at the gate.
- **Impulse** is `J = Δp = m Δv`, applied along travel as an instantaneous momentum change on the same mass.

**Layer 2 — epigenetics** (gene expression, not physics)

- **Methylation** — how silenced vs open expression is
- **Plasticity** — how much the environment can rewrite expression
- **Potency** — how far the expressed form can drift from the created cube

Expression state = those knobs + terms from real physical quantities (kinetic energy, `|J|`, weight). The mesh mapping is named as expression.

## Run

```bash
npm install
npm run dev -- --host 0.0.0.0 --port 5180
```

Open `http://localhost:5180/`

## Modules

| Module | Role |
| --- | --- |
| `createObject.ts` | Create a cube and launch it with real initial velocity |
| `resolvePhysicsTransform.ts` | Kinematics only: launch `v`, `J = Δp`, physical samples |
| `resolveEpigeneticExpression.ts` | Expression state + phenotype (the visible form) |
| `ControlPoint.ts` | Gate — applies impulse as Δp, then expression → mesh |
| `ObjectDeliveryUnit.ts` | Rigid body + mesh (cube in, expressed form out) |
| `TestChamber.ts` | Demo chamber set dressing |
| `Game.ts` | HUD knobs, world gravity, create → transform |

## Out of scope

Scoring, levels, campaigns, designer toolchains, multiple simultaneous recipes.

# Control Point Transformer

Not a game — a transformer.

1. **Create object**
2. **Set transformer config** (velocity scale, gravity feel, impulse)
3. Object **passes through** the Control Point → transforms using that config

## Run

```bash
npm install
npm run dev -- --host 0.0.0.0 --port 5180
```

Open `http://localhost:5180/`

## Modules

| Module | Role |
| --- | --- |
| `createObject.ts` | Create an object and send it in |
| `ControlPoint.ts` | Transformer gate — applies live config on pass-through |
| `ObjectDeliveryUnit.ts` | Object forms (cube → icosahedron for now) |
| `TestChamber.ts` | Demo chamber set dressing |
| `Game.ts` | Wires create → configure → transform |

## Config knobs (on the transformer)

- `velocityScale`
- `gravityMultiplier`
- `impulse`

## Out of scope

Scoring, levels, campaigns, designer toolchains, multiple simultaneous recipes.

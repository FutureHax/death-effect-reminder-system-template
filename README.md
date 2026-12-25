# Death Effect Reminder system adapter template

Copy this repo, rename three strings, edit the profile object in `scripts/profile.js`, install alongside [Death Effect Reminder](https://github.com/FutureHax/Death-Effect-Reminder).

**Prerequisites:** Foundry v13+, Death Effect Reminder (core), and your target system installed in the dev world.

## Quick start

1. **Use this template** on GitHub ([`FutureHax/death-effect-reminder-system-template`](https://github.com/FutureHax/death-effect-reminder-system-template)).
2. **Rename** in `module.json`: `id`, `title`, `relationships.systems[0].id`, manifest URLs.
3. **Edit** `scripts/profile.js`: `systemId`, field paths, and optional `useItem` / `rollSave` handlers.
4. **Install** core + your adapter in `Data/modules/`, enable both, kill an NPC in combat, confirm the reminder card.

Registration is already wired in `scripts/profile.js`:

```javascript
import { registerYourProfile } from "./profile.js";

Hooks.once("init", () => {
  Hooks.on("death-effect-reminder.registerSystemProfiles", registerYourProfile);
});
```

Inside `registerYourProfile(api)`:

```javascript
api.registerSystemProfile({
  systemId: "your-system-id", // must match game.system.id
  actorTypes: ["npc"],
  actorTextSources: [["system.details.biography", "description"]],
  itemTextPaths: ["system.description"],
  skippedItemTypes: ["spell"],
  supportsSaveRoll: false,
  async useItem(actor, item, event) { /* open sheet or roll */ },
  async rollSave(actor, { ability, event }) { /* or return null */ },
});
```

Official adapters with richer profiles (native activity buttons, system saves): [dnd5e](https://github.com/FutureHax/death-effect-reminder-dnd5e), [Pirate Borg](https://github.com/FutureHax/death-effect-reminder-pirateborg), [PF2e](https://github.com/FutureHax/death-effect-reminder-pf2e).

## Adapter profile checklist

| Key | Purpose |
|-----|---------|
| `systemId` | Must match `game.system.id` |
| `hpPath` | Dot path for HP change hooks (optional) |
| `readActorHp` | Custom HP reader when a path is not enough |
| `isFreshDeathTransition` | When HP/defeated signals count as "just died" |
| `isFreshReviveTransition` | When to clear per-round dedupe on revive |
| `defeatedStatusId` | Dead/defeated status slug for your system |
| `actorTypes` | Default watched types (core applies only if GM has not customized) |
| `actorTextSources` | `[path, sourceLabel]` pairs for actor-level prose |
| `itemTextPaths` | Dot paths on items to scan |
| `skippedItemTypes` | Item types to ignore (usually `spell`) |
| `patterns` | Extra regex by category, merged into core catalog |
| `itemNameHints` | High-confidence item names (e.g. Death Burst) |
| `structuredHint(item)` | Optional non-regex signal |
| `sourceLabel(source, items)` | Card group labels for your field names |
| `normalizeAbilityKey(label)` | Map save prose to ability keys |
| `matchSupportsSaveRoll(match)` | Per-match save button gate |
| `supportsSaveRoll` | Show Saving Throws section at all |
| `abilityLabel(key)` | Button label for ability key |
| `useItem(actor, item, event)` | Item button dispatch |
| `rollSave(actor, { ability, event })` | Save button dispatch |

Core merges your paths with its generic superset. You cannot scan *less* than core alone. Core applies `actorTypes` defaults and re-runs world tagging when your adapter is installed.

## API reference

On `game.modules.get("death-effect-reminder").api`:

- `registerSystemProfile(profile)`
- `getActiveProfile()`
- `useItemAction(actor, item, event)`
- `rollSaveAction(actor, options)`
- `getItemDeathEffectFlag(item)` / `setItemDeathEffectFlag(item, data)`

Full contract: [Death Effect Reminder SPEC — Profile contract (Tier 1)](https://github.com/FutureHax/Death-Effect-Reminder/blob/main/docs/SPEC.md).

## Test

Run the contract test. It needs Node 24 and no install:

```bash
node --test
```

`tests/contract.test.mjs` checks `module.json` and the shape of the profile that `scripts/profile.js` registers. With a checkout of the core, set `DEATH_EFFECT_REMINDER_CORE_DIR=<path>` to also run the profile through the core's real `registerSystemProfile`; those cases skip otherwise, including in CI.

Then check it in Foundry:

1. Enable Death Effect Reminder (core) and your adapter.
2. Drop an NPC with a death-triggered feature into the world.
3. Kill it in combat and you should get a reminder card.

## License

MIT

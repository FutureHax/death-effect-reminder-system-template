/**
 * System adapter profile for Death Effect Reminder.
 *
 * Copy this file, replace `your-system-id`, and fill in the fields your
 * system needs. Registration runs on the core hook
 * `death-effect-reminder.registerSystemProfiles`.
 *
 * Core merges your profile with a generic superset. Omitted optional fields
 * fall back to generic behavior. See Death Effect Reminder SPEC section
 * "Profile contract (Tier 1)" for the full field list.
 */

function registerYourSystemProfile(api) {
  api.registerSystemProfile({
    systemId: "your-system-id",

    // Death detection (optional; core defaults cover HP 0 and CONFIG defeated)
    // hpPath: "system.attributes.hp.value",
    // readActorHp: (actor) => actor?.system?.attributes?.hp?.value,
    // isFreshDeathTransition: (actor, { oldHp, newHp, source }) => false,
    // isFreshReviveTransition: (actor, { oldHp, newHp }) => false,
    // defeatedStatusId: "dead",

    // World default when actorTypes setting is still "creature,npc"
    actorTypes: ["npc"],

    // Text scanning
    actorTextSources: [["system.details.biography", "description"]],
    itemTextPaths: ["system.description"],
    skippedItemTypes: ["spell"],
    // patterns: { save: [/your save regex/i] },
    // itemNameHints: [/^death burst$/i],
    // structuredHint: (item) => false,

    // Reminder card labels and save buttons
    // sourceLabel: (source, items) => source,
    // normalizeAbilityKey: (label) => label.toLowerCase(),
    // matchSupportsSaveRoll: (match) => Boolean(match?.ability),
    supportsSaveRoll: false,
    // abilityLabel: (ability) => ability,

    async useItem(_actor, item) {
      if (item?.sheet?.render) return item.sheet.render(true);
      return null;
    },
    async rollSave() {
      return null;
    },
  });
}

Hooks.once("init", () => {
  Hooks.on("death-effect-reminder.registerSystemProfiles", registerYourSystemProfile);
});

/**
 * Contract test for this adapter starter. No install needed:
 *
 *   node --test
 *
 * It loads scripts/profile.js with a stubbed `Hooks`, captures the profile the
 * adapter passes to `api.registerSystemProfile`, and checks its shape against
 * the Death Effect Reminder "Profile contract (Tier 1)".
 *
 * The last group runs the same profile through the real core and is skipped
 * unless DEATH_EFFECT_REMINDER_CORE_DIR names a checkout of the core:
 *
 *   DEATH_EFFECT_REMINDER_CORE_DIR=../Death-Effect-Reminder node --test
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CORE_ID = "death-effect-reminder";
const PROFILE_HOOK = `${CORE_ID}.registerSystemProfiles`;
const CORE_DIR_VARIABLE = "DEATH_EFFECT_REMINDER_CORE_DIR";

// Fields the core reads from a profile, from the core SPEC and profiles.js.
// The core ignores any other key, so a typo here would fail silently in play.
const FUNCTION_FIELDS = [
  "readActorHp",
  "isFreshDeathTransition",
  "isFreshReviveTransition",
  "structuredHint",
  "sourceLabel",
  "normalizeAbilityKey",
  "matchSupportsSaveRoll",
  "abilityLabel",
  "useItem",
  "rollSave",
  "buildNativeActionSections",
];
const STRING_ARRAY_FIELDS = ["actorTypes", "itemTextPaths", "skippedItemTypes"];
const KNOWN_FIELDS = new Set([
  "systemId",
  "hpPath",
  "defeatedStatusId",
  "actorTextSources",
  "patterns",
  "itemNameHints",
  "scanItemName",
  "supportsSaveRoll",
  ...FUNCTION_FIELDS,
  ...STRING_ARRAY_FIELDS,
]);

function readManifest() {
  return JSON.parse(fs.readFileSync(path.join(root, "module.json"), "utf8"));
}

/** Hooks double that records registrations and can fire them. */
function createHooks() {
  const once = new Map();
  const on = new Map();
  const add = (map, name, handler) => map.set(name, [...(map.get(name) ?? []), handler]);
  return {
    registered: { once, on },
    once: (name, handler) => add(once, name, handler),
    on: (name, handler) => add(on, name, handler),
    callAll(name, ...args) {
      for (const handler of once.get(name) ?? []) handler(...args);
      once.delete(name);
      for (const handler of on.get(name) ?? []) handler(...args);
      return true;
    },
  };
}

// scripts/profile.js registers on evaluation, so the stub must exist before the
// import. Only `Hooks` is stubbed: Foundry evaluates esmodules before `game`
// and `CONFIG` exist, so a script that touches them at the top level throws
// here as it would in Foundry. The import runs once; every test shares it.
const hooks = createHooks();
globalThis.Hooks = hooks;
for (const file of readManifest().esmodules) {
  await import(pathToFileURL(path.join(root, file)).href);
}
const subscribedBeforeInit = hooks.registered.on.has(PROFILE_HOOK);
const waitsForInit = hooks.registered.once.has("init");
hooks.callAll("init");

function captureProfile() {
  const profiles = [];
  hooks.callAll(PROFILE_HOOK, { registerSystemProfile: (profile) => profiles.push(profile) });
  assert.equal(profiles.length, 1, "the adapter must register exactly one profile on the core hook");
  return profiles[0];
}

test("module.json is a valid Foundry manifest that requires the core", () => {
  const manifest = readManifest();

  for (const field of ["id", "title", "description", "version"]) {
    assert.equal(typeof manifest[field], "string", `module.json ${field} must be a string`);
    assert.notEqual(manifest[field].trim(), "", `module.json ${field} must not be empty`);
  }
  assert.match(manifest.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, "module.json id must be lowercase kebab-case");
  assert.match(manifest.version, /^\d+\.\d+\.\d+/, "module.json version must be semantic");
  for (const field of ["minimum", "verified"]) {
    assert.match(String(manifest.compatibility?.[field] ?? ""), /^\d+/, `compatibility.${field} is required`);
  }
  assert.ok(Array.isArray(manifest.authors), "module.json authors must be an array");

  assert.ok(Array.isArray(manifest.esmodules) && manifest.esmodules.length > 0, "esmodules must list the script");
  for (const file of manifest.esmodules) {
    assert.ok(fs.existsSync(path.join(root, file)), `esmodules entry ${file} does not exist`);
  }

  const core = manifest.relationships?.requires?.find((entry) => entry.id === CORE_ID);
  assert.ok(core, `relationships.requires must name ${CORE_ID}`);
  assert.equal(core.type, "module");
  const systems = manifest.relationships?.systems;
  assert.ok(Array.isArray(systems) && systems.length === 1, "relationships.systems must name one system");
});

test("the script subscribes to the core hook once, from init", () => {
  assert.equal(waitsForInit, true, "the script must register a Hooks.once init handler");
  assert.equal(subscribedBeforeInit, false, "the core hook subscription belongs inside init");
  assert.equal(hooks.registered.on.get(PROFILE_HOOK)?.length, 1, `init must subscribe to ${PROFILE_HOOK}`);
});

test("the profile targets the system named in module.json", () => {
  const profile = captureProfile();

  assert.equal(typeof profile.systemId, "string");
  assert.notEqual(profile.systemId, "");
  assert.equal(profile.systemId, readManifest().relationships.systems[0].id);
});

test("the profile uses only fields the core reads, with the documented types", () => {
  const profile = captureProfile();

  for (const key of Object.keys(profile)) {
    assert.ok(KNOWN_FIELDS.has(key), `profile.${key} is not a field the core reads`);
  }
  for (const key of FUNCTION_FIELDS) {
    if (profile[key] === undefined) continue;
    assert.equal(typeof profile[key], "function", `profile.${key} must be a function`);
  }
  for (const key of STRING_ARRAY_FIELDS) {
    if (profile[key] === undefined) continue;
    assert.ok(Array.isArray(profile[key]), `profile.${key} must be an array`);
    for (const value of profile[key]) {
      assert.equal(typeof value, "string", `profile.${key} entries must be strings`);
      assert.notEqual(value, "", `profile.${key} entries must not be empty`);
    }
  }
  for (const key of ["hpPath", "defeatedStatusId"]) {
    if (profile[key] === undefined || profile[key] === null) continue;
    assert.equal(typeof profile[key], "string", `profile.${key} must be a string`);
  }
  for (const key of ["supportsSaveRoll", "scanItemName"]) {
    if (profile[key] === undefined) continue;
    assert.equal(typeof profile[key], "boolean", `profile.${key} must be a boolean`);
  }

  if (profile.actorTextSources !== undefined) {
    assert.ok(Array.isArray(profile.actorTextSources), "profile.actorTextSources must be an array");
    for (const entry of profile.actorTextSources) {
      assert.ok(Array.isArray(entry) && entry.length === 2, "actorTextSources entries are [path, sourceLabel]");
      assert.ok(
        entry.every((part) => typeof part === "string" && part !== ""),
        "actorTextSources path and label must be non-empty strings",
      );
    }
  }
  if (profile.itemNameHints !== undefined) {
    assert.ok(Array.isArray(profile.itemNameHints), "profile.itemNameHints must be an array");
    assert.ok(
      profile.itemNameHints.every((hint) => hint instanceof RegExp),
      "itemNameHints entries must be RegExp",
    );
  }
  if (profile.patterns !== undefined) {
    assert.ok(profile.patterns && typeof profile.patterns === "object", "profile.patterns must be an object");
    for (const [category, regexes] of Object.entries(profile.patterns)) {
      assert.ok(
        Array.isArray(regexes) && regexes.every((regex) => regex instanceof RegExp),
        `patterns.${category} must be an array of RegExp`,
      );
    }
  }
});

// Describes the starter handlers. Replace it when you write real ones.
test("the starter handlers open the item sheet and decline save rolls", async () => {
  const profile = captureProfile();
  const rendered = [];
  const item = { sheet: { render: (force) => rendered.push(force) } };

  await profile.useItem({}, item, {});
  assert.deepEqual(rendered, [true]);
  assert.equal(await profile.useItem({}, {}, {}), null);
  assert.equal(await profile.rollSave({}, { ability: "con" }), null);
  assert.equal(profile.supportsSaveRoll, false, "save buttons stay off while rollSave does nothing");
});

// ---------------------------------------------------------------------------
// Real core. Skipped unless DEATH_EFFECT_REMINDER_CORE_DIR is set.
// ---------------------------------------------------------------------------

const coreDir = process.env[CORE_DIR_VARIABLE] ? path.resolve(process.env[CORE_DIR_VARIABLE]) : null;
const skip = coreDir
  ? false
  : `${CORE_DIR_VARIABLE} is not set; point it at a Death-Effect-Reminder checkout to run the core contract`;

async function importCoreProfiles() {
  const file = path.join(coreDir, "foundry_vtt", "scripts", "profiles.js");
  assert.ok(
    fs.existsSync(file),
    `${CORE_DIR_VARIABLE}=${coreDir} is not a Death Effect Reminder checkout: ${file} is missing`,
  );
  return import(pathToFileURL(file).href);
}

test("the core's own hook call registers the profile", { skip }, async () => {
  const core = await importCoreProfiles();
  const { systemId } = captureProfile();

  // fireRegisterProfilesHook() is what the core runs at startup. It calls the
  // global Hooks with the real API, so the hook name and the API are both real.
  core.fireRegisterProfilesHook();

  const registered = core.getRegisteredProfile(systemId);
  assert.ok(registered, `the core has no profile for ${systemId} after firing its hook`);
  assert.equal(core.getActiveProfile(systemId), registered);
});

test("the core validates and merges every field the profile declares", { skip }, async () => {
  const core = await importCoreProfiles();
  const profile = captureProfile();

  const merged = core.registerSystemProfile(profile);

  for (const key of Object.keys(profile)) {
    assert.ok(key in merged, `the core drops profile.${key}; it is not part of the core contract`);
  }
  assert.equal(merged.systemId, profile.systemId);
  assert.deepEqual(merged.actorTypes, profile.actorTypes);
  assert.equal(merged.useItem, profile.useItem);
  assert.equal(merged.rollSave, profile.rollSave);
  assert.equal(merged.supportsSaveRoll, profile.supportsSaveRoll);
  const mergedActorPaths = merged.actorTextSources.map((entry) => (Array.isArray(entry) ? entry[0] : entry.path));
  for (const [sourcePath] of profile.actorTextSources ?? []) {
    assert.ok(mergedActorPaths.includes(sourcePath), `the core lost actor text source ${sourcePath}`);
  }
  for (const itemPath of profile.itemTextPaths ?? []) {
    assert.ok(merged.itemTextPaths.includes(itemPath), `the core lost item text path ${itemPath}`);
  }
  for (const type of profile.skippedItemTypes ?? []) {
    assert.ok(merged.skippedItemTypes.includes(type), `the core lost skipped item type ${type}`);
  }
});

test("the core's readers work with the merged profile", { skip }, async () => {
  const core = await importCoreProfiles();
  const merged = core.registerSystemProfile(captureProfile());
  const actor = { system: { attributes: { hp: { value: 0 } } } };

  assert.equal(typeof core.readActorHp(actor, merged), "number");
  assert.equal(core.isFreshDeathTransition(actor, { oldHp: 3, newHp: 0 }, merged), true);
  assert.equal(core.isFreshReviveTransition(actor, { oldHp: 0, newHp: 2 }, merged), true);
  assert.equal(typeof core.getDefeatedStatusId(merged), "string");
  const patterns = core.buildActivePatternList(merged);
  assert.ok(patterns.length > 0);
  assert.ok(patterns.every((entry) => typeof entry.category === "string" && entry.regex instanceof RegExp));
  assert.equal(typeof core.labelForSource("description", [], merged), "string");
  assert.equal(typeof core.normalizeAbilityKey("Constitution", merged), "string");
});

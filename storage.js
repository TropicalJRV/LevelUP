const STORAGE_KEY = "Levelup-data";

function migrate(d) {
  d.settings = { ...defaultData.settings, ...(d.settings || {}) };

  for (const s of d.stats) {
    if (s.active === undefined) s.active = true;
    if (s.custom === undefined) s.custom = false;
  }
  for (const def of defaultData.stats) {
    if (!d.stats.some((s) => s.id === def.id)) d.stats.push(structuredClone(def));
  }

  if (!d.checklist) d.checklist = structuredClone(defaultData.checklist);
  if (!d.checklist.items) d.checklist.items = [];
  if (!d.checklist.done) d.checklist.done = {};
  const defaultGroups = { k_hygiene: "body", k_water: "body", k_meal: "body", k_move: "body", k_plan: "discipline", k_winddown: "body" };
  for (const item of d.checklist.items) {
    if (item.xp === undefined) item.xp = 5;
    if (!item.statId) item.statId = defaultGroups[item.id] || "discipline";
  }

  if (d.lastGenerated === undefined) d.lastGenerated = null;
  if (d.lastBackup === undefined) d.lastBackup = null;

  d.version = 2;
  return d;
}

function loadData() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return migrate(JSON.parse(saved));
  } catch (err) {
    console.error("Could not load save:", err);
    try {
      if (saved) localStorage.setItem(STORAGE_KEY + "-corrupt", saved);
    } catch (e) {
      console.error(e);
    }
  }
  return migrate(structuredClone(defaultData));
}

function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function downloadBackup(data) {
  data.lastBackup = todayString();
  saveData(data);

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `levelup-backup-${todayString()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isValidSave(obj) {
  return (
    obj &&
    Array.isArray(obj.stats) &&
    Array.isArray(obj.quests) &&
    Array.isArray(obj.log) &&
    typeof obj.settings === "object" &&
    typeof obj.settings.dailyXpCap === "number"
  );
}
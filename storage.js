const STORAGE_KEY = "Levelup-data";

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (err) {
    console.error("Could not load save:", err);
  }
  return structuredClone(defaultData);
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
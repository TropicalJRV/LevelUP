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
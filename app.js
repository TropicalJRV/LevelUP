const data = loadData();

function ensureTodayQuests() {
  const today = todayString();
  const hasToday = data.quests.some((q) => q.dueDate === today);
  if (!hasToday) {
    data.quests.push(...genDailyQuest(3));
    saveData(data);
  }
}

function renderToday() {
  const earned = xpEarnedToday(data);
  const cap = data.settings.dailyXpCap;
  document.getElementById("today").textContent =
    `XP today: ${earned} / ${cap}`;
}

function renderQuests() {
  const container = document.getElementById("quests");
  container.innerHTML = "";

  const todays = data.quests.filter((q) => q.dueDate === todayString());

  for (const quest of todays) {
    const done = quest.status === "done";
    const card = document.createElement("div");
    card.className = "quest-card" + (done ? " done" : "");
    card.innerHTML = `
      <div class="quest-info">
        <div class="quest-title">${quest.title}</div>
        <div class="quest-meta">
          ${quest.statId} · ${quest.xp} XP · ~${quest.estimateMinutes} min
        </div>
      </div>
      <button ${done ? "disabled" : ""}>${done ? "Done" : "Complete"}</button>
    `;
    card.querySelector("button").addEventListener("click", () => {
      handleComplete(quest.id);
    });
    container.appendChild(card);
  }
}

function handleComplete(questId) {
  const result = completeQuest(data, questId);
  if (!result) return;
  saveData(data);

  let text = `+${result.xpEarned} XP to ${result.statName}.`;
  if (result.capped) text += " Daily XP cap reached.";
  if (result.leveledUp) text += " LEVEL UP!";
  document.getElementById("message").textContent = text;

  renderAll();
}

function renderStats() {
  const container = document.getElementById("stats");
  container.innerHTML = "";

  for (const stat of data.stats) {
    const p = getProgress(stat.xp);
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `
      <div class="stat-header">
        <span class="stat-name">${stat.name}</span>
        <span class="stat-level">Lv ${p.level}</span>
      </div>
      <div class="bar">
        <div class="bar-fill" style="width: ${p.percent}%"></div>
      </div>
      <div class="stat-xp">${p.xpIntoLevel} / ${p.xpNeeded} XP</div>
    `;
    container.appendChild(card);
  }
}

function renderAll() {
  renderToday();
  renderQuests();
  renderStats();
}

ensureTodayQuests();
renderAll();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
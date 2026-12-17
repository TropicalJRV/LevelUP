function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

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
        <div class="quest-title">${esc(quest.title)}</div>
        <div class="quest-meta">
          ${quest.statId} · ${quest.xp} XP · ~${quest.estimateMinutes} min
        </div>
      </div>
      <div class="quest-actions">
        <button class="complete" ${done ? "disabled" : ""}>${done ? "Done" : "Complete"}</button>
        <button class="delete" title="Delete">✕</button>
      </div>
    `;
    card.querySelector(".complete").addEventListener("click", () => handleComplete(quest.id));
    card.querySelector(".delete").addEventListener("click", () => {
      if (confirm("Delete this quest?")) {
        deleteQuest(data, quest.id);
        saveData(data);
        renderAll();
      }
    });
    container.appendChild(card);
  }
}

function handleComplete(questId) {
  const result = completeQuest(data, questId);
  if (!result) return;
  saveData(data);

  let text = `+${result.xpEarned} XP to ${result.statName}.`;
  if (result.bonus > 0) text += ` +${result.bonus} Discipline streak bonus.`;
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

function renderStreak() {
  const streak = getStreak(data);
  document.getElementById("streak").textContent =
    streak > 0 ? `🔥 ${streak}-day streak` : "No streak yet. Complete a quest to start one.";
}

function setupForm() {
  const select = document.getElementById("f-stat");
  for (const stat of data.stats) {
    const opt = document.createElement("option");
    opt.value = stat.id;
    opt.textContent = stat.name;
    select.appendChild(opt);
  }
  document.getElementById("f-due").value = todayString();

  document.getElementById("quest-form").addEventListener("submit", (e) => {
    e.preventDefault();
    addQuest(data, {
      title: document.getElementById("f-title").value.trim(),
      statId: select.value,
      xp: Number(document.getElementById("f-xp").value),
      estimateMinutes: Number(document.getElementById("f-minutes").value),
      dueDate: document.getElementById("f-due").value || todayString(),
      resourceUrl: document.getElementById("f-url").value || null,
    });
    saveData(data);
    e.target.reset();
    document.getElementById("f-due").value = todayString();
    renderAll();
  });
}

function renderUpcoming() {
  const container = document.getElementById("upcoming");
  const today = todayString();
  const later = data.quests
    .filter((q) => q.status === "active" && q.dueDate > today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  container.innerHTML = later.length
    ? later.map((q) => `<div class="quest-meta">${q.dueDate} · ${esc(q.title)} (${q.estimateMinutes} min)</div>`).join("")
    : `<div class="quest-meta">Nothing scheduled.</div>`;
}

function renderAll() {
  renderToday();
  renderUpcoming();
  renderStreak();
  renderQuests();
  renderStats();
}

ensureTodayQuests();
setupForm();
renderAll();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
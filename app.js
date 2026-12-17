function esc(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

const data = loadData();

function ensureTodayQuests() {
  const today = todayString();
  if (data.lastGenerated === today) return;

  if (!data.lastGenerated && data.quests.some((q) => q.dueDate === today)) {
    data.lastGenerated = today;
    saveData(data);
    return;
  }

  data.quests.push(...genDailyQuest(data, 3));
  data.lastGenerated = today;
  saveData(data);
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

function setupSuggest() {
  document.getElementById("suggest-btn").addEventListener("click", () => {
    const [quest] = genDailyQuest(data, 1);
    if (!quest) {
      document.getElementById("message").textContent =
        "You already have a quest for every stat today.";
      return;
    }
    data.quests.push(quest);
    saveData(data);
    renderAll();
  });
}

function renderBackup() {
  const el = document.getElementById("backup-status");
  if (!data.lastBackup) {
    el.textContent = "Last backup: never";
    return;
  }
  const days = Math.round((new Date(todayString()) - new Date(data.lastBackup)) / 86400000);
  el.textContent = days === 0 ? "Last backup: today" : `Last backup: ${days} day(s) ago`;
}

function setupBackup() {
  document.getElementById("export-btn").addEventListener("click", () => {
    downloadBackup(data);
    renderBackup();
  });

  document.getElementById("import-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!isValidSave(imported)) throw new Error("Not a LevelUp backup");
      if (!confirm("This replaces ALL progress on this device with the backup. Continue?")) return;
      saveData(imported);
      location.reload();
    } catch (err) {
      console.error(err);
      document.getElementById("message").textContent = "That file isn't a valid LevelUp backup.";
    } finally {
      e.target.value = ""; // lets you pick the same file again later
    }
  });
}

function renderReview() {
  const r = getWeeklyReview(data);
  const container = document.getElementById("review");

  const maxDay = Math.max(1, ...r.xpByDay.map((d) => d.xp));
  const maxStat = Math.max(1, ...Object.values(r.xpByStat));

  const days = r.xpByDay.map((d) => {
    const label = new Date(d.date + "T00:00:00").toLocaleDateString("en-US", { weekday: "short" });
    const height = Math.round((d.xp / maxDay) * 100);
    return `
      <div class="day-col">
        <div class="day-xp">${d.xp}</div>
        <div class="day-bar" style="height: ${height}px"></div>
        <div class="day-label">${label}</div>
      </div>`;
  }).join("");

  const stats = data.stats.map((s) => {
    const xp = r.xpByStat[s.id] || 0;
    return `
      <div class="review-row">
        <span class="review-name">${s.name}</span>
        <div class="bar"><div class="bar-fill" style="width: ${(xp / maxStat) * 100}%"></div></div>
        <span class="review-xp">${xp}</span>
      </div>`;
  }).join("");

  container.innerHTML = `
    <div class="review-summary">
      <div><strong>${r.totalXp}</strong><span>XP earned</span></div>
      <div><strong>${r.activeDays}/7</strong><span>active days</span></div>
      <div><strong>${r.completed}</strong><span>quests done</span></div>
      <div><strong>${r.skipped}</strong><span>skipped</span></div>
    </div>
    <div class="day-chart">${days}</div>
    <div class="review-stats">${stats}</div>
    <p class="review-focus">Suggested focus: <strong>${r.weakest.name}</strong>
      (Lv ${getLevel(r.weakest.xp)}, your lowest). Add or pick a quest for it this week.</p>
  `;
}

function renderAll() {
  renderToday();
  renderUpcoming();
  renderReview();
  renderStreak();
  renderQuests();
  renderStats();
}

pruneOldQuests(data);
ensureTodayQuests();
setupForm();
setupSuggest();
setupBackup();
renderAll();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
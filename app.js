function esc(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const data = loadData();

const $ = (id) => document.getElementById(id);
const statName = (id) => (data.stats.find((s) => s.id === id) || { name: id }).name;
const say = (text) => { $("message").textContent = text; };

function ensureTodayQuests() {
  const today = todayString();
  if (data.lastGenerated === today) return;

  const existing = data.quests.filter((q) => q.dueDate === today).length;
  const need = Math.max(0, data.settings.questsPerDay - existing);
  if (need > 0) data.quests.push(...genDailyQuest(data, need));

  data.lastGenerated = today;
  saveData(data);
}

function showTab(name) {
  document.querySelectorAll(".tab").forEach((t) => { t.hidden = t.id !== "tab-" + name; });
  document.querySelectorAll("#tabs button").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === name)
  );
  window.scrollTo(0, 0);
}

function setupTabs() {
  document.querySelectorAll("#tabs button").forEach((btn) =>
    btn.addEventListener("click", () => showTab(btn.dataset.tab))
  );
}

function applyCompact() {
  document.body.classList.toggle("compact", !!data.settings.compact);
}

function renderHeader() {
  const o = getOverall(data);
  $("overall-level").textContent = `Level ${o.level}`;
  $("overall-fill").style.width = o.percent + "%";
  $("overall-xp").textContent = `${o.xpIntoLevel} / ${o.xpNeeded} XP to level ${o.level + 1}`;

  $("today").textContent = `XP today ${xpEarnedToday(data)} / ${data.settings.dailyXpCap}`;

  const streak = getStreak(data);
  $("streak").textContent = streak > 0 ? `🔥 ${streak}-day streak` : "No streak yet";
}

function renderChecklist() {
  const box = $("checklist");
  const done = checklistDoneToday(data);
  box.innerHTML = "";

  for (const item of data.checklist.items) {
    const row = document.createElement("label");
    row.className = "check-item";
    row.innerHTML = `
      <input type="checkbox" ${done.includes(item.id) ? "checked" : ""}>
      <span>${esc(item.title)}</span>
      <span class="xp-tag">+${item.xp} XP · ${esc(statName(item.statId))}</span>
    `;
    row.querySelector("input").addEventListener("change", () => {
      const result = toggleChecklistItem(data, item.id);
      saveData(data);
      if (result && result.checked && result.xpEarned > 0) {
        let text = `+${result.xpEarned} XP to ${result.statName}.`;
        if (result.capped) text += " Daily XP cap reached.";
        if (result.leveledUp) text += ` ${result.statName} level up!`;
        if (result.overallLeveledUp) text += " OVERALL LEVEL UP!";
        say(text);
      } else if (result && result.checked && result.capped) {
        say("Daily XP cap reached, so this one gave no XP.");
      } else {
        say("");
      }
      renderAll();
    });
    box.appendChild(row);
  }

  if (data.checklist.items.length === 0) {
    box.innerHTML = `<p class="muted">No items yet. Add some in Settings.</p>`;
  }

  const finished = data.checklist.items.filter((i) => done.includes(i.id)).length;
  $("check-count").textContent = `${finished}/${data.checklist.items.length}`;
}

function renderChecklistEditor() {
  const box = $("checklist-editor");
  box.innerHTML = "";
  for (const item of data.checklist.items) {
    const row = document.createElement("div");
    row.className = "group-row";
    row.innerHTML = `<span>${esc(item.title)} <span class="muted">+${item.xp} XP · ${esc(statName(item.statId))}</span></span><button class="btn small danger">Remove</button>`;
    row.querySelector("button").addEventListener("click", () => {
      removeChecklistItem(data, item.id);
      saveData(data);
      renderAll();
    });
    box.appendChild(row);
  }
}

function renderQuests() {
  const container = $("quests");
  container.innerHTML = "";

  const activeIds = new Set(activeStats(data).map((s) => s.id));
  const todays = data.quests.filter(
    (q) => q.dueDate === todayString() && activeIds.has(q.statId)
  );

  if (todays.length === 0) {
    container.innerHTML = `<p class="muted">No quests today. Tap "Suggest another quest" or add your own.</p>`;
    return;
  }

  for (const quest of todays) {
    const done = quest.status === "done";
    const res = resolveLink(quest);
    const openBtn = res
      ? `<a class="btn small ghost" href="${esc(res.url)}" target="_blank" rel="noopener">Open ${esc(res.label)}</a>`
      : "";

    const card = document.createElement("div");
    card.className = "quest-card" + (done ? " done" : "");
    card.innerHTML = `
      <div class="quest-info">
        <div class="quest-title">${esc(quest.title)}</div>
        <div class="quest-meta">${esc(statName(quest.statId))} · ${quest.xp} XP · ~${quest.estimateMinutes} min</div>
      </div>
      <div class="quest-actions">
        ${openBtn}
        <button class="btn small complete" ${done ? "disabled" : ""}>${done ? "Done" : "Complete"}</button>
        <button class="btn small ghost delete" title="Delete quest" aria-label="Delete quest">✕</button>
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
  if (result.leveledUp) text += ` ${result.statName} level up!`;
  if (result.overallLeveledUp) text += " OVERALL LEVEL UP!";
  say(text);

  renderAll();
}

function fillStatSelect() {
  for (const id of ["f-stat", "k-stat", "ics-stat"]) {
    const select = $(id);
    const current = select.value;
    select.innerHTML = "";
    for (const stat of activeStats(data)) {
      const opt = document.createElement("option");
      opt.value = stat.id;
      opt.textContent = stat.name;
      select.appendChild(opt);
    }
    if ([...select.options].some((o) => o.value === current)) select.value = current;
    else if (id !== "f-stat") select.value = "discipline";
  }
}

function setupForm() {
  fillStatSelect();
  $("f-due").value = todayString();

  $("quest-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const xp = Math.min(100, Math.max(5, Number($("f-xp").value) || 20));
    const minutes = Math.min(480, Math.max(5, Number($("f-minutes").value) || 30));
    addQuest(data, {
      title: $("f-title").value.trim(),
      statId: $("f-stat").value,
      xp,
      estimateMinutes: minutes,
      dueDate: $("f-due").value || todayString(),
      resourceUrl: $("f-url").value || null,
    });
    saveData(data);
    e.target.reset();
    $("f-due").value = todayString();
    renderAll();
  });
}

function setupSuggest() {
  $("suggest-btn").addEventListener("click", () => {
    const [quest] = genDailyQuest(data, 1);
    if (!quest) {
      say("You already have a quest for every active group today.");
      return;
    }
    data.quests.push(quest);
    saveData(data);
    say("");
    renderAll();
  });
}

function renderStats() {
  const container = $("stats");
  container.innerHTML = "";

  for (const stat of activeStats(data)) {
    const p = getProgress(stat.xp);
    const card = document.createElement("div");
    card.className = "stat-card";
    card.innerHTML = `
      <div class="stat-header">
        <span class="stat-name">${esc(stat.name)}</span>
        <span class="stat-level">Lv ${p.level}</span>
      </div>
      <div class="bar"><div class="bar-fill" style="width: ${p.percent}%"></div></div>
      <div class="stat-xp">${p.xpIntoLevel} / ${p.xpNeeded} XP</div>
    `;
    container.appendChild(card);
  }
}

function renderReview() {
  const r = getWeeklyReview(data);
  const container = $("review");
  const active = activeStats(data);

  const maxDay = Math.max(1, ...r.xpByDay.map((d) => d.xp));
  const maxStat = Math.max(1, ...active.map((s) => r.xpByStat[s.id] || 0));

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

  const rows = active.map((s) => {
    const xp = r.xpByStat[s.id] || 0;
    return `
      <div class="review-row">
        <span class="review-name">${esc(s.name)}</span>
        <div class="bar"><div class="bar-fill" style="width: ${(xp / maxStat) * 100}%"></div></div>
        <span class="review-xp">${xp}</span>
      </div>`;
  }).join("");

  const focus = r.weakest
    ? `<p class="review-focus">Suggested focus: <strong>${esc(r.weakest.name)}</strong> (Lv ${getLevel(r.weakest.xp)}, your lowest).</p>`
    : "";

  container.innerHTML = `
    <div class="review-summary">
      <div><strong>${r.totalXp}</strong><span>XP earned</span></div>
      <div><strong>${r.activeDays}/7</strong><span>active days</span></div>
      <div><strong>${r.completed}</strong><span>quests done</span></div>
      <div><strong>${r.skipped}</strong><span>skipped</span></div>
    </div>
    <div class="day-chart">${days}</div>
    <div class="review-stats">${rows}</div>
    ${focus}
  `;
}

function renderGroups() {
  const box = $("groups");
  box.innerHTML = "";

  for (const stat of data.stats) {
    const row = document.createElement("div");
    row.className = "group-row";
    row.innerHTML = `
      <label class="check-item">
        <input type="checkbox" ${stat.active ? "checked" : ""}>
        <span>${esc(stat.name)}</span>
      </label>
      <span class="muted">Lv ${getLevel(stat.xp)}</span>
      ${stat.custom ? '<button class="btn small danger">Delete</button>' : ""}
    `;
    row.querySelector("input").addEventListener("change", (e) => {
      setStatActive(data, stat.id, e.target.checked);
      saveData(data);
      fillStatSelect();
      renderAll();
    });
    const del = row.querySelector("button");
    if (del) {
      del.addEventListener("click", () => {
        if (!confirm(`Delete "${stat.name}" and its quests? Its XP leaves your overall total.`)) return;
        deleteCustomStat(data, stat.id);
        saveData(data);
        fillStatSelect();
        renderAll();
      });
    }
    box.appendChild(row);
  }
}

function setupSettings() {
  $("s-compact").checked = !!data.settings.compact;
  $("s-cap").value = data.settings.dailyXpCap;
  $("s-count").value = data.settings.questsPerDay;

  $("s-compact").addEventListener("change", (e) => {
    data.settings.compact = e.target.checked;
    saveData(data);
    applyCompact();
  });
  $("s-cap").addEventListener("change", (e) => {
    const v = Math.min(2000, Math.max(20, Number(e.target.value) || 200));
    data.settings.dailyXpCap = v;
    e.target.value = v;
    saveData(data);
    renderAll();
  });
  $("s-count").addEventListener("change", (e) => {
    const v = Math.min(9, Math.max(1, Number(e.target.value) || 3));
    data.settings.questsPerDay = v;
    e.target.value = v;
    saveData(data);
  });

  $("group-form").addEventListener("submit", (e) => {
    e.preventDefault();
    addCustomStat(data, $("g-name").value);
    saveData(data);
    e.target.reset();
    fillStatSelect();
    renderAll();
  });

  $("check-form").addEventListener("submit", (e) => {
    e.preventDefault();
    addChecklistItem(data, $("k-title").value, $("k-stat").value, $("k-xp").value);
    saveData(data);
    e.target.reset();
    $("k-stat").value = "discipline";
    renderAll();
  });
}

function setupPlan() {
  $("plan-ics").addEventListener("click", () => exportICS("plan", "plan-msg"));
  $("plan-add").addEventListener("click", () => {
    const added = loadBreakPlan(data);
    saveData(data);
    $("plan-msg").textContent = added > 0
      ? `Added ${added} quests. See them on the Calendar tab.`
      : "Nothing new to add. The plan is already loaded.";
    renderAll();
  });
  $("plan-remove").addEventListener("click", () => {
    if (!confirm("Remove all planned quests you haven't finished?")) return;
    const removed = removeBreakPlan(data);
    saveData(data);
    $("plan-msg").textContent = `Removed ${removed} planned quests.`;
    renderAll();
  });
}

function renderBackup() {
  const el = $("backup-status");
  if (!data.lastBackup) {
    el.textContent = "Last backup: never";
    return;
  }
  const days = Math.round((new Date(todayString()) - new Date(data.lastBackup)) / 86400000);
  el.textContent = days === 0 ? "Last backup: today" : `Last backup: ${days} day(s) ago`;
}

function setupBackup() {
  $("export-btn").addEventListener("click", () => {
    downloadBackup(data);
    renderBackup();
  });

  $("import-file").addEventListener("change", async (e) => {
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
      $("backup-msg").textContent = "That file isn't a valid LevelUp backup.";
    } finally {
      e.target.value = "";
    }
  });
}

// ---------- Calendar ----------

const ymd = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const nowDate = new Date();
let calYear = nowDate.getFullYear();
let calMonth = nowDate.getMonth();
let selectedDate = todayString();

function questsByDate() {
  const map = {};
  for (const q of data.quests) {
    if (!q.dueDate) continue;
    if (!map[q.dueDate]) map[q.dueDate] = [];
    map[q.dueDate].push(q);
  }
  return map;
}

function renderCalendar() {
  const map = questsByDate();
  const today = todayString();
  $("cal-title").textContent = new Date(calYear, calMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .map((d) => `<div class="cal-dow">${d}</div>`)
    .join("");
  for (let i = 0; i < firstDay; i++) html += `<div class="cal-cell empty"></div>`;

  for (let d = 1; d <= daysInMonth; d++) {
    const date = ymd(calYear, calMonth, d);
    const qs = map[date] || [];
    const pending = qs.filter((q) => q.status !== "done").length;
    const done = qs.length - pending;
    const shown = [
      ...Array(Math.min(pending, 4)).fill('<i class="dot"></i>'),
      ...Array(Math.min(done, Math.max(0, 4 - pending))).fill('<i class="dot done"></i>'),
    ].join("");
    const more = qs.length > 4 ? `<span class="dot-more">+${qs.length - 4}</span>` : "";
    const classes = ["cal-cell"];
    if (date === today) classes.push("today");
    if (date === selectedDate) classes.push("selected");
    html += `<button class="${classes.join(" ")}" data-date="${date}" aria-label="${date}, ${qs.length} quests">
      <span class="cal-num">${d}</span><span class="cal-dots">${shown}${more}</span></button>`;
  }

  const grid = $("cal-grid");
  grid.innerHTML = html;
  grid.querySelectorAll("button.cal-cell").forEach((b) =>
    b.addEventListener("click", () => {
      selectedDate = b.dataset.date;
      renderCalendar();
    })
  );
  renderDayPanel(map);
}

function renderDayPanel(map) {
  const panel = $("cal-day");
  const qs = map[selectedDate] || [];
  const label = new Date(selectedDate + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const isToday = selectedDate === todayString();

  panel.innerHTML = `<h3>${label}</h3><div id="cal-day-list"></div>
    <button id="cal-add" class="btn small ghost">Add a quest on this day</button>`;

  const list = $("cal-day-list");
  if (qs.length === 0) list.innerHTML = `<p class="muted">Nothing planned.</p>`;

  for (const q of qs) {
    const done = q.status === "done";
    const res = resolveLink(q);
    const row = document.createElement("div");
    row.className = "day-item" + (done ? " done" : "");
    row.innerHTML = `
      <div class="quest-info">
        <div class="quest-title">${esc(q.title)}</div>
        <div class="quest-meta">${esc(statName(q.statId))} · ${q.xp} XP · ~${q.estimateMinutes} min${done ? " · done" : ""}</div>
      </div>
      <div class="quest-actions">
        ${res ? `<a class="btn small ghost" href="${esc(res.url)}" target="_blank" rel="noopener">Open ${esc(res.label)}</a>` : ""}
        ${isToday && !done ? '<button class="btn small complete">Complete</button>' : ""}
        <button class="btn small ghost delete" title="Delete quest" aria-label="Delete quest">✕</button>
      </div>`;
    const complete = row.querySelector(".complete");
    if (complete) complete.addEventListener("click", () => handleComplete(q.id));
    row.querySelector(".delete").addEventListener("click", () => {
      if (confirm("Delete this quest?")) {
        deleteQuest(data, q.id);
        saveData(data);
        renderAll();
      }
    });
    list.appendChild(row);
  }

  $("cal-add").addEventListener("click", () => {
    showTab("today");
    $("f-due").value = selectedDate;
    $("add-quest").open = true;
    $("f-title").focus();
  });
}

function shiftMonth(delta) {
  const d = new Date(calYear, calMonth + delta, 1);
  calYear = d.getFullYear();
  calMonth = d.getMonth();
  renderCalendar();
}

function exportICS(scope, msgId) {
  const msg = $(msgId);
  const items = scope === "plan" ? planItems(data) : upcomingItems(data);
  if (items.length === 0) {
    msg.textContent = "Nothing to export for that choice.";
    return;
  }
  const mode = $("ics-mode").value;
  const text = buildICS(items, {
    mode,
    startTime: $("ics-time").value || "10:00",
    reminder: Number($("ics-remind").value) || 0,
    calName: scope === "plan" ? "LevelUp break plan" : "LevelUp quests",
  });
  downloadText(`levelup-${scope}-${todayString()}.ics`, text, "text/calendar");
  msg.textContent = `Exported ${items.length} events as ${mode === "timed" ? "scheduled" : "all-day"} events.`;
}

function setupCalendar() {
  $("cal-prev").addEventListener("click", () => shiftMonth(-1));
  $("cal-next").addEventListener("click", () => shiftMonth(1));
  $("cal-today").addEventListener("click", () => {
    const t = new Date();
    calYear = t.getFullYear();
    calMonth = t.getMonth();
    selectedDate = todayString();
    renderCalendar();
  });

  const syncTimedFields = () => {
    const timed = $("ics-mode").value === "timed";
    $("ics-time").disabled = !timed;
    $("ics-remind").disabled = !timed;
  };
  $("ics-mode").addEventListener("change", syncTimedFields);
  syncTimedFields();

  $("ics-export").addEventListener("click", () => exportICS($("ics-scope").value, "ics-msg"));

  $("ics-import").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const msg = $("ics-msg");
    try {
      if (file.size > 2_000_000) throw new Error("File is too large");
      const events = parseICS(await file.text());
      if (events.length === 0) throw new Error("No events found");
      const result = planICSImport(data, events.slice(0, 300), $("ics-stat").value);
      const skipped = `${result.past} past, ${result.recurring} repeating, ${result.duplicate} already added`;
      if (result.quests.length === 0) {
        msg.textContent = `Nothing to import (${skipped}).`;
        return;
      }
      if (!confirm(`Import ${result.quests.length} events as quests? Skipped: ${skipped}.`)) return;
      data.quests.push(...result.quests);
      saveData(data);
      msg.textContent = `Imported ${result.quests.length} events. Skipped: ${skipped}.`;
      renderAll();
    } catch (err) {
      console.error(err);
      msg.textContent = "That file couldn't be read as a calendar.";
    } finally {
      e.target.value = "";
    }
  });
}

function renderAll() {
  renderHeader();
  renderChecklist();
  renderQuests();
  renderCalendar();
  renderStats();
  renderReview();
  renderGroups();
  renderChecklistEditor();
  renderBackup();
}

pruneOldQuests(data);
pruneChecklistHistory(data);
ensureTodayQuests();
applyCompact();
setupTabs();
setupForm();
setupSuggest();
setupSettings();
setupPlan();
setupCalendar();
setupBackup();
renderAll();
showTab("today");

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
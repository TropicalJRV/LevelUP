function getLevel(xp, curve = xpForLevel) {
  let level = 1;
  while (xp >= curve(level)) {
    level++;
  }
  return level;
}

function getProgress(xp, curve = xpForLevel) {
  const level = getLevel(xp, curve);
  const floor = level === 1 ? 0 : curve(level - 1);
  const ceiling = curve(level);
  return {
    level,
    xpIntoLevel: xp - floor,
    xpNeeded: ceiling - floor,
    percent: ((xp - floor) / (ceiling - floor)) * 100,
  };
}

function getTotalXp(data) {
  return data.stats.reduce((sum, s) => sum + s.xp, 0);
}

function getOverall(data) {
  return getProgress(getTotalXp(data), xpForOverallLevel);
}

function activeStats(data) {
  return data.stats.filter((s) => s.active);
}

function xpEarnedToday(data) {
  const today = todayString();
  return data.log
    .filter((entry) => entry.date === today)
    .reduce((sum, entry) => sum + entry.xpEarned, 0);
}

function completeQuest(data, questId) {
  const quest = data.quests.find((q) => q.id === questId);
  if (!quest || quest.status === "done") return null;

  const stat = data.stats.find((s) => s.id === quest.statId);
  if (!stat) return null;

  const levelBefore = getLevel(stat.xp);
  const overallBefore = getOverall(data).level;
  const firstToday = !data.log.some((e) => e.date === todayString() && e.kind !== "checklist");

  const remaining = Math.max(0, data.settings.dailyXpCap - xpEarnedToday(data));
  const xpEarned = Math.min(quest.xp, remaining);

  stat.xp += xpEarned;
  quest.status = "done";
  data.log.push({
    id: "c_" + crypto.randomUUID(),
    kind: "quest",
    questId: quest.id,
    statId: quest.statId,
    xpEarned,
    date: todayString(),
    completedAt: new Date().toISOString(),
  });

  let bonus = 0;
  const discipline = data.stats.find((s) => s.id === "discipline");
  if (firstToday && discipline) {
    const streak = getStreak(data); // today now counts
    const room = Math.max(0, data.settings.dailyXpCap - xpEarnedToday(data));
    bonus = Math.min(Math.min(streak, 10) * 5, room);

    if (bonus > 0) {
      discipline.xp += bonus;
      data.log.push({
        id: "c_" + crypto.randomUUID(),
        questId: null,
        statId: "discipline",
        xpEarned: bonus,
        kind: "streak-bonus",
        date: todayString(),
        completedAt: new Date().toISOString(),
      });
    }
  }

  return {
    xpEarned,
    bonus,
    capped: xpEarned < quest.xp,
    leveledUp: getLevel(stat.xp) > levelBefore,
    overallLeveledUp: getOverall(data).level > overallBefore,
    statName: stat.name,
  };
}

function getStreak(data) {
  const days = new Set(data.log.filter((e) => e.kind !== "checklist").map((e) => e.date));

  let offset = days.has(todayString()) ? 0 : 1;
  let streak = 0;

  while (days.has(dateStringDaysAgo(offset))) {
    streak++;
    offset++;
  }
  return streak;
}

function addQuest(data, fields) {
  const quest = createDailyQuest({
    ...fields,
    type: fields.dueDate === todayString() ? "daily" : "custom",
  });
  data.quests.push(quest);
  return quest;
}

function deleteQuest(data, questId) {
  data.quests = data.quests.filter((q) => q.id !== questId);
}

function pruneOldQuests(data, keepDays = 30) {
  const cutoff = dateStringDaysAgo(keepDays);
  data.quests = data.quests.filter((q) => !q.dueDate || q.dueDate >= cutoff);
}

function checklistDoneToday(data) {
  return data.checklist.done[todayString()] || [];
}

function toggleChecklistItem(data, itemId) {
  const today = todayString();
  const item = data.checklist.items.find((i) => i.id === itemId);
  if (!item) return null;
  const list = data.checklist.done[today] || [];

  if (list.includes(itemId)) {
    data.checklist.done[today] = list.filter((id) => id !== itemId);
    const idx = data.log.findIndex(
      (e) => e.kind === "checklist" && e.itemId === itemId && e.date === today
    );
    if (idx !== -1) {
      const entry = data.log[idx];
      const s = data.stats.find((x) => x.id === entry.statId);
      if (s) s.xp = Math.max(0, s.xp - entry.xpEarned);
      data.log.splice(idx, 1);
    }
    return { checked: false, xpEarned: 0 };
  }

  data.checklist.done[today] = [...list, itemId];
  const stat = data.stats.find((s) => s.id === item.statId);
  const worth = item.xp || 0;
  const levelBefore = stat ? getLevel(stat.xp) : 0;
  const overallBefore = getOverall(data).level;
  const remaining = Math.max(0, data.settings.dailyXpCap - xpEarnedToday(data));
  const xpEarned = stat ? Math.min(worth, remaining) : 0;

  if (stat && xpEarned > 0) {
    stat.xp += xpEarned;
    data.log.push({
      id: "c_" + crypto.randomUUID(),
      kind: "checklist",
      itemId,
      questId: null,
      statId: stat.id,
      xpEarned,
      date: today,
      completedAt: new Date().toISOString(),
    });
  }

  return {
    checked: true,
    xpEarned,
    capped: xpEarned < worth,
    statName: stat ? stat.name : "",
    leveledUp: stat ? getLevel(stat.xp) > levelBefore : false,
    overallLeveledUp: getOverall(data).level > overallBefore,
  };
}

function addChecklistItem(data, title, statId = "discipline", xp = 5) {
  const clean = title.trim();
  if (!clean) return null;
  const item = {
    id: "k_" + crypto.randomUUID(),
    title: clean,
    statId,
    xp: Math.min(50, Math.max(0, Math.round(Number(xp)) || 0)),
  };
  data.checklist.items.push(item);
  return item;
}

function removeChecklistItem(data, itemId) {
  data.checklist.items = data.checklist.items.filter((i) => i.id !== itemId);
}

function pruneChecklistHistory(data, keepDays = 60) {
  const cutoff = dateStringDaysAgo(keepDays);
  for (const date of Object.keys(data.checklist.done)) {
    if (date < cutoff) delete data.checklist.done[date];
  }
}

function setStatActive(data, statId, active) {
  const stat = data.stats.find((s) => s.id === statId);
  if (stat) stat.active = active;
}

function addCustomStat(data, name) {
  const clean = name.trim();
  if (!clean) return null;
  let id = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "group";
  if (data.stats.some((s) => s.id === id)) id += "-" + Math.floor(Math.random() * 1000);
  const stat = { id, name: clean, xp: 0, active: true, custom: true };
  data.stats.push(stat);
  return stat;
}

function deleteCustomStat(data, statId) {
  const stat = data.stats.find((s) => s.id === statId);
  if (!stat || !stat.custom) return false;
  data.stats = data.stats.filter((s) => s.id !== statId);
  data.quests = data.quests.filter((q) => q.statId !== statId);
  for (const item of data.checklist.items) {
    if (item.statId === statId) item.statId = "discipline";
  }
  return true;
}

function getWeeklyReview(data, days = 7) {
  const today = todayString();
  const start = dateStringDaysAgo(days - 1);
  const inRange = (d) => d >= start && d <= today;

  const entries = data.log.filter((e) => inRange(e.date));
  const active = activeStats(data);
  const activeIds = new Set(active.map((s) => s.id));

  const xpByStat = Object.fromEntries(data.stats.map((s) => [s.id, 0]));
  for (const e of entries) {
    xpByStat[e.statId] = (xpByStat[e.statId] || 0) + e.xpEarned;
  }

  const xpByDay = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = dateStringDaysAgo(i);
    const xp = entries
      .filter((e) => e.date === date)
      .reduce((sum, e) => sum + e.xpEarned, 0);
    xpByDay.push({ date, xp });
  }

  const questEntries = entries.filter((e) => e.kind !== "streak-bonus" && e.kind !== "checklist");

  const skipped = data.quests.filter(
    (q) =>
      q.status !== "done" &&
      activeIds.has(q.statId) &&
      q.dueDate &&
      inRange(q.dueDate) &&
      q.dueDate < today
  ).length;

  const weakest =
    [...active].sort((a, b) => getLevel(a.xp) - getLevel(b.xp) || a.xp - b.xp)[0] || null;

  return {
    totalXp: entries.reduce((sum, e) => sum + e.xpEarned, 0),
    xpByStat,
    xpByDay,
    activeDays: new Set(entries.map((e) => e.date)).size,
    completed: questEntries.length,
    skipped,
    weakest,
    streak: getStreak(data),
  };
}

function loadBreakPlan(data) {
  const today = todayString();
  let added = 0;
  for (const [date, title, statId, xp, estimateMinutes, resourceUrl] of breakPlan) {
    const planId = date + "|" + title;
    if (date < today) continue;
    if (!data.stats.some((s) => s.id === statId)) continue;
    if (data.quests.some((q) => q.planId === planId || q.icsUid === planUid(planId))) continue;
    data.quests.push(
      createDailyQuest({
        title,
        statId,
        xp,
        estimateMinutes,
        resourceUrl: resourceUrl || null,
        dueDate: date,
        type: "plan",
        planId,
      })
    );
    added++;
  }
  return added;
}

function removeBreakPlan(data) {
  const before = data.quests.length;
  data.quests = data.quests.filter((q) => !(q.planId && q.status !== "done"));
  return before - data.quests.length;
}
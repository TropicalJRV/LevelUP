function getLevel(xp) {
    let level = 1;
    while (xp >= xpForLevel(level)) {
        level++
    }
    return level;
}

function getProgress(xp) {
    const level = getLevel(xp);
    const floor = level === 1 ? 0 : xpForLevel(level - 1);
    const ceiling = xpForLevel(level);
    return {
        level,
        xpIntoLevel: xp - floor,
        xpNeeded: ceiling - floor,
        percent: ((xp - floor) / (ceiling - floor)) * 100,
    };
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
    const levelBefore = getLevel(stat.xp);
    const firstToday = !data.log.some((entry) => entry.date === todayString());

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
    if (firstToday) {
    const streak = getStreak(data);
    const room = Math.max(0, data.settings.dailyXpCap - xpEarnedToday(data));
    bonus = Math.min(Math.min(streak, 10) * 5, room);

    if (bonus > 0) {
      const discipline = data.stats.find((s) => s.id === "discipline");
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
        statName: stat.name,
    };
}

function getStreak(data) {
  const days = new Set(data.log.map((entry) => entry.date));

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
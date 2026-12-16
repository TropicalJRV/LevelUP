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

    const remaining = Math.max(0, data.settings.dailyXpCap - xpEarnedToday(data));
    const xpEarned = Math.min(quest.xp, remaining);

    stat.xp += xpEarned;
    quest.status = "done";
    data.log.push({
    id: "c_" + crypto.randomUUID(),
    questId: quest.id,
    statId: quest.statId,
    xpEarned,
    date: todayString(),
    completedAt: new Date().toISOString(),
  });

    return {
        xpEarned,
        capped: xpEarned < quest.xp,
        leveledUp: getLevel(stat.xp) > levelBefore,
        statName: stat.name,
    };
}
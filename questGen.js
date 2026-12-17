const questTemplates = [
  // Cyber
  { title: "Complete one TryHackMe room", statId: "cyber", xp: 40, estimateMinutes: 45, resourceUrl: "https://tryhackme.com" },
  { title: "Watch one Professor Messer Security+ video and take notes", statId: "cyber", xp: 30, estimateMinutes: 30, resourceUrl: "https://www.professormesser.com" },
  { title: "Work on one OverTheWire level", statId: "cyber", xp: 30, estimateMinutes: 30, resourceUrl: "https://overthewire.org" },
  // Body
  { title: "30-minute workout", statId: "body", xp: 30, estimateMinutes: 30, resourceUrl: null },
  { title: "20-minute walk outside", statId: "body", xp: 15, estimateMinutes: 20, resourceUrl: null },
  { title: "Full hygiene routine and tidy your space", statId: "body", xp: 15, estimateMinutes: 20, resourceUrl: null },
  // Discipline
  { title: "25-minute phone-free focus session", statId: "discipline", xp: 20, estimateMinutes: 25, resourceUrl: null },
  { title: "Plan tomorrow in 10 minutes", statId: "discipline", xp: 15, estimateMinutes: 10, resourceUrl: null },
  // School
  { title: "Study block for a class", statId: "school", xp: 30, estimateMinutes: 50, resourceUrl: null },
  { title: "Review assignments and deadlines", statId: "school", xp: 15, estimateMinutes: 15, resourceUrl: null },
  // Social
  { title: "Message or meet a friend", statId: "social", xp: 20, estimateMinutes: 30, resourceUrl: null },
  { title: "Phone-free break doing something fun", statId: "social", xp: 15, estimateMinutes: 30, resourceUrl: null },
  // Skills
  { title: "Learn one new skill for 30 min", statId: "skills", xp: 30, estimateMinutes: 30, resourceUrl: "https://javascript.info" },
  { title: "Do 5 freeCodeCamp exercises", statId: "skills", xp: 30, estimateMinutes: 30, resourceUrl: "https://www.freecodecamp.org" },
  // Mind
  { title: "Read for 20 minutes", statId: "mind", xp: 20, estimateMinutes: 20, resourceUrl: null },
  { title: "Write a short journal entry", statId: "mind", xp: 15, estimateMinutes: 10, resourceUrl: null },
  // Money
  { title: "Research one side-income skill for 30 min", statId: "money", xp: 30, estimateMinutes: 30, resourceUrl: null },
  { title: "Review your spending this week", statId: "money", xp: 15, estimateMinutes: 15, resourceUrl: null },
  // Projects
  { title: "Work on LevelUp for 45 min", statId: "projects", xp: 40, estimateMinutes: 45, resourceUrl: null },
  { title: "Write a README or notes for a project", statId: "projects", xp: 25, estimateMinutes: 25, resourceUrl: null },
];

function todayString() {
    return new Date().toLocaleDateString("en-CA");
}

function createDailyQuest(overrides) {
  return {
    id: "q_" + crypto.randomUUID(),
    title: "",
    statId: "",
    type: "daily",
    xp: 10,
    estimateMinutes: 30,
    dueDate: null,
    suggestedWindow: null,
    repeat: "none",
    resourceUrl: null,
    status: "active",
    ...overrides,
  };
}

function weightedPick(items, weightFn) {
  const weights = items.map(weightFn);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

function genDailyQuest(data, count) {
  const today = todayString();
  const yesterday = dateStringDaysAgo(1);

  const recentTitles = new Set(
    data.quests.filter((q) => q.dueDate === yesterday).map((q) => q.title)
  );
  const takenStats = new Set(
    data.quests.filter((q) => q.dueDate === today).map((q) => q.statId)
  );

  const levels = Object.fromEntries(
    data.stats.map((s) => [s.id, getLevel(s.xp)])
  );
  const maxLevel = Math.max(...Object.values(levels));

  let pool = questTemplates.filter((t) => !takenStats.has(t.statId));
  const picked = [];

  while (picked.length < count && pool.length > 0) {
    const choice = weightedPick(pool, (t) => {
      let weight = 1 + (maxLevel - levels[t.statId]);
      if (recentTitles.has(t.title)) weight *= 0.2;
      return weight;
    });
    picked.push(choice);
    pool = pool.filter((t) => t.statId !== choice.statId); // one per stat
  }
  return picked.map((t) => createDailyQuest({ ...t, dueDate: today }));
}

function dateStringDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA");
}
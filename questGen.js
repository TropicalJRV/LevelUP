const questTemplet = [
    { title: "Complete one TryHackMe room", statId: "cyber", xp: 40, estimateMinutes: 45, resourceUrl: "https://tryhackme.com" },
    { title: "30-minute workout", statId: "body", xp: 30, estimateMinutes: 30, resourceUrl: null },
    { title: "25-minute focus session", statId: "discipline", xp: 20, estimateMinutes: 25, resourceUrl: null },
    { title: "Study block for a class", statId: "school", xp: 30, estimateMinutes: 50, resourceUrl: null },
    { title: "Message or meet a friend", statId: "social", xp: 20, estimateMinutes: 30, resourceUrl: null },
    { title: "Learn one new skill for 30 min", statId: "skills", xp: 30, estimateMinutes: 30, resourceUrl: "https://javascript.info" },
]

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

function genDailyQuest(count) {
    const shuffled = [...questTemplet].sort(() => Math.random() - 0.5);
    return shuffled.slice(0,count).map((templet) => createDailyQuest({ ...templet, dueDate: todayString()}));
}

function dateStringDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA");
}
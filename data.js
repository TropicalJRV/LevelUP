const defaultData = {
  version: 2,
  stats: [
    { id: "body", name: "Body", xp: 0, active: true, custom: false },
    { id: "mind", name: "Mind", xp: 0, active: true, custom: false },
    { id: "cyber", name: "Cyber", xp: 0, active: true, custom: false },
    { id: "money", name: "Money", xp: 0, active: true, custom: false },
    { id: "discipline", name: "Discipline", xp: 0, active: true, custom: false },
    { id: "school", name: "School", xp: 0, active: true, custom: false },
    { id: "social", name: "Social", xp: 0, active: true, custom: false },
    { id: "skills", name: "Skills", xp: 0, active: true, custom: false },
    { id: "projects", name: "Projects", xp: 0, active: true, custom: false },
  ],
  quests: [],
  log: [],
  
  checklist: {
    items: [
      { id: "k_hygiene", title: "Hygiene routine", statId: "body", xp: 5 },
      { id: "k_water", title: "Drink water through the day", statId: "body", xp: 5 },
      { id: "k_meal", title: "Eat a real meal", statId: "body", xp: 5 },
      { id: "k_move", title: "Move your body for 10+ minutes", statId: "body", xp: 5 },
      { id: "k_plan", title: "Review today's plan", statId: "discipline", xp: 5 },
      { id: "k_winddown", title: "Phone-free wind-down before bed", statId: "body", xp: 5 },
    ],
    done: {},
  },
  lastGenerated: null,
  lastBackup: null,
  settings: { dailyXpCap: 200, questsPerDay: 3, compact: false },
};

function xpForLevel(n) {
  return Math.round(100 * Math.pow(n, 1.5));
}
function xpForOverallLevel(n) {
  return Math.round(400 * Math.pow(n, 1.5));
}
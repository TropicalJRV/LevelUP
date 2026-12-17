const defaultData = {
    version: 1,
    stats: [
        {id: "body", name: "Body", xp: 0 },
        {id: "mind", name: "Mind", xp: 0 },
        {id: "cyber", name: "Cyber", xp: 0 },
        {id: "money", name: "Money", xp: 0 },
        {id: "discipline", name: "Discipline", xp: 0 },
        {id: "school", name: "School", xp: 0 },
        {id: "social", name: "Social", xp: 0 },
        {id: "skills", name: "Skills", xp: 0 },
        {id: "projects", name: "Projects", xp: 0 }
        ],
    quests: [],
    log: [],
    lastGenerated: null,
    settings: {dailyXpCap: 200},
    lastGenerated: null,
    lastBackup: null,
}

function xpForLevel(n) {
  return Math.round(100 * Math.pow(n, 1.5));
}
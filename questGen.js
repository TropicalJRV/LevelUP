function todayString() {
  return new Date().toLocaleDateString("en-CA"); 
}

function dateStringDaysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA");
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

function getTemplates() {
  const out = [];
  for (const [statId, tasks] of Object.entries(taskLibrary)) {
    for (const [title, xp, estimateMinutes, resourceUrl] of tasks) {
      out.push({ title, statId, xp, estimateMinutes, resourceUrl: resourceUrl || null });
    }
  }
  return out;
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
  const weekAgo = dateStringDaysAgo(7);

  const recentTitles = new Set(
    data.quests.filter((q) => q.dueDate >= weekAgo).map((q) => q.title)
  );
  const takenStats = new Set(
    data.quests.filter((q) => q.dueDate === today).map((q) => q.statId)
  );

  const levels = {};
  for (const s of data.stats) {
    if (s.active) levels[s.id] = getLevel(s.xp);
  }
  const levelValues = Object.values(levels);
  if (levelValues.length === 0) return [];
  const maxLevel = Math.max(...levelValues);

  let pool = getTemplates().filter(
    (t) => levels[t.statId] !== undefined && !takenStats.has(t.statId)
  );
  const picked = [];

  while (picked.length < count && pool.length > 0) {
    const choice = weightedPick(pool, (t) => {
      let weight = 1 + (maxLevel - levels[t.statId]); 
      if (recentTitles.has(t.title)) weight *= 0.1;
      return weight;
    });
    picked.push(choice);
    pool = pool.filter((t) => t.statId !== choice.statId); 
  }

  return picked.map((t) => createDailyQuest({ ...t, dueDate: today }));
}

const LINK_RULES = [
  [/tryhackme/, "https://tryhackme.com"],
  [/hack the box|hackthebox/, "https://www.hackthebox.com"],
  [/overthewire|bandit/, "https://overthewire.org/wargames/bandit/"],
  [/professor messer|security\+|comptia/, "https://www.professormesser.com"],
  [/portswigger/, "https://portswigger.net/web-security"],
  [/owasp/, "https://owasp.org/www-project-top-ten/"],
  [/\bcve\b|\bnvd\b/, "https://nvd.nist.gov"],
  [/wireshark/, "https://www.wireshark.org"],
  [/nmap/, "https://nmap.org"],
  [/pi-hole|pihole/, "https://pi-hole.net"],
  [/wazuh/, "https://wazuh.com"],
  [/security onion/, "https://securityonionsolutions.com"],
  [/kali/, "https://www.kali.org/get-kali/"],
  [/virtualbox|virtual machine|\bvm\b/, "https://www.virtualbox.org"],
  [/picoctf|\bctf\b/, "https://picoctf.org"],
  [/two-factor|\b2fa\b/, "https://2fa.directory"],
  [/password manager/, "https://bitwarden.com"],
  [/freecodecamp/, "https://www.freecodecamp.org"],
  [/cs50/, "https://cs50.harvard.edu"],
  [/accessibility/, "https://web.dev/learn/accessibility"],
  [/responsive|phone screen/, "https://web.dev/learn/design"],
  [/flexbox|css grid|dev tools|\bmdn\b|web api|html/, "https://developer.mozilla.org/en-US/docs/Learn"],
  [/javascript/, "https://javascript.info"],
  [/python|socket/, "https://docs.python.org/3/tutorial/"],
  [/\bsql\b/, "https://sqlbolt.com"],
  [/regular expression|regex/, "https://regexone.com"],
  [/docker/, "https://docs.docker.com/get-started/"],
  [/cron/, "https://crontab.guru"],
  [/\bgit\b/, "https://git-scm.com/book/en/v2"],
  [/github pages|deploy/, "https://pages.github.com"],
  [/github/, "https://github.com"],
  [/markdown|readme/, "https://www.markdownguide.org"],
  [/coding problems/, "https://leetcode.com"],
  [/canva|figma|graphic/, "https://www.canva.com"],
  [/\bseo\b/, "https://developers.google.com/search/docs/fundamentals/seo-starter-guide"],
  [/linkedin/, "https://www.linkedin.com"],
  [/freelance|upwork/, "https://www.upwork.com"],
  [/register a small business|\bsba\b/, "https://www.sba.gov"],
  [/self-employment|taxes/, "https://www.irs.gov/businesses/small-businesses-self-employed"],
  [/credit report/, "https://www.annualcreditreport.com"],
  [/scholarship|financial aid/, "https://studentaid.gov"],
  [/chess/, "https://lichess.org/training"],
  [/words or phrases/, "https://www.duolingo.com"],
];

function siteName(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

function resolveLink(quest) {
  let url = null;
  if (/^https?:\/\//.test(quest.resourceUrl || "")) {
    url = quest.resourceUrl;
  } else {
    const title = quest.title.toLowerCase();
    for (const [pattern, u] of LINK_RULES) {
      if (pattern.test(title)) {
        url = u;
        break;
      }
    }
  }
  return url ? { url, label: siteName(url) } : null;
}
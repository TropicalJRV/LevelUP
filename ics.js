const pad2 = (n) => String(n).padStart(2, "0");

function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function planUid(planId) {
  return "plan-" + hashString(planId) + "@levelup";
}

function questUid(q) {
  if (q.icsUid) return q.icsUid;
  return q.planId ? planUid(q.planId) : q.id + "@levelup";
}

function icsEscape(text) {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function icsFold(line) {
  const out = [];
  let rest = line;
  while (rest.length > 73) {
    let cut = 73;
    const code = rest.charCodeAt(cut - 1);
    if (code >= 0xd800 && code <= 0xdbff) cut--;
    out.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut);
  }
  out.push(rest);
  return out.join("\r\n");
}

function icsDate(dateStr) {
  return dateStr.replace(/-/g, "");
}

function icsNextDay(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}${pad2(dt.getMonth() + 1)}${pad2(dt.getDate())}`;
}

function icsStamp() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function hhmm(totalMinutes) {
  return pad2(Math.floor(totalMinutes / 60)) + pad2(totalMinutes % 60);
}

function buildICS(items, opts = {}) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LevelUp//Personal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:" + icsEscape(opts.calName || "LevelUp"),
  ];
  const stamp = icsStamp();
  const [sh, sm] = (opts.startTime || "10:00").split(":").map(Number);
  const nextStart = {}; 
  for (const it of items) {
    lines.push("BEGIN:VEVENT", "UID:" + it.uid, "DTSTAMP:" + stamp);

    if (opts.mode === "timed") {
      const mins = Math.max(5, it.minutes || 30);
      let start = nextStart[it.date] ?? sh * 60 + (sm || 0);
      const end = Math.min(start + mins, 24 * 60 - 1);
      start = Math.min(start, end - 1);
      lines.push(
        "DTSTART:" + icsDate(it.date) + "T" + hhmm(start) + "00",
        "DTEND:" + icsDate(it.date) + "T" + hhmm(end) + "00"
      );
      nextStart[it.date] = end + 10;
    } else {
      lines.push("DTSTART;VALUE=DATE:" + icsDate(it.date), "DTEND;VALUE=DATE:" + icsNextDay(it.date));
    }

    const desc = [`Group: ${it.group}`, `XP: ${it.xp}`, `Estimated: ${it.minutes} min`];
    if (it.url) desc.push(it.url);
    lines.push("SUMMARY:" + icsEscape(`[${it.group}] ${it.title}`));
    lines.push("DESCRIPTION:" + icsEscape(desc.join("\n")));
    if (it.url) lines.push("URL:" + it.url);

    if (opts.mode === "timed" && opts.reminder > 0) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + icsEscape(it.title),
        "TRIGGER:-PT" + opts.reminder + "M",
        "END:VALARM"
      );
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

function groupNameFor(data, statId) {
  const s = data.stats.find((x) => x.id === statId);
  return s ? s.name : statId;
}

function itemFromQuest(data, q) {
  const link = resolveLink(q);
  return {
    uid: questUid(q),
    date: q.dueDate,
    title: q.title,
    group: groupNameFor(data, q.statId),
    xp: q.xp,
    minutes: q.estimateMinutes,
    url: link ? link.url : "",
  };
}

function planItems(data) {
  const today = todayString();
  return breakPlan
    .filter((p) => p[0] >= today)
    .map(([date, title, statId, xp, estimateMinutes, resourceUrl]) =>
      itemFromQuest(data, {
        title,
        statId,
        xp,
        estimateMinutes,
        resourceUrl: resourceUrl || null,
        dueDate: date,
        planId: date + "|" + title,
      })
    );
}

function upcomingItems(data) {
  const today = todayString();
  return data.quests
    .filter((q) => q.status !== "done" && q.dueDate && q.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((q) => itemFromQuest(data, q));
}

function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


function icsUnescape(text) {
  return text.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
}

function parseICSDate(value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (h === undefined) return { date: `${y}-${mo}-${d}`, dt: null };
  const dt = z
    ? new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(s || 0)))
    : new Date(+y, +mo - 1, +d, +h, +mi, +(s || 0));
  return { date: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`, dt };
}

function parseICSDuration(value) {
  const m = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/);
  if (!m) return null;
  return (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0);
}

function parseICS(text) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n[ \t]/g, "")
    .split("\n");

  const events = [];
  let cur = null;
  let inAlarm = false;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") { cur = { recurring: false }; inAlarm = false; continue; }
    if (line === "END:VEVENT") {
      if (cur) {
        let minutes = null;
        if (cur.start && cur.end && cur.start.dt && cur.end.dt) {
          const m = Math.round((cur.end.dt - cur.start.dt) / 60000);
          if (m > 0 && m <= 1440) minutes = m;
        } else if (cur.duration) {
          minutes = cur.duration;
        }
        events.push({
          uid: cur.uid || "",
          summary: cur.summary || "",
          description: cur.description || "",
          url: cur.url || "",
          date: cur.start ? cur.start.date : null,
          minutes,
          recurring: cur.recurring,
        });
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    if (line === "BEGIN:VALARM") { inAlarm = true; continue; }
    if (line === "END:VALARM") { inAlarm = false; continue; }
    if (inAlarm) continue;

    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const name = line.slice(0, idx).split(";")[0].toUpperCase();
    const value = line.slice(idx + 1);

    if (name === "UID") cur.uid = value.trim();
    else if (name === "SUMMARY") cur.summary = icsUnescape(value);
    else if (name === "DESCRIPTION") cur.description = icsUnescape(value);
    else if (name === "URL") cur.url = value.trim();
    else if (name === "DTSTART") cur.start = parseICSDate(value.trim());
    else if (name === "DTEND") cur.end = parseICSDate(value.trim());
    else if (name === "DURATION") cur.duration = parseICSDuration(value.trim());
    else if (name === "RRULE") cur.recurring = true;
  }
  return events;
}

const clampNum = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function planICSImport(data, events, defaultStatId) {
  const today = todayString();
  const existing = new Set(data.quests.map(questUid));
  const result = { quests: [], past: 0, recurring: 0, duplicate: 0, invalid: 0, total: events.length };

  for (const ev of events) {
    if (!ev.summary.trim() || !ev.date) { result.invalid++; continue; }
    if (ev.recurring) { result.recurring++; continue; }
    if (ev.date < today) { result.past++; continue; }
    if (ev.uid && existing.has(ev.uid)) { result.duplicate++; continue; }

    let title = ev.summary.trim();
    let statId = defaultStatId;
    const m = title.match(/^\[([^\]]+)\]\s*(.+)$/);
    if (m) {
      const stat = data.stats.find((s) => s.name.toLowerCase() === m[1].trim().toLowerCase());
      if (stat) { statId = stat.id; title = m[2]; }
    }

    const xpMatch = ev.description.match(/XP:\s*(\d+)/i);
    const estMatch = ev.description.match(/Estimated:\s*(\d+)/i);
    let url = ev.url || (ev.description.match(/https?:\/\/\S+/) || [""])[0];
    if (!/^https?:\/\//.test(url)) url = null;

    result.quests.push(
      createDailyQuest({
        title: title.slice(0, 120),
        statId,
        xp: clampNum(xpMatch ? +xpMatch[1] : 20, 5, 100),
        estimateMinutes: clampNum(estMatch ? +estMatch[1] : ev.minutes || 30, 5, 480),
        resourceUrl: url,
        dueDate: ev.date,
        type: "imported",
        icsUid: ev.uid || null,
      })
    );
    if (ev.uid) existing.add(ev.uid);
  }
  return result;
}
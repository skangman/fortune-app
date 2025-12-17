const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

// ✅ เสิร์ฟไฟล์ในโฟลเดอร์นี้ (index.html, รูป ฯลฯ)
app.use(express.static(__dirname));

// ✅ หน้าเว็บหลัก
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// ✅ health
app.get("/health", (req, res) => {
  res.json({ ok: true, status: "up" });
});

/* -------------------- Helpers -------------------- */
function onlyDigits(str) {
  return String(str || "").replace(/\D/g, "");
}
function sumDigits(str) {
  return onlyDigits(str)
    .split("")
    .reduce((a, b) => a + Number(b), 0);
}
function reduceTo1to9(n) {
  const x = Number(n) || 0;
  return x % 9 || 9;
}
function lifeNumber(birth) {
  return reduceTo1to9(sumDigits(birth));
}
function dailyEnergy(dateISO) {
  return reduceTo1to9(sumDigits(dateISO));
}
function weekdayIndex(dateISO) {
  const d = new Date(dateISO + "T00:00:00Z");
  return d.getUTCDay();
}
function zodiacIndex(birth) {
  const y = Number((birth || "").slice(0, 4));
  if (!y) return 0;
  const base = 2008;
  return (((y - base) % 12) + 12) % 12;
}
function hashSeed(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}
function pick(rnd, arr) {
  return arr[Math.floor(rnd() * arr.length)];
}
function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
function levelFromScore(score) {
  if (score >= 80) return "ดีมาก";
  if (score >= 65) return "ดี";
  if (score >= 45) return "ปานกลาง";
  return "ควรระวัง";
}

const WEEKDAY_TH = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัส",
  "ศุกร์",
  "เสาร์",
];
const ZODIAC_TH = [
  "ชวด",
  "ฉลู",
  "ขาล",
  "เถาะ",
  "มะโรง",
  "มะเส็ง",
  "มะเมีย",
  "มะแม",
  "วอก",
  "ระกา",
  "จอ",
  "กุน",
];

const COLOR_BY_LIFE = {
  1: ["แดง", "ทอง", "ขาว"],
  2: ["ฟ้า", "ขาว", "ชมพู"],
  3: ["ส้ม", "แดง", "ทอง"],
  4: ["เขียว", "น้ำเงิน", "เทา"],
  5: ["เหลือง", "ขาว", "น้ำตาล"],
  6: ["ชมพู", "ม่วง", "ขาว"],
  7: ["ม่วง", "ดำ", "เทา"],
  8: ["น้ำตาล", "ทอง", "ดำ"],
  9: ["แดง", "เขียว", "ขาว"],
};

const TIME_WINDOWS = [
  "06:30–08:30",
  "09:00–11:00",
  "11:30–13:00",
  "14:00–16:00",
  "18:00–20:00",
  "20:30–22:00",
];

const ADVICE_GOOD = [
  "เหมาะกับการเริ่มต้นสิ่งใหม่และเจรจาเรื่องสำคัญ",
  "จังหวะดีสำหรับเคลียร์งานค้างและปิดดีล",
  "มีโอกาสได้ข่าวดีจากคนใกล้ตัวหรือทีมงาน",
  "ถ้าลงมือไว วันนี้จะเห็นผลเร็ว",
];

const ADVICE_WARN = [
  "หลีกเลี่ยงการตัดสินใจด้วยอารมณ์ และอย่าพูดเร็วเกินไป",
  "ระวังเรื่องคำพูด/แชท อาจทำให้เข้าใจผิดได้",
  "อย่ารับภาระเพิ่มโดยไม่เช็คเวลาและทรัพยากร",
  "ระวังรายจ่ายเล็ก ๆ รวมกันเป็นก้อนใหญ่",
];

const FOCUS_LABEL = {
  general: "ภาพรวม",
  money: "การเงิน",
  work: "การงาน",
  love: "ความรัก",
  luck: "โชคลาภ",
  health: "สุขภาพ",
};

function buildFortune({ birth, focus = "general", todayISO, timeHint = "" }) {
  const life = lifeNumber(birth);
  const energy = dailyEnergy(todayISO);
  const wdi = weekdayIndex(todayISO);
  const zdi = zodiacIndex(birth);

  const seedStr = `${birth}|${focus}|${todayISO}|${timeHint}`;
  const seed = hashSeed(seedStr);
  const rnd = seededRandom(seed);

  const base = 48 + life * 2 + energy * 2;
  const wobble = Math.floor((rnd() - 0.5) * 12);
  const focusBoost = (() => {
    switch (focus) {
      case "money":
        return energy >= 6 ? 4 : -1;
      case "work":
        return life >= 4 ? 3 : 0;
      case "love":
        return life === 2 || life === 6 ? 4 : 0;
      case "luck":
        return energy >= 7 ? 5 : 1;
      case "health":
        return energy <= 4 ? -2 : 2;
      default:
        return 0;
    }
  })();

  const overall = clamp(base + wobble + focusBoost, 20, 98);
  const level = levelFromScore(overall);

  const money = clamp(overall + Math.floor((rnd() - 0.5) * 14), 10, 99);
  const work = clamp(overall + Math.floor((rnd() - 0.5) * 14), 10, 99);
  const love = clamp(overall + Math.floor((rnd() - 0.5) * 14), 10, 99);
  const luck = clamp(overall + Math.floor((rnd() - 0.5) * 14), 10, 99);

  const digits = new Set();
  const baseDigits = [life % 10, energy % 10, (wdi + 3) % 10, (zdi + 5) % 10];
  baseDigits.forEach((d) => digits.add(d));
  while (digits.size < 3) digits.add(Math.floor(rnd() * 10));
  const lucky3 = Array.from(digits).slice(0, 3);

  const twoDigits = [];
  for (let i = 0; i < 3; i++) {
    const a = lucky3[Math.floor(rnd() * lucky3.length)];
    const b = lucky3[Math.floor(rnd() * lucky3.length)];
    twoDigits.push(`${a}${b}`);
  }

  let six = "";
  for (let i = 0; i < 6; i++) six += String(Math.floor(rnd() * 10));

  const colors = (COLOR_BY_LIFE[life] || ["ขาว", "ทอง"]).slice(0, 2);
  const goodTime = pick(rnd, TIME_WINDOWS);
  const insight =
    level === "ควรระวัง" ? pick(rnd, ADVICE_WARN) : pick(rnd, ADVICE_GOOD);
  const caution = pick(rnd, ADVICE_WARN);

  return {
    ok: true,
    today: todayISO,
    focus,
    focusLabel: FOCUS_LABEL[focus] || "ภาพรวม",
    profile: {
      birth,
      weekday: WEEKDAY_TH[wdi],
      lifeNumber: life,
      zodiac: ZODIAC_TH[zdi],
      dailyEnergy: energy,
    },
    scores: { overall, level, money, work, love, luck },
    lucky: { main6: six, digits3: lucky3, twoDigits, colors, goodTime },
    message: { insight, caution },
    disclaimer: "ผลลัพธ์เพื่อความบันเทิงและความเชื่อส่วนบุคคล โปรดใช้วิจารณญาณ",
  };
}

// ✅ API
app.post("/api/fortune", (req, res) => {
  const { birth, focus, timeHint } = req.body || {};

  if (!birth || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) {
    return res.status(400).json({
      ok: false,
      error: "invalid_birth",
      msg: "กรุณาส่งวันเกิดรูปแบบ YYYY-MM-DD เช่น 1990-03-14",
    });
  }

  const allowed = new Set([
    "general",
    "money",
    "work",
    "love",
    "luck",
    "health",
  ]);
  const f = allowed.has(focus) ? focus : "general";
  const todayISO = new Date().toISOString().slice(0, 10);

  res.json(
    buildFortune({
      birth,
      focus: f,
      todayISO,
      timeHint: timeHint ? String(timeHint).slice(0, 20) : "",
    })
  );
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Open web: http://localhost:" + PORT);
  console.log("Health:   http://localhost:" + PORT + "/health");
});

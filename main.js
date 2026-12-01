import { setupChrome, askClaude, getKey, setKey } from "./claude.js";
import { analyse } from "./analyzer.js";

setupChrome();
const $ = (id) => document.getElementById(id);
const lang = () => document.documentElement.dataset.lang || "de";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------- 1. Animated neural network in the hero ----------
(function network() {
  const canvas = $("net");
  const ctx = canvas.getContext("2d");
  let w, h, nodes;
  const color = () => getComputedStyle(document.documentElement).getPropertyValue("--hero-b").trim() || "#3f4bd1";
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = r.width; h = r.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(70, (w * h) / 14000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
    }));
  }
  function frame() {
    ctx.clearRect(0, 0, w, h);
    const c = color();
    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
    }
    ctx.strokeStyle = c; ctx.fillStyle = c;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        const d = Math.hypot(dx, dy);
        if (d < 130) {
          ctx.globalAlpha = (1 - d / 130) * 0.5;
          ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 0.8;
    for (const n of nodes) { ctx.beginPath(); ctx.arc(n.x, n.y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (!reduceMotion) requestAnimationFrame(frame);
  }
  resize(); frame();
  window.addEventListener("resize", resize);
})();

// ---------- 2. Typing rotator ----------
(function rotator() {
  const words = {
    de: ["KI-Werkzeugen", "Python", "Prompt Engineering", "SQL-Datenbanken", "JavaScript", "der Claude-API"],
    en: ["AI tools", "Python", "prompt engineering", "SQL databases", "JavaScript", "the Claude API"],
  };
  const el = $("typed");
  if (reduceMotion) return;
  let i = 0, pos = 0, deleting = false;
  function tick() {
    const list = words[lang()];
    const word = list[i % list.length];
    pos += deleting ? -1 : 1;
    el.textContent = word.slice(0, pos);
    let delay = deleting ? 45 : 85;
    if (!deleting && pos === word.length) { deleting = true; delay = 1600; }
    else if (deleting && pos === 0) { deleting = false; i++; delay = 300; }
    setTimeout(tick, delay);
  }
  tick();
})();

// ---------- 3. AI assistant (local knowledge + optional Claude) ----------
const PROFILE = `Himani Suthar, born 1997, Indian citizen, lives in Teltow near Berlin.
Education: Bachelor of Computer Applications (BCA), Hemchandracharya North Gujarat University, Patan, India, 2018 to 11/2020, CGPA 6.92/10, focus software development, databases, web technologies. Diploma in Computer Engineering, Ved Vyas Polytechnic, Himmatnagar, India, 2012 to 01/2018, CGPA 7.24/10, focus programming, computer systems, networks.
Since 2020: self-study in generative AI (ChatGPT, Claude, Microsoft Copilot, Google Gemini, prompt engineering) and German.
No professional work experience yet. Looking for an entry-level IT job (IT support, data administration, junior in a team introducing AI tools). Available now.
Skills: Python, Java, C/C++, HTML, CSS, JavaScript, Git, SQL (MySQL), Excel, Microsoft 365, Teams, Google Workspace, Windows, Linux basics, networking basics.
Languages: Hindi native, English fluent, German B1 (still learning).
Strengths: eager to learn, analytical thinking, reliable and careful, team player, works independently.
Projects (2026, on GitHub): Job Ad Analyzer (rules + regular expressions, optional Claude API), German Learning Helper (article quiz, Leitner flashcards, Web Speech API, AI sentence correction), Text Summarizer (word-frequency extractive summary, deadline detection, AI plain-language explanation).
Contact: himanisuthar.work@gmail.com, linkedin.com/in/himanisuthar-it.`;

const KB = [
  { k: ["programm", "sprache", "language", "python", "java", "code", "coding", "skill", "kenntnis", "technolog", "kann sie", "can she"],
    de: "Himani programmiert mit Python, Java, C/C++ und JavaScript und baut Webseiten mit HTML und CSS. Für Daten nutzt sie SQL (MySQL) und Excel. Dazu kommen Microsoft 365, Git und Grundkenntnisse in Linux und Netzwerken.",
    en: "Himani codes in Python, Java, C/C++ and JavaScript and builds web pages with HTML and CSS. For data she uses SQL (MySQL) and Excel. She also knows Microsoft 365, Git and the basics of Linux and networking." },
  { k: [" ki ", " ki-", " ki?", " ai ", " ai?", "künstlich", "artificial", "chatgpt", "claude", "copilot", "prompt", "gemini"],
    de: "Seit 2020 bildet sich Himani in generativer KI weiter: ChatGPT, Claude, Microsoft Copilot und Google Gemini, vor allem für Recherche, Texte und Automatisierung. Ihre Projekte auf dieser Seite nutzen die Claude-API.",
    en: "Since 2020 Himani has been teaching herself generative AI: ChatGPT, Claude, Microsoft Copilot and Google Gemini, mainly for research, writing and automation. The projects on this page use the Claude API." },
  { k: ["deutsch", "german", "englisch", "english", "hindi", "sprach"],
    de: "Hindi ist ihre Muttersprache, Englisch spricht sie fließend. Deutsch spricht sie auf Niveau B1 und lernt weiter. Ihr Projekt „Deutsch-Lernhelfer“ ist auch dafür entstanden.",
    en: "Hindi is her native language and she is fluent in English. Her German is at B1 level and she keeps learning. Her “German Learning Helper” project grew out of that." },
  { k: ["studium", "ausbildung", "abschluss", "bca", "diploma", "universit", "education", "degree", "studied", "study", "studiert", "note", "grade", "cgpa"],
    de: "Sie hat einen Bachelor of Computer Applications (BCA) der Hemchandracharya North Gujarat University (2018 bis 11/2020, CGPA 6,92/10) und ein Diploma in Computer Engineering der Ved Vyas Polytechnic (2012 bis 01/2018, CGPA 7,24/10).",
    en: "She holds a Bachelor of Computer Applications (BCA) from Hemchandracharya North Gujarat University (2018 to 11/2020, CGPA 6.92/10) and a Diploma in Computer Engineering from Ved Vyas Polytechnic (2012 to 01/2018, CGPA 7.24/10)." },
  { k: ["erfahrung", "experience", "gearbeitet", "worked", "job", "beruf"],
    de: "Himani hat noch keine Berufserfahrung in einem Unternehmen. Sie sucht ihre erste Stelle in der IT. Praktische Erfahrung zeigt sie mit ihren eigenen Projekten auf dieser Seite und auf GitHub.",
    en: "Himani does not have company work experience yet. She is looking for her first IT job. Her own projects on this page and on GitHub show her practical skills." },
  { k: ["stelle", "suchst", "sucht", "position", "rolle", "role", "looking", "support", "einstieg", "entry"],
    de: "Sie sucht eine Einstiegsstelle, zum Beispiel im IT-Support, in der Datenpflege oder als Junior in einem Team, das KI-Werkzeuge einführt.",
    en: "She is looking for an entry-level role, for example in IT support, data administration, or as a junior in a team introducing AI tools." },
  { k: ["projekt", "project", "github", "analyzer", "zusammenfass", "summar", "lernhelfer"],
    de: "Drei Projekte: Stellenanzeigen-Analyzer (findet Kenntnisse und Deutschniveau in Stellenanzeigen), Deutsch-Lernhelfer (Artikel-Quiz, Karteikarten, KI-Satzkorrektur) und Text-Zusammenfasser (Zusammenfassung, Fristen, Erklärung in einfacher Sprache). Alle stehen weiter unten.",
    en: "Three projects: Job Ad Analyzer (finds skills and German level in job ads), German Learning Helper (article quiz, flashcards, AI sentence correction) and Text Summarizer (summary, deadlines, plain-language explanation). They are listed further down." },
  { k: ["wo ", "wohn", "where", "live", "berlin", "teltow", "umzug", "relocat", "ort"],
    de: "Himani wohnt in Teltow, direkt bei Berlin. Stellen in Berlin und Brandenburg erreicht sie gut mit öffentlichen Verkehrsmitteln.",
    en: "Himani lives in Teltow, right next to Berlin. She can easily reach jobs in Berlin and Brandenburg by public transport." },
  { k: ["verfügbar", "available", "start", "wann", "when", "anfangen"],
    de: "Sie ist ab sofort verfügbar.", en: "She is available right away." },
  { k: ["kontakt", "contact", "email", "e-mail", "erreich", "reach", "linkedin"],
    de: "Am besten per E-Mail: himanisuthar.work@gmail.com. Oder über LinkedIn: linkedin.com/in/himanisuthar-it.",
    en: "Email is best: himanisuthar.work@gmail.com. Or via LinkedIn: linkedin.com/in/himanisuthar-it." },
  { k: ["stärke", "strength", "warum", "why", "einstellen", "hire", "persönlich", "personal"],
    de: "Ihre Stärken: hohe Lernbereitschaft, analytisches Denken, Zuverlässigkeit und Sorgfalt, Teamfähigkeit und selbstständiges Arbeiten. Sie bringt einen IT-Abschluss mit und hat sich KI-Werkzeuge selbst beigebracht.",
    en: "Her strengths: eager to learn, analytical thinking, reliable and careful, a team player who also works independently. She brings an IT degree and taught herself AI tools." },
];

const SUGGEST = {
  de: ["Welche Kenntnisse hat sie?", "Wie gut ist ihr Deutsch?", "Was hat sie studiert?", "Welche Projekte gibt es?", "Wann kann sie anfangen?"],
  en: ["What are her skills?", "How good is her German?", "What did she study?", "What projects are there?", "When can she start?"],
};

function localAnswer(q) {
  const t = " " + q.toLowerCase() + " ";
  let best = null, bestScore = 0;
  for (const item of KB) {
    const score = item.k.filter((k) => t.includes(k)).length;
    if (score > bestScore) { best = item; bestScore = score; }
  }
  if (best) return best[lang()];
  return lang() === "de"
    ? "Dazu habe ich keine Information. Fragen Sie mich nach Kenntnissen, Ausbildung, Sprachen, Projekten oder Kontakt. Oder schreiben Sie Himani direkt: himanisuthar.work@gmail.com"
    : "I don't have information on that. Ask me about skills, education, languages, projects or contact. Or email Himani directly: himanisuthar.work@gmail.com";
}

function addMsg(text, who) {
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.textContent = text;
  $("log").appendChild(div);
  $("log").scrollTop = $("log").scrollHeight;
  return div;
}

async function typeInto(el, text) {
  el.classList.remove("typing");
  if (reduceMotion) { el.textContent = text; return; }
  el.textContent = "";
  for (let i = 0; i < text.length; i += 3) {
    el.textContent = text.slice(0, i + 3);
    $("log").scrollTop = $("log").scrollHeight;
    await new Promise((r) => setTimeout(r, 12));
  }
}

async function ask(q) {
  if (!q.trim()) return;
  addMsg(q, "me");
  const bubble = addMsg("", "bot typing");
  let answer;
  if (getKey()) {
    try {
      answer = await askClaude({
        system: `You are the assistant on Himani Suthar's portfolio website. Answer questions from recruiters about her, in ${lang() === "de" ? "German" : "English"}, in at most 4 short sentences, friendly and professional. Use ONLY these facts. If something is not in the facts, say you don't know and suggest emailing her. Never invent experience.\n\n${PROFILE}`,
        prompt: q, maxTokens: 600,
      });
    } catch (e) { answer = localAnswer(q) + "\n\n(" + e.message + ")"; }
  } else {
    await new Promise((r) => setTimeout(r, 450));
    answer = localAnswer(q);
  }
  await typeInto(bubble, answer);
}

function renderSuggest() {
  $("suggest").innerHTML = SUGGEST[lang()].map((s) => `<button type="button">${esc(s)}</button>`).join("");
  $("suggest").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));
  $("q").placeholder = lang() === "de" ? "z. B. Welche Programmiersprachen kann sie?" : "e.g. Which programming languages does she know?";
}
$("askform").addEventListener("submit", (e) => { e.preventDefault(); const q = $("q").value; $("q").value = ""; ask(q); });
addMsg(lang() === "de"
  ? "Hallo! Ich bin Himanis KI-Assistentin. Fragen Sie mich nach ihren Kenntnissen, ihrer Ausbildung oder ihren Projekten."
  : "Hi! I'm Himani's AI assistant. Ask me about her skills, education or projects.", "bot");
renderSuggest();
document.querySelectorAll("[data-setlang]").forEach((b) => b.addEventListener("click", renderSuggest));

// Key box
const showKeyState = () => { $("keystate").textContent = getKey() ? "✓ Claude-API aktiv / active" : ""; $("key").value = getKey() ? "••••••••" : ""; };
$("savekey").addEventListener("click", () => { if ($("key").value && !$("key").value.startsWith("•")) setKey($("key").value); showKeyState(); });
showKeyState();

// ---------- 4. Job match for employers ----------
const HIMANI_SKILLS = "Python, Java, C++, HTML, CSS, JavaScript, Git, SQL, MySQL, Excel, Microsoft 365, MS Office, Teams, Google Workspace, Windows, Linux, Netzwerk, KI, Künstliche Intelligenz, ChatGPT, Copilot, Prompt, Dokumentation, Datenanalyse";
$("jobad").value = `Junior IT-Support (m/w/d) in Teilzeit oder Vollzeit, Berlin
Aufgaben: Ansprechpartner für IT-Fragen, Einrichtung von Microsoft 365, Pflege von Daten in Excel und SQL, Dokumentation im Ticketsystem.
Profil: Studium der Informatik oder vergleichbar, auch Berufseinsteiger. Gute Kenntnisse in Windows, erste Erfahrung mit Python oder KI-Tools wie ChatGPT. Deutschkenntnisse mind. B1, gutes Englisch. Hybrid, 2 Tage Homeoffice.`;

function renderMatch() {
  const r = analyse($("jobad").value, HIMANI_SKILLS, "B1");
  const de = lang() === "de";
  if (!r.found.length) {
    $("matchres").innerHTML = `<p class="note">${de ? "Keine bekannten IT-Begriffe gefunden. Bitte eine IT-Stellenanzeige einfügen." : "No known IT terms found. Please paste an IT job ad."}</p>`;
    return;
  }
  const chips = r.found.map((s) => `<span class="chip ${s.have ? "yes" : "no"}">${s.have ? "✓" : "○"} ${esc(s.name)}</span>`).join("");
  const german = r.german ? (r.germanOk ? (de ? `Deutsch ${r.german} gefordert: passt (B1).` : `German ${r.german} required: fits (B1).`) : (de ? `Deutsch ${r.german} gefordert, Himani hat B1 und lernt weiter.` : `German ${r.german} required; Himani has B1 and keeps learning.`)) : "";
  $("matchres").innerHTML = `
    <div class="score"><div class="ring" style="--p:${r.match}"><span>${r.match}%</span></div>
      <div style="display:grid;gap:4px"><b>${de ? r.verdictDe.split(".")[0] : r.verdictEn.split(".")[0]}.</b>
      <span class="note">${de ? `${r.have} von ${r.found.length} Kenntnissen vorhanden.` : `${r.have} of ${r.found.length} skills covered.`} ${esc(german)}</span>
      ${r.juniorFriendly ? `<span class="note">${de ? "✓ Einsteigerfreundliche Stelle" : "✓ Beginner-friendly role"}</span>` : ""}</div></div>
    <div class="chips">${chips}</div>`;
}
$("matchbtn").addEventListener("click", renderMatch);
document.querySelectorAll("[data-setlang]").forEach((b) => b.addEventListener("click", renderMatch));
renderMatch();

// Rule-based analysis of German job ads.
// Idea: a dictionary of known skills plus regular expressions for
// language level, working hours, experience and workplace.

export const SKILLS = {
  "Programmierung": ["Python", "Java", "JavaScript", "TypeScript", "C++", "C#", "PHP", "HTML", "CSS", "React", "Node.js", "Git"],
  "Daten": ["SQL", "MySQL", "PostgreSQL", "Excel", "Power BI", "Tableau", "SAP", "Datenanalyse", "Datenpflege"],
  "Office & Kommunikation": ["Microsoft 365", "MS Office", "Outlook", "Teams", "SharePoint", "Google Workspace"],
  "Systeme & Netzwerk": ["Windows", "Linux", "Active Directory", "Netzwerk", "Azure", "AWS", "Docker", "Cloud", "Hardware", "Drucker"],
  "IT-Support": ["1st-Level", "2nd-Level", "Helpdesk", "Ticketsystem", "Jira", "ServiceNow", "Benutzerverwaltung", "Dokumentation"],
  "Künstliche Intelligenz": ["KI", "Künstliche Intelligenz", "ChatGPT", "Copilot", "Machine Learning", "Prompt"],
};

// Different spellings that mean the same skill.
const ALIASES = {
  "Microsoft 365": ["Office 365", "M365"],
  "MS Office": ["Microsoft Office", "MS-Office", "Office-Anwendungen"],
  "1st-Level": ["First-Level", "1st Level", "First Level"],
  "2nd-Level": ["Second-Level", "2nd Level", "Second Level"],
  "Netzwerk": ["Netzwerke", "Netzwerken", "Netzwerktechnik", "Netzwerkgrundlagen"],
  "Drucker": ["Druckern"],
  "KI": ["AI"],
  "Künstliche Intelligenz": ["künstlicher Intelligenz"],
  "Prompt": ["Prompting", "Prompt Engineering"],
  "Datenanalyse": ["Datenauswertung", "Datenauswertungen"],
};

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];

// Builds a regex that matches the term as a whole word (also with + or #).
function wordRegex(term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]?");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}+#])`, "iu");
}

function findGerman(text) {
  // 1) explicit level near the word Deutsch, e.g. "Deutsch (mind. B2)" or "B2-Niveau Deutsch"
  const near = text.match(/deutsch[^.\n]{0,40}?\b([ABC][12])\b|\b([ABC][12])\b[^.\n]{0,30}?deutsch/i);
  if (near) return (near[1] || near[2]).toUpperCase();
  // 2) typical phrases
  const t = text.toLowerCase();
  if (/(verhandlungssicher|muttersprach|exzellente deutsch)/.test(t)) return "C1";
  if (/(sehr gute|fließende|fliessende)[^.\n]{0,20}deutsch|deutsch[^.\n]{0,20}(fließend|fliessend)/.test(t)) return "C1";
  if (/gute[^.\n]{0,20}deutsch/.test(t)) return "B2";
  if (/(grundkenntnisse|erste kenntnisse)[^.\n]{0,20}deutsch/.test(t)) return "B1";
  return null;
}

function findHours(text) {
  const map = [
    ["Vollzeit", /vollzeit/i], ["Teilzeit", /teilzeit/i], ["Minijob", /minijob|520|538|556|603\s?€/i],
    ["Werkstudent", /werkstudent/i], ["Praktikum", /praktikum/i], ["Ausbildungsplatz", /ausbildung(?:splatz|\s+zum|\s+zur)/i],
    ["befristet", /\bbefristet/i], ["unbefristet", /unbefristet/i],
  ];
  const hours = map.filter(([, re]) => re.test(text)).map(([name]) => name);
  const h = text.match(/(\d{1,2})(?:\s?[-–]\s?(\d{1,2}))?\s?(?:Std\.?|Stunden)(?:\s?\/\s?|\s?pro\s?)?(?:Woche|wöchentlich)?/i);
  if (h) hours.push(h[2] ? `${h[1]}–${h[2]} h` : `${h[1]} h`);
  // "befristet" is also found inside "unbefristet"
  return hours.includes("unbefristet") ? hours.filter((x) => x !== "befristet") : hours;
}

function findExperience(text) {
  const m = text.match(/(\d+)\s?\+?\s?(?:[-–]\s?\d+\s?)?Jahre?n?\s+(?:\w+\s+){0,3}?(?:Berufs)?erfahrung/i);
  if (m) return `${m[1]}+ Jahre`;
  if (/berufseinsteiger|berufsanfänger|absolvent|quereinsteiger|ohne berufserfahrung|erste berufserfahrung/i.test(text)) return "Einstieg möglich";
  if (/berufserfahrung/i.test(text)) return "gewünscht";
  return null;
}

function findWorkplace(text) {
  const out = [];
  if (/homeoffice|home-office|remote|mobiles arbeiten/i.test(text)) out.push("Homeoffice");
  if (/hybrid/i.test(text)) out.push("Hybrid");
  if (/vor ort|im büro|präsenz/i.test(text)) out.push("Vor Ort");
  return out;
}

function findJuniorPhrase(text) {
  const m = text.match(/[^.\n]*(berufseinsteiger|berufsanfänger|quereinsteiger|absolvent|wir arbeiten dich ein|einarbeitung)[^.\n]*/i);
  return m ? m[0].replace(/^[\s•*-]+/, "").trim().slice(0, 110) : null;
}

export function analyse(adText, profileText, myLevel = "B1") {
  const profile = profileText.split(/[,;\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const inProfile = (name) => {
    const names = [name, ...(ALIASES[name] || [])].map((n) => n.toLowerCase());
    return profile.some((p) => names.some((n) => p === n || p.includes(n) || n.includes(p)));
  };

  const byCategory = {};
  const found = [];
  for (const [cat, list] of Object.entries(SKILLS)) {
    for (const name of list) {
      const terms = [name, ...(ALIASES[name] || [])];
      if (terms.some((t) => wordRegex(t).test(adText))) {
        const item = { name, have: inProfile(name) };
        (byCategory[cat] ||= []).push(item);
        found.push(item);
      }
    }
  }

  const have = found.filter((s) => s.have).length;
  let match = found.length ? Math.round((have / found.length) * 100) : 0;

  const german = findGerman(adText);
  let germanOk = null;
  if (german) {
    germanOk = CEFR.indexOf(myLevel) >= CEFR.indexOf(german);
    if (!germanOk) match = Math.max(0, match - 15 * (CEFR.indexOf(german) - CEFR.indexOf(myLevel)));
  }

  let verdictDe = "", verdictEn = "";
  if (match >= 70) { verdictDe = "Gute Übereinstimmung. Bewerbung lohnt sich."; verdictEn = "Good fit. Worth applying."; }
  else if (match >= 40) { verdictDe = "Teilweise passend. Im Anschreiben Lernbereitschaft betonen."; verdictEn = "Partial fit. Stress your willingness to learn in the cover letter."; }
  else { verdictDe = "Eher geringe Übereinstimmung. Fehlende Kenntnisse prüfen."; verdictEn = "Low fit. Check the missing skills."; }
  if (germanOk === false) { verdictDe += ` Gefordert ist Deutsch ${german}.`; verdictEn += ` The ad asks for German ${german}.`; }

  return {
    found, byCategory, have, match, german, germanOk, verdictDe, verdictEn,
    hours: findHours(adText), experience: findExperience(adText),
    workplace: findWorkplace(adText), juniorFriendly: findJuniorPhrase(adText),
  };
}

export const DEFAULT_PROFILE = "Python, Java, C++, HTML, CSS, JavaScript, SQL, MySQL, Excel, Microsoft 365, MS Office, Teams, Google Workspace, Windows, Linux, Netzwerk, KI, ChatGPT, Copilot, Prompt, Dokumentation";

// Invented example ad for the demo (no real company).
export const SAMPLE_AD = `IT-Support Mitarbeiter (m/w/d) – 1st-Level-Support
Musterfirma Digital GmbH, Berlin-Steglitz · Teilzeit (30 Stunden/Woche) oder Vollzeit · unbefristet

Deine Aufgaben:
- Du bist erste Ansprechperson für unsere Mitarbeitenden bei IT-Fragen (Telefon, E-Mail, Ticketsystem)
- Einrichtung von Notebooks, Druckern und Microsoft 365-Konten
- Benutzerverwaltung im Active Directory
- Dokumentation von Lösungen in unserer Wissensdatenbank
- Unterstützung bei der Einführung von KI-Werkzeugen wie Microsoft Copilot

Dein Profil:
- Abgeschlossene IT-Ausbildung oder Studium – auch Berufseinsteiger sind willkommen
- Gute Kenntnisse in Windows und MS Office, erste Erfahrung mit Netzwerken
- Grundkenntnisse in SQL oder Python sind ein Plus
- Gute Deutschkenntnisse (mind. B2) und sehr gutes Englisch
- Freundliches Auftreten und strukturierte Arbeitsweise

Wir bieten:
- Strukturierte Einarbeitung, wir arbeiten dich ein
- Hybrides Arbeiten: 2 Tage Homeoffice pro Woche
- Weiterbildungsbudget und Deutschlandticket`;

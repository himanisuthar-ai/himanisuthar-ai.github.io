// Optional "KI-Modus": calls the Claude API directly from the browser
// with the visitor's OWN API key. The key never leaves the browser except
// in the request to api.anthropic.com. Without a key, the tool still works
// with its local rules.

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-opus-5-5";
const KEY_NAME = "claude_api_key";

export function getKey() {
  try { return sessionStorage.getItem(KEY_NAME) || ""; } catch { return ""; }
}
export function setKey(key) {
  try { sessionStorage.setItem(KEY_NAME, key.trim()); } catch { /* storage blocked */ }
}

// Sends one message to Claude and returns the answer text.
export async function askClaude({ system, prompt, maxTokens = 2000 }) {
  const key = getKey();
  if (!key) throw new Error("Bitte zuerst einen API-Schlüssel eingeben. / Please enter an API key first.");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "server-side-fallback-2026-07-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      output_config: { effort: "low" },
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(res.status === 401 ? "API-Schlüssel ungültig. / Invalid API key." : msg);
  }
  if (data.stop_reason === "refusal") {
    throw new Error("Die KI hat diese Anfrage abgelehnt. / The AI declined this request.");
  }
  // The answer can contain thinking blocks; keep only the text.
  return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
}

// Wires up a <details class="ai"> box: key field, button, output area.
export function setupAiBox({ keyInput, saveBtn, runBtn, output, buildRequest }) {
  keyInput.value = getKey() ? "••••••••" : "";
  saveBtn.addEventListener("click", () => {
    if (keyInput.value && !keyInput.value.startsWith("•")) setKey(keyInput.value);
    keyInput.value = getKey() ? "••••••••" : "";
    output.textContent = getKey() ? "Schlüssel gespeichert (nur in diesem Tab). / Key saved for this tab only." : "";
  });
  runBtn.addEventListener("click", async () => {
    runBtn.disabled = true;
    output.textContent = "KI denkt nach … / AI is thinking …";
    try {
      output.textContent = await askClaude(buildRequest());
    } catch (err) {
      output.textContent = "Fehler / Error: " + err.message;
    } finally {
      runBtn.disabled = false;
    }
  });
}

// Language switch (DE/EN) and theme switch shared by all pages.
export function setupChrome() {
  const root = document.documentElement;
  const store = (k, v) => { try { v === undefined ? null : localStorage.setItem(k, v); return localStorage.getItem(k); } catch { return null; } };
  const lang = store("lang") || "de";
  const applyLang = (l) => {
    root.dataset.lang = l; root.lang = l; store("lang", l);
    document.querySelectorAll("[data-setlang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setlang === l)));
  };
  document.querySelectorAll("[data-setlang]").forEach((b) => b.addEventListener("click", () => applyLang(b.dataset.setlang)));
  applyLang(lang);
}

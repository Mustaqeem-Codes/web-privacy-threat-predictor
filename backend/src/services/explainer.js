import { config } from "../config.js";

// Plain-English meaning of the features we have seen so far. These were written from
// the feature names. Check them against your crawler's definitions and fix any that differ.
// Unknown features fall back to their name with underscores replaced by spaces.
const FEATURE_GLOSS = {
  net_unique_third: "number of different outside (third-party) websites contacted",
  net_req_third: "total requests sent to outside (third-party) websites",
  net_script_req_third: "scripts loaded from outside (third-party) websites",
  net_post_third: "data submissions (POST requests) sent to outside websites",
  net_post_bytes_third: "amount of data (bytes) sent to outside websites",
  cookie_reads: "times the page read cookies",
  cookie_writes: "times the page wrote cookies",
  fetch_calls: "background data requests made with fetch",
  xhr_calls: "background data requests made with XMLHttpRequest",
  page_n_links: "number of links on the page",
  page_n_iframes: "number of embedded frames on the page",
  canvas_getImageData: "times the page read pixels from a hidden drawing canvas (a technique used for fingerprinting)",
  canvas_toDataURL: "times the page exported a canvas image (a technique used for fingerprinting)",
};

function gloss(feature) {
  return FEATURE_GLOSS[feature] || feature.replace(/_/g, " ");
}

function effectText(direction) {
  return direction === "supports_verdict" ? "pushes towards this verdict" : "pushes against this verdict";
}

const SYSTEM_PROMPT = [
  "You rewrite technical findings about a website's tracking behavior into plain English for a non-technical person.",
  "Rules:",
  "- The verdict was already decided by another system. Never change it, question it, or give your own verdict.",
  "- Write 3 to 4 short sentences as plain text. No lists, no markdown, no headings.",
  "- Do not mention models, probabilities, scores, SHAP, features, or technical field names. Describe behaviors in everyday words.",
  "- Use only the facts given. Do not invent details and do not guess which company is involved.",
  "- The verdict describes how much contact with known tracker websites was seen. It does not prove the site steals data. Do not accuse the site of crimes.",
  "- Say what the site does (contacts, loads, stores), never claim it shares, sells or steals your personal information, and never say it is spying on or monitoring the person.",
  "- If uncertain is true, say clearly that the system is not sure, then give its best guess.",
  "- If a finding pushes against the verdict, you may mention it briefly as a balancing point.",
  "- Do not include any web address.",
].join("\n");

function buildUserText(facts) {
  const lines = facts.reasons.map(
    (r, i) => `${i + 1}. ${gloss(r.feature)}: ${r.value} (${effectText(r.direction)})`
  );
  return `Verdict: ${facts.verdict}\nUncertain: ${facts.uncertain}\nFindings:\n${lines.join("\n")}`;
}

async function callGemini(userText) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": config.geminiApiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: userText }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 600 },
    }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}: ${data?.error?.message ?? "no message"}`);
  }
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p) => p.text ?? "").join("").replace(/[*#`]/g, "").trim();
  if (!text) throw new Error("Gemini returned no text");
  return text;
}

export function templateExplanation({ verdict, uncertain, reasons }) {
  const intros = {
    safe: "This site looks mostly safe: it showed little of the tracking behavior we check for.",
    suspicious: "This site shows some tracking behavior, but not enough to call it a clear threat.",
    threat: "This site shows a lot of tracking behavior, such as contacting many outside websites.",
  };
  let intro = intros[verdict] || "We could not describe this result.";
  if (uncertain) {
    intro = "We are not sure about this result, but our best guess is: " + intro.charAt(0).toLowerCase() + intro.slice(1);
  }
  const details = reasons.slice(0, 3).map((r) => {
    const g = gloss(r.feature);
    return `${g.charAt(0).toUpperCase() + g.slice(1)}: ${r.value} (${effectText(r.direction)}).`;
  });
  return [intro, ...details].join(" ");
}

// Only the verdict, the unsure flag and the reasons are sent. Never the hostname or URL.
export async function explainScan(scan) {
  const facts = {
    verdict: scan.verdict,
    uncertain: scan.uncertain,
    reasons: scan.reasons.map((r) => ({ feature: r.feature, value: r.value, direction: r.direction })),
  };

  if (config.geminiApiKey && config.geminiModel) {
    try {
      const text = await callGemini(buildUserText(facts));
      if (text.length <= 1200) return { text, generatedBy: "gemini" };
      console.error("Explain: Gemini answer was too long, using template.");
    } catch (err) {
      console.error("Explain: Gemini failed -", err.message);
    }
  } else {
    console.warn("Explain: GEMINI_API_KEY or GEMINI_MODEL is not set, using template.");
  }
  return { text: templateExplanation(facts), generatedBy: "template" };
}

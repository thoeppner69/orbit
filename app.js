// ORBIT Prototype – Survey Logic (Verschlüsselungstool)

const views = {
  landing: document.getElementById("view-landing"),
  surveys: document.getElementById("view-surveys"),
};
const navButtons = document.querySelectorAll(".nav-btn");
const goToSurveysBtn = document.getElementById("go-to-surveys");
const startEncryptionBtn = document.getElementById("start-encryption-survey");
const surveyContainer = document.getElementById("orbit-survey-container");
const orbitCard = document.getElementById("orbit-card");

// State
let currentTopic = null;
let currentLevel = null;
let questions = [];
let questionIndex = 0;
let questionMap = new Map();
let scoreSum = 0;
let answeredCount = 0;
let hardFail = false;
let sessionId = null;
// für Tool-Details
let cachedTools = null;

// Navigation zwischen views
function showView(name) {
  Object.values(views).forEach(v => v.classList.remove("active-view"));
  views[name].classList.add("active-view");
}

navButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    const view = btn.dataset.view;
    if (view === "landing") showView("landing");
    if (view === "surveys") showView("surveys");
  });
});

if (goToSurveysBtn) {
  goToSurveysBtn.addEventListener("click", () => showView("surveys"));
}

// Helpers
function createSessionId() {
  try {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
  } catch (e) {
    // Fallback unten
  }
  return `orbit-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

async function loadQuestions(topic, level) {
  const url = `data/${topic}/level${level}/questions.json`;
  console.log("ORBIT: fetch", url);
  const res = await fetch(url);
  if (!res.ok) {
    console.error("ORBIT: fetch error", res.status, res.statusText);
    throw new Error(`Konnte Fragen nicht laden: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  return data;
}

function renderQuestionCard(question) {
  const levelLabel = `Level ${currentLevel}`;
  const questionNumber =
    questions.findIndex(q => q.id === question.id) + 1 || questionIndex + 1;

  orbitCard.innerHTML = `
    <div class="orbit-card-header">${levelLabel} · Frage ${questionNumber}</div>
    <div class="orbit-card-question">${question.text}</div>
    ${
      question.description
        ? `<p class="orbit-card-help">
             ${question.description}
           </p>`
        : ""
    }
    <div class="orbit-card-answers">
      ${question.answers
        .map(
          (ans, idx) => `
        <button 
          class="primary-btn answer-btn" 
          data-question-id="${question.id}" 
          data-answer-index="${idx}"
        >
          ${ans.label}
        </button>`
        )
        .join("")}
    </div>
    <div class="orbit-card-footer">
      <span>Session: ${sessionId}</span>
      <span>Zwischenstand: ${scoreSum.toFixed(2)} / ${answeredCount * 3 || 0}</span>
    </div>

    <div class="orbit-card-footer" style="margin-top:8px; justify-content:flex-end;">
      <button class="primary-btn orbit-close-btn" id="orbit-close-survey">
        Abbrechen
      </button>
    </div>
  `;

  orbitCard
    .querySelectorAll(".answer-btn")
    .forEach(btn => btn.addEventListener("click", handleAnswerClick));

  const closeBtn = document.getElementById("orbit-close-survey");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      surveyContainer.classList.add("hidden");
      scoreSum = 0;
      answeredCount = 0;
      hardFail = false;
    });
  }
}

function renderScoreCard() {
  const finalScore = answeredCount ? scoreSum / answeredCount : 0;

  orbitCard.innerHTML = `
    <div class="orbit-card-header">Ergebnis · Verschlüsselungstool</div>
    ${
      hardFail
        ? `
      <div class="orbit-card-question">
        Leider können wir Ihnen keinen Score anzeigen, da mindestens eine kritische Antwort gegeben wurde.
        Bitte wenden Sie sich an das IT-Security-Team.
      </div>
      <div class="orbit-card-answers" style="margin-top:12px;">
        <button class="primary-btn" id="orbit-close-result">Schliessen</button>
        <button id="download-json" class="primary-btn">JSON-Resultat herunterladen</button>
      </div>
      <div class="orbit-card-footer">
        <span>Session: ${sessionId}</span>
      </div>
    `
        : `
      <div class="orbit-card-question">
        Ihr ORBIT-Score für das Verschlüsselungstool:
      </div>
      <div class="score-value">${finalScore.toFixed(2)} / 3.00</div>
      <p style="font-size:0.9rem; color:rgba(245,245,245,0.8); margin-top:8px;">
        Dieser Score ist eine grobe Orientierungshilfe. Für eine verbindliche Beurteilung wenden Sie sich bitte an Ihre Sicherheitsverantwortlichen.
      </p>
      <div class="orbit-card-answers" style="margin-top:14px;">
        <button id="show-alternatives" class="primary-btn">
          Alternative Tools anzeigen
        </button>
        <button id="download-json" class="primary-btn">
          JSON-Resultat herunterladen
        </button>
        <button class="primary-btn" id="orbit-close-result">
          Schliessen
        </button>
      </div>
      <div class="orbit-card-footer">
        <span>Session: ${sessionId}</span>
        <span>Fragen beantwortet: ${answeredCount}</span>
      </div>
      <div id="orbit-alternatives"></div>
    `
    }
  `;

  const downloadBtn = document.getElementById("download-json");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => downloadResultJson(finalScore));
  }

  const altBtn = document.getElementById("show-alternatives");
  if (altBtn && !hardFail) {
    altBtn.addEventListener("click", () => {
      loadAndRenderAlternatives(finalScore);
    });
  }

  const closeResultBtn = document.getElementById("orbit-close-result");
  if (closeResultBtn) {
    closeResultBtn.addEventListener("click", () => {
      surveyContainer.classList.add("hidden");
      scoreSum = 0;
      answeredCount = 0;
      hardFail = false;
    });
  }
}

function handleAnswerClick(event) {
  const btn = event.currentTarget;
  const questionId = btn.dataset.questionId;
  const answerIndex = Number(btn.dataset.answerIndex);
  const question = questionMap.get(questionId);
  const answer = question.answers[answerIndex];

  const points = typeof answer.points === "number" ? answer.points : 0;
  scoreSum += points;
  answeredCount += 1;

  if (answer.isHardFail) {
    hardFail = true;
  }

  let nextQuestion = null;

  if (answer.triggersFollowUpQuestionId) {
    nextQuestion = questionMap.get(answer.triggersFollowUpQuestionId) || null;
  } else {
    const currentIdx = questions.findIndex(q => q.id === question.id);
    if (currentIdx >= 0 && currentIdx + 1 < questions.length) {
      nextQuestion = questions[currentIdx + 1];
    }
  }

  if (hardFail || !nextQuestion) {
    renderScoreCard();
  } else {
    renderQuestionCard(nextQuestion);
  }
}

function downloadResultJson(finalScore) {
  const result = {
    sessionId,
    topic: currentTopic,
    level: currentLevel,
    finalScore: Number(finalScore.toFixed(2)),
    hardFail,
    answeredCount,
    completedAt: new Date().toISOString(),
  };

  const blob = new Blob([JSON.stringify(result, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `orbit-result-${sessionId}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// === Alternative Tools laden und anzeigen ===

async function loadToolsOnce() {
  if (cachedTools) return cachedTools;
  const res = await fetch("data/tools/encryption.json");
  if (!res.ok) {
    throw new Error("Konnte alternative Tools nicht laden");
  }
  cachedTools = await res.json();
  return cachedTools;
}

async function loadAndRenderAlternatives(finalScore) {
  const container = document.getElementById("orbit-alternatives");
  if (!container) return;

  try {
    const tools = await loadToolsOnce();

    container.innerHTML = `
      <h3 style="margin-top:16px; margin-bottom:8px; font-size:1rem;">Alternative Tools (Beispiele)</h3>
      <div class="card-grid">
        ${tools
          .map(
            t => `
          <article class="topic-card">
            <h4 style="margin-bottom:4px;">${t.name}</h4>
            <p style="font-size:0.85rem; margin-bottom:8px;">${t.description || ""}</p>
            <div style="font-size:0.75rem; color:rgba(245,245,245,0.8); margin-bottom:8px;">
              Min. Level: ${(t.meta && t.meta.recommendedLevels) ? t.meta.recommendedLevels.join("/") : "-"}
              · Adminrechte: ${t.meta?.needsAdmin ? "Ja" : "Nein"}
              · UI-Komplexität: ${t.meta?.uiComplexity ?? "-"}
            </div>
            <button 
              class="primary-btn orbit-tool-detail-btn" 
              data-tool-id="${t.id}" 
              style="font-size:0.8rem; margin-top:4px;"
            >
              Details anzeigen
            </button>
          </article>
        `
          )
          .join("")}
      </div>
    `;

    container
      .querySelectorAll(".orbit-tool-detail-btn")
      .forEach(btn =>
        btn.addEventListener("click", () => {
          const toolId = btn.dataset.toolId;
          const tool = tools.find(t => t.id === toolId);
          if (tool) {
            openToolOverlay(tool, finalScore);
          }
        })
      );
  } catch (e) {
    console.error("ORBIT: Fehler beim Laden der alternativen Tools", e);
    container.innerHTML =
      "<p style='margin-top:8px; font-size:0.85rem;'>Alternative Tools konnten nicht geladen werden.</p>";
  }
}

// === Tool-Detail-Overlay ===

function ensureToolOverlayRoot() {
  let root = document.getElementById("orbit-tool-overlay");
  if (!root) {
    root = document.createElement("div");
    root.id = "orbit-tool-overlay";
    document.body.appendChild(root);
  }
  return root;
}

function openToolOverlay(tool, finalScore) {
  const root = ensureToolOverlayRoot();

  const strengths =
    tool.meta?.strengths && Array.isArray(tool.meta.strengths)
      ? tool.meta.strengths
      : [];
  const limitations =
    tool.meta?.limitations && Array.isArray(tool.meta.limitations)
      ? tool.meta.limitations
      : [];
  const sensitiveIf =
    tool.meta?.sensitiveIf && Array.isArray(tool.meta.sensitiveIf)
      ? tool.meta.sensitiveIf
      : [];

  root.innerHTML = `
    <div class="orbit-overlay-backdrop"></div>
    <div class="orbit-overlay-card">
      <div class="orbit-overlay-header">
        <div>
          <div class="orbit-overlay-kicker">Tool-Detail</div>
          <h2 class="orbit-overlay-title">${tool.name}</h2>
        </div>
        <button class="primary-btn orbit-overlay-close" id="orbit-overlay-close-top">
          Schliessen
        </button>
      </div>

      <p class="orbit-overlay-description">${tool.description || ""}</p>

      <div class="orbit-overlay-meta">
        <div><span class="orbit-meta-label">Empfohlene Level:</span> ${(tool.meta?.recommendedLevels || []).join(", ") || "-"}</div>
        <div><span class="orbit-meta-label">Min. Score:</span> ${tool.meta?.minScore ?? "-"}</div>
        <div><span class="orbit-meta-label">Adminrechte nötig:</span> ${tool.meta?.needsAdmin ? "Ja" : "Nein"}</div>
        <div><span class="orbit-meta-label">UI-Komplexität:</span> ${tool.meta?.uiComplexity ?? "-"}</div>
        <div><span class="orbit-meta-label">Ihr aktueller Score:</span> ${typeof finalScore === "number" ? finalScore.toFixed(2) : "-"}</div>
      </div>

      ${
        strengths.length
          ? `
        <div class="orbit-overlay-section">
          <h3>Stärken</h3>
          <ul>
            ${strengths.map(s => `<li>${s}</li>`).join("")}
          </ul>
        </div>
      `
          : ""
      }

      ${
        limitations.length
          ? `
        <div class="orbit-overlay-section">
          <h3>Limitierungen</h3>
          <ul>
            ${limitations.map(s => `<li>${s}</li>`).join("")}
          </ul>
        </div>
      `
          : ""
      }

      ${
        tool.meta?.fitNotes
          ? `
        <div class="orbit-overlay-section">
          <h3>Hinweis zur Passung</h3>
          <p>${tool.meta.fitNotes}</p>
        </div>
      `
          : ""
      }

      ${
        sensitiveIf.length
          ? `
        <div class="orbit-overlay-section">
          <h3>Besondere Sensitivitäten</h3>
          <ul>
            ${sensitiveIf
              .map(
                s =>
                  `<li><strong>${s.questionId ?? "Frage"}</strong>: ${s.note ?? ""}</li>`
              )
              .join("")}
          </ul>
        </div>
      `
          : ""
      }

      <div class="orbit-overlay-footer">
        ${
          tool.links?.website
            ? `<a href="${tool.links.website}" target="_blank" class="primary-btn" style="text-decoration:none;">
                 Website öffnen
               </a>`
            : ""
        }
        <button class="primary-btn orbit-overlay-close" id="orbit-overlay-close-bottom">
          Schliessen
        </button>
      </div>
    </div>
  `;

  root.classList.add("visible");

  root
    .querySelectorAll(".orbit-overlay-close, .orbit-overlay-backdrop")
    .forEach(el =>
      el.addEventListener("click", () => {
        root.classList.remove("visible");
      })
    );
}

// === Level-Auswahl als Karte ===

// Start der Umfrage über Button auf index.html
if (startEncryptionBtn) {
  startEncryptionBtn.addEventListener("click", startEncryptionSurvey);
}

function startEncryptionSurvey() {
  console.log("ORBIT: startEncryptionSurvey");
  currentTopic = "encryption";
  hardFail = false;
  scoreSum = 0;
  answeredCount = 0;
  sessionId = createSessionId();

  surveyContainer.classList.remove("hidden");
  renderLevelSelectCard();
}

// Karte zur Level-Auswahl
function renderLevelSelectCard() {
  orbitCard.innerHTML = `
    <div class="orbit-card-header">Thema · Verschlüsselungstool</div>
    <div class="orbit-card-question">
      Bitte wähle dein Level:
    </div>
    <div class="orbit-card-answers">
      <button class="primary-btn level-btn" data-level="1">
        Level 1 – Einsteiger
      </button>
      <button class="primary-btn level-btn" data-level="2">
        Level 2 – Fortgeschritten
      </button>
      <button class="primary-btn level-btn" data-level="3">
        Level 3 – Experte
      </button>
    </div>
    <div class="orbit-card-footer">
      <span>Session: ${sessionId}</span>
      <span>Score: 0.00 / 0</span>
    </div>
  `;

  orbitCard.querySelectorAll(".level-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const level = Number(btn.dataset.level);
      await startLevel(level);
    });
  });
}

// Level starten: Fragen für dieses Level laden
async function startLevel(level) {
  try {
    currentLevel = level;
    console.log(
      "ORBIT: lade",
      `data/${currentTopic}/level${currentLevel}/questions.json`
    );
    questions = await loadQuestions(currentTopic, currentLevel);
    questionMap = new Map();
    questions.forEach(q => questionMap.set(q.id, q));

    if (!questions.length) {
      orbitCard.innerHTML = `
        <div class="orbit-card-header">Fehler</div>
        <div class="orbit-card-question">
          Für dieses Level sind noch keine Fragen definiert.
        </div>
        <div class="orbit-card-answers">
          <button id="orbit-back-to-levels" class="primary-btn">
            Zur Level-Auswahl
          </button>
        </div>
      `;
      const backBtn = document.getElementById("orbit-back-to-levels");
      if (backBtn) {
        backBtn.addEventListener("click", renderLevelSelectCard);
      }
      return;
    }

    questionIndex = 0;
    renderQuestionCard(questions[0]);
  } catch (err) {
    console.error("ORBIT: Fehler beim Laden der Fragen", err);
    orbitCard.innerHTML = `
      <div class="orbit-card-header">Fehler</div>
      <div class="orbit-card-question">
        Fehler beim Laden der Fragen. Bitte prüfen Sie die JSON-Datei.
      </div>
      <div class="orbit-card-answers">
        <button id="orbit-back-to-levels" class="primary-btn">
          Zur Level-Auswahl
        </button>
      </div>
    `;
    const backBtn = document.getElementById("orbit-back-to-levels");
    if (backBtn) {
      backBtn.addEventListener("click", renderLevelSelectCard);
    }
  }
}

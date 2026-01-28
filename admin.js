// ORBIT Admin Prototype – visueller Editor für questions.json

const adminLoadButtons = document.querySelectorAll(".admin-load-btn");
const adminDetail = document.getElementById("admin-detail");
const adminTitle = document.getElementById("admin-title");
const adminJsonView = document.getElementById("admin-json-view");
const adminDownloadBtn = document.getElementById("admin-download-json");
const adminToggleRawBtn = document.getElementById("admin-toggle-raw");
const adminTextarea = document.getElementById("admin-textarea");

// Neuer Container für den Formular-Editor
let adminFormView = document.getElementById("admin-form-view");

let currentTopicAdmin = null;
let currentLevelAdmin = null;
let currentQuestions = []; // Array von Fragen (aus questions.json)
let rawMode = false;

async function adminLoadQuestions(topic, level) {
  const url = `data/${topic}/level${level}/questions.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Konnte Fragen nicht laden: ${res.statusText}`);
  }
  return await res.json();
}

function syncFromFormToData() {
  if (!adminFormView) return;

  const questionBlocks = adminFormView.querySelectorAll(".admin-question-block");
  const newQuestions = [];

  questionBlocks.forEach(block => {
    const idInput = block.querySelector(".admin-q-id");
    const textInput = block.querySelector(".admin-q-text");
    const isFollowUpCheckbox = block.querySelector(".admin-q-followup");

    const q = {
      id: idInput.value.trim(),
      text: textInput.value.trim(),
      answers: [],
    };
    if (isFollowUpCheckbox.checked) {
      q.isFollowUp = true;
    }

    const answerRows = block.querySelectorAll(".admin-answer-row");
    answerRows.forEach(row => {
      const labelInput = row.querySelector(".admin-a-label");
      const typeSelect = row.querySelector(".admin-a-type");
      const pointsInput = row.querySelector(".admin-a-points");
      const hardFailCheckbox = row.querySelector(".admin-a-hardfail");
      const followUpSelect = row.querySelector(".admin-a-followup");

      const ans = {
        value: typeSelect.value,
        label: labelInput.value.trim(),
        points: Number(pointsInput.value) || 0,
      };
      if (hardFailCheckbox.checked) {
        ans.isHardFail = true;
      }
      const followUpId = followUpSelect.value.trim();
      if (followUpId) {
        ans.triggersFollowUpQuestionId = followUpId;
      }
      q.answers.push(ans);
    });

    newQuestions.push(q);
  });

  currentQuestions = newQuestions;
}

function renderAdminForm() {
  if (!adminFormView) {
    adminFormView = document.createElement("div");
    adminFormView.id = "admin-form-view";
    adminJsonView.insertAdjacentElement("beforebegin", adminFormView);
  }

  adminFormView.innerHTML = "";

  const buttonBar = document.createElement("div");
  buttonBar.style.display = "flex";
  buttonBar.style.gap = "8px";
  buttonBar.style.marginBottom = "12px";

  const addQuestionBtn = document.createElement("button");
  addQuestionBtn.textContent = "Neue Frage hinzufügen";
  addQuestionBtn.className = "primary-btn";

  const saveQuestionsBtn = document.createElement("button");
  saveQuestionsBtn.textContent = "Speichern (questions.json)";
  saveQuestionsBtn.className = "primary-btn";

  addQuestionBtn.addEventListener("click", () => {
    // vor dem Hinzufügen aktuellen Stand syncen
    syncFromFormToData();
    const newId = `q${currentQuestions.length + 1}`;
    currentQuestions.push({
      id: newId,
      text: "Neue Frage",
      answers: [
        { value: "yes", label: "Ja", points: 3 },
        { value: "no", label: "Nein", points: 0 },
        { value: "dont_know", label: "Ich weiss es nicht", points: 1.5 },
      ],
    });
    renderAdminForm();
    renderAdminJson();
  });

  saveQuestionsBtn.addEventListener("click", () => {
    downloadCurrentQuestions();
  });

  buttonBar.appendChild(addQuestionBtn);
  buttonBar.appendChild(saveQuestionsBtn);
  adminFormView.appendChild(buttonBar);

  currentQuestions.forEach((q, qIndex) => {
    const block = document.createElement("div");
    block.className = "admin-question-block";
    block.style.marginBottom = "16px";
    block.style.padding = "10px";
    block.style.borderRadius = "12px";
    block.style.background = "#020617";
    block.style.border = "1px solid rgba(255,255,255,0.12)";

    const header = document.createElement("div");
    header.style.display = "flex";
    header.style.justifyContent = "space-between";
    header.style.alignItems = "center";
    header.style.marginBottom = "6px";

    header.innerHTML = `
      <div style="font-size:0.8rem; text-transform:uppercase; letter-spacing:0.12em; color:rgba(245,245,245,0.7);">
        Frage ${qIndex + 1}
      </div>
      <button class="primary-btn admin-q-delete" style="font-size:0.75rem; padding:4px 8px;">
        Frage löschen
      </button>
    `;
    block.appendChild(header);

    const idRow = document.createElement("div");
    idRow.style.display = "flex";
    idRow.style.gap = "8px";
    idRow.style.alignItems = "center";
    idRow.style.marginBottom = "6px";
    idRow.innerHTML = `
      <label style="font-size:0.75rem; color:rgba(245,245,245,0.8);">
        ID:
        <input type="text" class="admin-q-id" value="${q.id}" style="margin-left:4px; padding:2px 4px; font-size:0.8rem; width:120px;">
      </label>
      <label style="font-size:0.75rem; color:rgba(245,245,245,0.8);">
        Follow-up:
        <input type="checkbox" class="admin-q-followup" ${q.isFollowUp ? "checked" : ""}>
      </label>
    `;
    block.appendChild(idRow);

    const textInput = document.createElement("textarea");
    textInput.className = "admin-q-text";
    textInput.value = q.text || "";
    textInput.style.width = "100%";
    textInput.style.minHeight = "60px";
    textInput.style.fontSize = "0.85rem";
    textInput.style.marginBottom = "8px";
    textInput.style.padding = "4px 6px";
    block.appendChild(textInput);

    const answersHeader = document.createElement("div");
    answersHeader.textContent = "Antwortmöglichkeiten";
    answersHeader.style.fontSize = "0.8rem";
    answersHeader.style.margin = "6px 0";
    answersHeader.style.color = "rgba(245,245,245,0.8)";
    block.appendChild(answersHeader);

    const answersContainer = document.createElement("div");
    answersContainer.className = "admin-answers-container";
    answersContainer.style.display = "flex";
    answersContainer.style.flexDirection = "column";
    answersContainer.style.gap = "6px";

    const allQuestionIds = currentQuestions.map(qq => qq.id);

    (q.answers || []).forEach(ans => {
      const row = document.createElement("div");
      row.className = "admin-answer-row";
      row.style.display = "grid";
      row.style.gridTemplateColumns = "2fr 1fr 1fr 1fr auto";
      row.style.gap = "4px";
      row.style.alignItems = "center";

      row.innerHTML = `
        <input 
          type="text" 
          class="admin-a-label" 
          value="${ans.label || ""}" 
          placeholder="Label" 
          style="padding:2px 4px; font-size:0.8rem;"
        >
        <select class="admin-a-type" style="padding:2px 4px; font-size:0.8rem;">
          <option value="yes" ${ans.value === "yes" ? "selected" : ""}>Ja</option>
          <option value="no" ${ans.value === "no" ? "selected" : ""}>Nein</option>
          <option value="dont_know" ${ans.value === "dont_know" ? "selected" : ""}>Ich weiss es nicht</option>
        </select>
        <input 
          type="number" 
          step="0.5" 
          class="admin-a-points" 
          value="${typeof ans.points === "number" ? ans.points : 0}" 
          style="padding:2px 4px; font-size:0.8rem;"
        >
        <label style="font-size:0.75rem; display:flex; align-items:center; gap:4px;">
          HF
          <input type="checkbox" class="admin-a-hardfail" ${ans.isHardFail ? "checked" : ""}>
        </label>
        <select class="admin-a-followup" style="padding:2px 4px; font-size:0.8rem;">
          <option value="">kein Follow-up</option>
          ${allQuestionIds
            .map(
              id => `
            <option value="${id}" ${
              ans.triggersFollowUpQuestionId === id ? "selected" : ""
            }>${id}</option>`
            )
            .join("")}
        </select>
      `;

      answersContainer.appendChild(row);
    });

    block.appendChild(answersContainer);

    const addAnswerBtn = document.createElement("button");
    addAnswerBtn.textContent = "Antwort hinzufügen";
    addAnswerBtn.className = "primary-btn";
    addAnswerBtn.style.marginTop = "6px";
    addAnswerBtn.style.fontSize = "0.75rem";
    addAnswerBtn.style.padding = "4px 8px";

    addAnswerBtn.addEventListener("click", () => {
      syncFromFormToData();
      currentQuestions[qIndex].answers.push({
        value: "yes",
        label: "Neue Antwort",
        points: 0,
      });
      renderAdminForm();
      renderAdminJson();
    });

    block.appendChild(addAnswerBtn);

    // Frage löschen
    header.querySelector(".admin-q-delete").addEventListener("click", () => {
      syncFromFormToData();
      currentQuestions.splice(qIndex, 1);
      renderAdminForm();
      renderAdminJson();
    });

    adminFormView.appendChild(block);
  });
}

function renderAdminJson() {
  const pretty = JSON.stringify(currentQuestions, null, 2);
  adminJsonView.textContent = pretty;
  if (rawMode) {
    adminTextarea.value = pretty;
  }
}

function downloadCurrentQuestions() {
  syncFromFormToData();
  if (!currentQuestions || !currentTopicAdmin || !currentLevelAdmin) return;
  const blob = new Blob([JSON.stringify(currentQuestions, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `questions-${currentTopicAdmin}-level${currentLevelAdmin}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

adminLoadButtons.forEach(btn => {
  btn.addEventListener("click", async () => {
    try {
      currentTopicAdmin = btn.dataset.topic;
      currentLevelAdmin = Number(btn.dataset.level);
      const loaded = await adminLoadQuestions(currentTopicAdmin, currentLevelAdmin);
      currentQuestions = Array.isArray(loaded) ? loaded : [];

      adminTitle.textContent = `Thema: ${currentTopicAdmin} · Level ${currentLevelAdmin}`;
      rawMode = false;
      adminTextarea.style.display = "none";
      adminJsonView.style.display = "block";

      renderAdminForm();
      renderAdminJson();
      adminDetail.classList.remove("hidden");
    } catch (err) {
      console.error(err);
      alert("Fehler beim Laden des Fragen-JSON. Siehe Konsole.");
    }
  });
});

// JSON exportieren (Footer-Button)
if (adminDownloadBtn) {
  adminDownloadBtn.addEventListener("click", () => {
    downloadCurrentQuestions();
  });
}

// Raw-JSON / Textarea Umschalten
if (adminToggleRawBtn) {
  adminToggleRawBtn.addEventListener("click", () => {
    if (!currentQuestions) return;
    rawMode = !rawMode;
    if (rawMode) {
      adminTextarea.value = JSON.stringify(currentQuestions, null, 2);
      adminTextarea.style.display = "block";
      adminJsonView.style.display = "none";
      adminToggleRawBtn.textContent = "Readonly anzeigen";
    } else {
      try {
        const parsed = JSON.parse(adminTextarea.value);
        currentQuestions = Array.isArray(parsed) ? parsed : [];
        renderAdminForm();
        renderAdminJson();
        adminTextarea.style.display = "none";
        adminJsonView.style.display = "block";
        adminToggleRawBtn.textContent = "Editierbar machen (Textarea)";
      } catch (err) {
        alert("Ungültiges JSON im Textarea. Änderungen werden nicht übernommen.");
      }
    }
  });
};

// ------------------------------------------------------------
// Neuer Teil: Demo "Vergangene Sessions" aus data/sessions.json
// ------------------------------------------------------------

async function adminLoadSessions() {
  const res = await fetch("data/sessions.json");
  if (!res.ok) {
    throw new Error("Konnte sessions.json nicht laden");
  }
  return await res.json();
}

function renderSessions(sessions) {
  const list = document.getElementById("admin-session-list");
  if (!list) return;

  list.innerHTML = sessions
    .map((s, idx) => {
      const scoreText =
        s.score === null || s.score === undefined
          ? "–"
          : `${Number(s.score).toFixed(2)} / 3.00`;

      const scoreNum =
        s.score === null || s.score === undefined ? null : Number(s.score);

      const scoreClass =
        scoreNum === null
          ? "session-score-fail"
          : scoreNum >= 2.3
          ? "session-score-ok"
          : scoreNum >= 1.5
          ? "session-score-low"
          : "session-score-fail";

      return `
        <article class="topic-card" style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; gap:8px; align-items:baseline; margin-bottom:4px;">
            <div>
              <div style="font-size:0.8rem; color:rgba(148,163,184,0.9);">
                Session ${idx + 1} · ${s.datetime}
              </div>
              <div style="font-size:0.95rem; font-weight:600;">
                ${s.user} · ${s.topic} (Level ${s.level})
              </div>
            </div>
            <div style="text-align:right; font-size:0.85rem;">
              <div class="${scoreClass}">
                Score: ${scoreText}
              </div>
              <div style="margin-top:2px;">
                ${
                  s.hardFail
                    ? '<span class="session-hardfail-badge">Hard‑Fail ausgelöst</span>'
                    : '<span style="font-size:0.75rem; color:rgba(74,222,128,0.9);">Kein Hard‑Fail</span>'
                }
              </div>
            </div>
          </div>

          <button 
            class="primary-btn admin-session-more" 
            data-session-id="${s.id}"
            style="font-size:0.8rem; margin-top:4px;"
          >
            Mehr anzeigen
          </button>

          <div class="admin-session-answers hidden" id="answers-${s.id}" style="margin-top:8px; font-size:0.8rem;">
            <div style="margin-bottom:4px; color:rgba(148,163,184,0.9);">
              Beispielhafte Antworten in dieser Session:
            </div>
            <ul style="padding-left:16px;">
              ${
                s.answers && s.answers.length
                  ? s.answers
                      .map(a => {
                        const label =
                          a.value === "yes"
                            ? "Ja"
                            : a.value === "no"
                            ? "Nein"
                            : "Weiss nicht / Unsicher";
                        return `<li><strong>${a.questionId}</strong>: ${label}</li>`;
                      })
                      .join("")
                  : "<li>Keine Demo-Antworten hinterlegt.</li>"
              }
            </ul>
          </div>
        </article>
      `;
    })
    .join("");

  list.querySelectorAll(".admin-session-more").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-session-id");
      const block = document.getElementById(`answers-${id}`);
      if (!block) return;
      const isHidden = block.classList.contains("hidden");
      block.classList.toggle("hidden", !isHidden);
      btn.textContent = isHidden ? "Weniger anzeigen" : "Mehr anzeigen";
    });
  });
}

function setupSessionOverlay() {
  const overlay = document.getElementById("admin-session-overlay");
  const openBtn = document.getElementById("admin-show-sessions");
  if (!overlay || !openBtn) return;

  const closeEls = overlay.querySelectorAll(".admin-session-close, .orbit-overlay-backdrop");

  openBtn.addEventListener("click", async () => {
    try {
      const sessions = await adminLoadSessions();
      renderSessions(Array.isArray(sessions) ? sessions : []);
      overlay.classList.remove("hidden");
      overlay.classList.add("visible");
    } catch (e) {
      console.error(e);
      alert("Fehler beim Laden der Sessions (sessions.json).");
    }
  });

  closeEls.forEach(el =>
    el.addEventListener("click", () => {
      overlay.classList.add("hidden");
      overlay.classList.remove("visible");
    })
  );
}

document.addEventListener("DOMContentLoaded", () => {
  setupSessionOverlay();
});

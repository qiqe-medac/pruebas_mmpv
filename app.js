const $ = (id) => document.getElementById(id);
const screens = ["loginScreen", "examScreen", "finishScreen"];
let examData = null;
let student = "";
let index = 0;
let answers = [];
let selectedOption = null;
let invalidated = false;
let examFinished = false;
let pendingAdvance = false;
let lastResultPayload = null;

function showScreen(id) {
  screens.forEach(screen => $(screen).classList.toggle("hidden", screen !== id));
}

async function loadExam() {
  const response = await fetch("/api/exam", { cache: "no-store" });
  if (!response.ok) throw new Error("No se ha podido cargar el examen.");
  examData = await response.json();
  if (!examData.questions || !examData.questions.length) throw new Error("El examen no contiene preguntas.");
}

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("loginError").textContent = "";
  const name = $("studentName").value.trim();
  const code = $("accessCode").value.trim();
  if (!name || !code) return;
  try {
    if (!examData) await loadExam();
    if (code.toUpperCase() !== String(examData.exam.accessCode).toUpperCase()) {
      $("loginError").textContent = "El código de acceso no es correcto.";
      return;
    }
    student = name;
    index = 0;
    answers = [];
    examFinished = false;
    $("examTitle").textContent = examData.exam.title || "Examen";
    $("studentLabel").textContent = student;
    $("studentInitial").textContent = student.charAt(0).toUpperCase();
    showScreen("examScreen");
    renderQuestion();
  } catch (error) {
    $("loginError").textContent = error.message || "No se ha podido iniciar el examen.";
  }
});

function renderQuestion() {
  if (index >= examData.questions.length) return finishExam();
  const q = examData.questions[index];
  selectedOption = null;
  invalidated = false;
  pendingAdvance = false;
  $("questionCounter").textContent = `Pregunta ${index + 1} de ${examData.questions.length}`;
  const percent = Math.round(((index + 1) / examData.questions.length) * 100);
  $("progressPercent").textContent = `${percent}%`;
  $("progressBar").style.width = `${percent}%`;
  $("questionType").textContent = q.type === "written" ? "RESPUESTA ESCRITA" : "TIPO TEST";
  $("questionStatement").textContent = q.statement || "";
  const image = $("questionImage");
  if (q.image) {
    image.src = q.image;
    image.alt = "Imagen asociada a la pregunta";
    image.classList.remove("hidden");
  } else {
    image.removeAttribute("src");
    image.classList.add("hidden");
  }

  const options = $("testOptions");
  options.innerHTML = "";
  $("writtenAnswer").classList.toggle("hidden", q.type !== "written");
  options.classList.toggle("hidden", q.type === "written");
  $("answerText").value = "";
  $("answerText").placeholder = q.placeholder || "Escribe aquí tu respuesta...";

  if (q.type === "test") {
    (q.options || []).forEach((option, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option";
      button.innerHTML = `<span class="option-letter">${String.fromCharCode(65 + i)}</span><span></span>`;
      button.querySelector("span:last-child").textContent = option;
      button.addEventListener("click", () => {
        selectedOption = i;
        options.querySelectorAll(".option").forEach((el, n) => el.classList.toggle("selected", n === i));
      });
      options.appendChild(button);
    });
  }
  $("nextButton").textContent = index === examData.questions.length - 1 ? "Finalizar examen ✓" : "Siguiente pregunta →";
}

function saveCurrentAnswer(wasInvalidated = false) {
  const q = examData.questions[index];
  const answer = {
    questionId: q.id,
    questionNumber: index + 1,
    type: q.type,
    invalidated: wasInvalidated,
    answer: wasInvalidated ? null : (q.type === "test" ? selectedOption : $("answerText").value.trim())
  };
  answers.push(answer);
}

function advanceQuestion() {
  if (examFinished || pendingAdvance) return;
  pendingAdvance = true;
  saveCurrentAnswer(false);
  index++;
  renderQuestion();
}

$("nextButton").addEventListener("click", advanceQuestion);

function handleFocusLoss() {
  if (examFinished || $("examScreen").classList.contains("hidden") || pendingAdvance) return;
  pendingAdvance = true;
  invalidated = true;
  saveCurrentAnswer(true);
  index++;
  $("warningModal").classList.remove("hidden");
}

function continueAfterWarning() {
  $("warningModal").classList.add("hidden");
  if (index >= examData.questions.length) finishExam();
  else renderQuestion();
}
$("warningContinue").addEventListener("click", continueAfterWarning);

// Se escuchan ambos eventos: visibilitychange cubre el cambio de pestaña y blur,
// por ejemplo, el cambio a otra ventana. La protección evita duplicar anulaciones.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") handleFocusLoss();
});
window.addEventListener("blur", handleFocusLoss);

function renderAnswerReview() {
  const list = $("answerReviewList");
  list.textContent = "";

  examData.questions.forEach((question, questionIndex) => {
    const answer = answers.find(item => item.questionId === question.id);
    const item = document.createElement("article");
    item.className = "review-item";

    const heading = document.createElement("div");
    heading.className = "review-heading";

    const number = document.createElement("span");
    number.className = "review-number";
    number.textContent = `${questionIndex + 1}`;
    heading.appendChild(number);

    const statement = document.createElement("h3");
    statement.textContent = question.statement || "Pregunta sin enunciado";
    heading.appendChild(statement);

    if (answer && answer.invalidated) {
      const invalidBadge = document.createElement("span");
      invalidBadge.className = "review-status invalid";
      invalidBadge.textContent = "Anulada";
      heading.appendChild(invalidBadge);
    } else if (question.type === "test") {
      const hasAnswer = answer && answer.answer !== null && answer.answer !== "";
      const isCorrect = hasAnswer && answer.answer === question.correct;
      const status = document.createElement("span");
      status.className = `review-status ${hasAnswer ? (isCorrect ? "correct" : "incorrect") : "unanswered"}`;
      status.textContent = hasAnswer ? (isCorrect ? "Correcta" : "Incorrecta") : "Sin responder";
      heading.appendChild(status);
    } else {
      const hasAnswer = answer && typeof answer.answer === "string" && answer.answer.trim() !== "";
      const writtenStatus = document.createElement("span");
      writtenStatus.className = `review-status ${hasAnswer ? "pending" : "unanswered"}`;
      writtenStatus.textContent = hasAnswer ? "Pendiente de corrección" : "Sin responder";
      heading.appendChild(writtenStatus);
    }

    item.appendChild(heading);

    if (question.type === "test") {
      const options = document.createElement("div");
      options.className = "review-options";

      (question.options || []).forEach((optionText, optionIndex) => {
        const option = document.createElement("div");
        const isCorrect = optionIndex === question.correct;
        const wasAnswered = answer && answer.answer === optionIndex;
        option.className = "review-option";
        if (isCorrect) option.classList.add("review-option-correct");
        if (wasAnswered && !isCorrect) option.classList.add("review-option-selected");

        const letter = document.createElement("span");
        letter.className = "review-letter";
        letter.textContent = String.fromCharCode(65 + optionIndex);

        const text = document.createElement("span");
        text.className = "review-option-text";
        text.textContent = optionText;

        const labels = document.createElement("span");
        labels.className = "review-labels";
        if (isCorrect) labels.textContent = "Correcta";
        if (wasAnswered) {
          labels.textContent = isCorrect ? "Tu respuesta · Correcta" : "Tu respuesta";
        }

        option.append(letter, text, labels);
        options.appendChild(option);
      });

      item.appendChild(options);
    } else {
      const written = document.createElement("div");
      written.className = "review-written";

      const label = document.createElement("span");
      label.textContent = "Tu respuesta:";

      const response = document.createElement("p");
      if (answer && answer.invalidated) {
        response.textContent = "La pregunta fue anulada.";
      } else if (answer && typeof answer.answer === "string" && answer.answer.trim()) {
        response.textContent = answer.answer;
      } else {
        response.textContent = "No se respondió.";
      }

      written.append(label, response);

      const modelAnswer = question.modelAnswer || question.model_answer || question.answerModel;
      if (modelAnswer) {
        const modelLabel = document.createElement("span");
        modelLabel.textContent = "Respuesta modelo:";
        const model = document.createElement("p");
        model.textContent = modelAnswer;
        written.append(modelLabel, model);
      } else {
        const manualLabel = document.createElement("span");
        manualLabel.textContent = "Esta pregunta requiere corrección manual.";
        written.append(manualLabel);
      }
      item.appendChild(written);
    }

    list.appendChild(item);
  });
}

async function finishExam() {
  if (examFinished) return;
  examFinished = true;
  showScreen("finishScreen");
  renderAnswerReview();
  const invalidCount = answers.filter(a => a.invalidated).length;
  const answeredCount = answers.filter(a =>
    !a.invalidated &&
    ((a.type === "test" && Number.isInteger(a.answer)) ||
      (a.type === "written" && typeof a.answer === "string" && a.answer.trim() !== ""))
  ).length;
  const testAnswers = answers.filter(a => a.type === "test" && !a.invalidated);
  let correct = 0;
  testAnswers.forEach(a => {
    const q = examData.questions.find(item => item.id === a.questionId);
    if (q && a.answer === q.correct) correct++;
  });
  const scorePercent = testAnswers.length ? Math.round((correct / testAnswers.length) * 100) : null;
  $("studentSummary").textContent = student;
  $("examSummary").textContent = examData.exam.title || "Examen";
  $("totalCount").textContent = examData.questions.length;
  $("answeredCount").textContent = answeredCount;
  $("invalidCount").textContent = invalidCount;
  $("correctCount").textContent = `${correct}/${testAnswers.length}`;
  $("scoreValue").textContent = scorePercent === null
    ? "Pendiente de corrección"
    : `${scorePercent}% (${correct}/${testAnswers.length})`;
  $("finishMessage").textContent = `${student}, el examen ha finalizado.`;
  $("saveStatus").textContent = "Guardando resultados en este equipo...";
  $("retrySave").classList.add("hidden");
  const deliveryId = (window.crypto && typeof window.crypto.randomUUID === "function")
    ? window.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  const payload = {
    deliveryId,
    exam: examData.exam.title || "Examen",
    student,
    startedAt: window.examStartedAt || new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    totalQuestions: examData.questions.length,
    answeredCount,
    invalidCount,
    correctTestAnswers: correct,
    testQuestionsCount: testAnswers.length,
    testScorePercent: scorePercent,
    answers
  };
  lastResultPayload = payload;
  await saveResult(payload);
}

async function saveResult(payload) {
  $("saveStatus").textContent = "Guardando resultados...";
  $("retrySave").classList.add("hidden");
  try {
    const response = await fetch("/api/results", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error("Error al guardar");
    const result = await response.json().catch(() => ({}));
    $("saveStatus").textContent = result.savedIn === "blob"
      ? "✓ Resultados guardados correctamente en Vercel Blob privado."
      : "✓ Resultados guardados correctamente en el servidor local.";
  } catch {
    $("saveStatus").textContent = "No se han podido guardar los resultados. La revisión sigue disponible.";
    $("retrySave").classList.remove("hidden");
  }
}

$("retrySave").addEventListener("click", () => {
  if (lastResultPayload) saveResult(lastResultPayload);
});

// Registrar el momento de inicio cuando se valida el código.
const originalRenderQuestion = renderQuestion;
const loginForm = $("loginForm");
loginForm.addEventListener("submit", () => { window.examStartedAt = new Date().toISOString(); });
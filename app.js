(() => {
  "use strict";

  const BANK = window.QUESTION_BANK;
  const chapterById = {
    "q-001": "第一章", "q-002": "第一章", "e-001": "第一章",
    "q-003": "第二章", "e-002": "第二章", "e-003": "第二章", "e-004": "第二章",
    "q-004": "第三章", "q-005": "第三章", "q-006": "第三章", "q-007": "第三章",
    "q-008": "第四章", "q-009": "第四章", "q-010": "第四章",
    "q-011": "第五章", "q-012": "第五章",
  };
  const supplements = [
    {
      id: "intro-01", stem: "马克思主义产生的社会历史条件和思想理论来源是什么？",
      referenceAnswer: {
        keyPoints: ["经济社会根源是资本主义的发展及其基本矛盾的激化。", "阶级基础是无产阶级作为独立的政治力量登上历史舞台。", "直接理论来源是德国古典哲学、英国古典政治经济学和英法两国的空想社会主义。"],
        paragraphs: ["工业革命推动了生产社会化，生产资料却由资本家私人占有。经济危机和工人运动使这一矛盾日益显露。工人阶级的斗争需要科学理论指导，马克思、恩格斯在参与实践的同时批判地继承了前人的思想成果，创立了马克思主义。"],
        keywords: ["资本主义基本矛盾", "工人运动", "三大理论来源"],
      },
    },
    {
      id: "intro-02", stem: "马克思主义有哪些鲜明特征？这些特征如何体现科学性与革命性的统一？",
      referenceAnswer: {
        keyPoints: ["科学性体现在揭示自然、社会和人类思维发展的一般规律。", "人民性体现在始终站在人民的立场上，致力于人的解放。", "实践性体现在从实践中来，又指导人们改造世界。", "发展性体现在随时代、实践和科学的发展不断丰富自身。"],
        paragraphs: ["以研究资本主义为例，马克思通过揭示剩余价值的来源，说明了资本主义剥削的秘密，也为无产阶级改变自身处境提供了理论依据。科学认识为变革社会提供依据，变革社会的实践又检验和发展理论。"],
        keywords: ["科学性", "人民性", "实践性", "发展性"],
      },
    },
  ];
  const QUESTIONS = (BANK?.questions || []).map(q => chapterById[q.id] ? { ...q, chapter: chapterById[q.id] } : q);
  if (QUESTIONS.length) supplements.forEach(q => QUESTIONS.push({
    ...q, type: "short", chapter: "导论", supplemental: true, order: QUESTIONS.length + 1,
  }));
  const isSubjective = q => ["short", "essay"].includes(q.type);
  const QUESTION_MAP = new Map(QUESTIONS.map(question => [question.id, question]));
  const STORAGE_KEY = "zhima-quiz-state-v1";
  const TYPE = {
    single: { label: "单选题", short: "单选", color: "indigo" },
    multiple: { label: "多选题", short: "多选", color: "cinnabar" },
    short: { label: "简答题", short: "简答", color: "green" },
    essay: { label: "分析论述题", short: "论述", color: "amber" },
  };
  const ROUTE_NAMES = {
    home: "学习首页", practice: "自由练习", exam: "模拟考试",
    review: "错题与收藏", history: "学习记录", quiz: "专注答题", result: "学习报告",
  };
  const typeGroup = value => value === "subjective" ? ["short", "essay"] : [value];
  const DEFAULT_SETUP = { types: [], chapter: "all", scope: "all", order: "sequential", count: "20" };

  let state = loadState();
  let ui = {
    route: "home",
    setup: { ...DEFAULT_SETUP },
    reviewTab: "wrong",
    resultSessionId: null,
    quizSessionId: null,
    saveTimer: null,
  };

  const app = document.getElementById("app");
  const modalRoot = document.getElementById("modal-root");
  const pageContext = document.getElementById("page-context");

  function icon(name, className = "") {
    return `<svg class="${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>'"]/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
    })[character]);
  }

  function defaultState() {
    return {
      version: 1,
      showAnswers: false,
      favorites: [],
      attempts: [],
      sessions: [],
      activeSessionId: null,
      progress: {},
      selfReviews: {},
    };
  }

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!parsed || typeof parsed !== "object") return defaultState();
      const clean = { ...defaultState(), ...parsed };
      clean.favorites = Array.isArray(clean.favorites) ? clean.favorites.filter(id => QUESTION_MAP.has(id)) : [];
      clean.attempts = Array.isArray(clean.attempts) ? clean.attempts.filter(item => QUESTION_MAP.has(item.questionId)) : [];
      clean.sessions = Array.isArray(clean.sessions) ? clean.sessions.filter(item => Array.isArray(item.questionIds)) : [];
      clean.progress = clean.progress && typeof clean.progress === "object" ? clean.progress : {};
      clean.selfReviews = clean.selfReviews && typeof clean.selfReviews === "object" ? clean.selfReviews : {};
      if (!clean.sessions.some(session => session.id === clean.activeSessionId)) clean.activeSessionId = null;
      return clean;
    } catch (error) {
      return defaultState();
    }
  }

  function saveState(immediate = true) {
    const write = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        const indicator = document.querySelector(".save-indicator");
        if (indicator) indicator.innerHTML = "<span></span>已自动保存";
      } catch (error) {
        const indicator = document.querySelector(".save-indicator");
        if (indicator) indicator.textContent = "本次记录暂存于页面";
      }
    };
    if (immediate) {
      clearTimeout(ui.saveTimer);
      write();
    } else {
      clearTimeout(ui.saveTimer);
      ui.saveTimer = setTimeout(write, 250);
    }
  }

  function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  function formatDate(timestamp, includeTime = false) {
    if (!timestamp) return "—";
    const date = new Date(timestamp);
    return new Intl.DateTimeFormat("zh-CN", includeTime
      ? { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }
      : { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }

  function formatDuration(seconds) {
    const safe = Math.max(0, Math.round(seconds || 0));
    if (safe < 60) return `${safe} 秒`;
    if (safe < 3600) return `${Math.floor(safe / 60)} 分钟`;
    return `${Math.floor(safe / 3600)} 小时 ${Math.floor((safe % 3600) / 60)} 分`;
  }

  function getActiveSession() {
    return state.sessions.find(session => session.id === state.activeSessionId && !session.completed) || null;
  }

  function getSession(id) {
    return state.sessions.find(session => session.id === id) || null;
  }

  function currentQuizSession() {
    if (ui.quizSessionId) return getSession(ui.quizSessionId);
    return getActiveSession() || getSession(ui.resultSessionId);
  }

  function getProgress(questionId) {
    return state.progress[questionId] || { wrongCount: 0, correctStreak: 0, attempts: 0, lastCorrect: null };
  }

  function getAnsweredIds() {
    return new Set(state.attempts.map(attempt => attempt.questionId));
  }

  function getWrongIds() {
    const ids = QUESTIONS.filter(question => {
      if (question.type === "single" || question.type === "multiple") {
        const progress = getProgress(question.id);
        return progress.wrongCount > 0 && progress.correctStreak < 2;
      }
      return state.selfReviews[question.id] === "review";
    }).map(question => question.id);
    return ids;
  }

  function getMasteredIds() {
    return QUESTIONS.filter(question => {
      if (question.type === "single" || question.type === "multiple") return getProgress(question.id).correctStreak >= 2;
      return state.selfReviews[question.id] === "mastered";
    }).map(question => question.id);
  }

  function getAccuracy() {
    const objective = state.attempts.filter(attempt => attempt.correct !== null);
    if (!objective.length) return null;
    return Math.round(objective.filter(attempt => attempt.correct).length / objective.length * 100);
  }

  function updateProgress(question, correct) {
    if (correct === null) return;
    const previous = getProgress(question.id);
    const next = {
      wrongCount: previous.wrongCount + (correct ? 0 : 1),
      correctStreak: correct ? previous.correctStreak + 1 : 0,
      attempts: previous.attempts + 1,
      lastCorrect: correct,
      lastAnsweredAt: Date.now(),
    };
    state.progress[question.id] = next;
  }

  function recordAttempt(session, question, answer, correct) {
    const now = Date.now();
    state.attempts.push({
      id: `${session.id}-${question.id}-${now}`,
      sessionId: session.id,
      questionId: question.id,
      answer: Array.isArray(answer) ? [...answer] : answer,
      correct,
      mode: session.mode,
      timestamp: now,
      duration: Math.max(1, Math.round((now - (session.questionStartAt || now)) / 1000)),
    });
    if (state.attempts.length > 10000) state.attempts = state.attempts.slice(-10000);
    updateProgress(question, correct);
  }

  function createSession(mode, questionIds, config = {}) {
    const now = Date.now();
    const session = {
      id: `${mode}-${now}-${Math.random().toString(36).slice(2, 7)}`,
      mode,
      questionIds,
      config,
      answers: {},
      revealed: {},
      currentIndex: 0,
      startedAt: now,
      questionStartAt: now,
      completed: false,
      completedAt: null,
      durationSeconds: mode === "exam" ? BANK.meta.exam.durationMinutes * 60 : null,
    };
    state.sessions.unshift(session);
    state.sessions = state.sessions.slice(0, 80);
    state.activeSessionId = session.id;
    saveState();
    return session;
  }

  function startPractice(questionIds, config = {}) {
    if (!questionIds.length) {
      showToast("当前条件下没有可练习的题目");
      return;
    }
    const session = createSession("practice", questionIds, config);
    ui.quizSessionId = null;
    ui.route = "quiz";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return session;
  }

  function startConfiguredPractice() {
    let questions = filterSetupQuestions();
    if (ui.setup.order === "random") questions = shuffle(questions);
    if (ui.setup.count !== "all") {
      const limit = Number(ui.setup.count);
      // Reserve a place for each available type before filling the remaining slots.
      const first = new Map();
      for (const q of questions) if (!first.has(q.type)) first.set(q.type, q);
      const chosen = new Set(first.values());
      for (const q of questions) {
        if (chosen.size >= limit) break;
        chosen.add(q);
      }
      questions = questions.filter(q => chosen.has(q));
    }
    startPractice(questions.map(question => question.id), { ...ui.setup });
  }

  function startQuickPractice() {
    const answered = getAnsweredIds();
    const unseen = QUESTIONS.filter(question => !answered.has(question.id));
    const pool = unseen.length >= 20 ? unseen : QUESTIONS;
    startPractice(shuffle(pool).slice(0, 20).map(question => question.id), { title: "随机快练 · 20 题", order: "random" });
  }

  function chapterPool(chapter, subjective) {
    return QUESTIONS.filter(q => (chapter === "all" || q.chapter === chapter) && isSubjective(q) === subjective);
  }

  function startChapterPractice(chapter, subjective) {
    const questions = chapterPool(chapter, subjective);
    const title = (chapter === "all" ? "全部" : chapter) + (subjective ? " · 大题背诵" : " · 单选练习");
    startPractice(questions.map(q => q.id), { title, chapter, recite: subjective, order: "sequential" });

  }

  function drawExam() {
    const exam = BANK.meta.exam;
    const pick = (type, count) => shuffle(QUESTIONS.filter(question => !question.supplemental && question.type === type)).slice(0, count);
    const groups = [
      pick("single", exam.singleCount),
      pick("multiple", exam.multipleCount),
      pick("short", exam.shortCount),
      pick("essay", exam.essayCount),
    ];
    return groups.flat();
  }

  // Render one page at a time using the device's Chinese fonts.
  function examPages(questions) {
    const canvas = document.createElement("canvas");
    canvas.width = 1190;
    canvas.height = 1684;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    ctx.textBaseline = "top";
    const pages = [];
    const exam = BANK.meta.exam;
    const ink = "#1e2939";
    const accent = "#894431";
    const font = (size, weight = 400) => {
      ctx.font = `${weight} ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    };
    function text(str, x, y, size = 11, weight = 400, color = ink) {
      font(size, weight);
      ctx.fillStyle = color;
      ctx.fillText(str, x, y);
    }
    function line(y, color = "#a9b0b8") {
      ctx.fillStyle = color;
      ctx.fillRect(44, y, 507, 0.55);
    }
    function wrap(str, width, weight) {
      font(11, weight);
      const rows = [];
      let row = "";
      for (const char of str.replace(/\s+/g, " ").trim()) {
        if (ctx.measureText(row + char).width > width && !"，。、；：！？）》”".includes(char)) {
          rows.push(row);
          row = "";
        }
        row += char;
      }
      return [...rows, row];
    }
    let y;
    function finishPage() {
      const data = canvas.toDataURL("image/jpeg", 0.94);
      if (!data.startsWith("data:image/jpeg")) throw new Error("JPEG unavailable");
      const binary = atob(data.split(",")[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      pages.push(bytes);
    }
    function newPage() {
      if (y !== undefined) finishPage();
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 595, 842);
      text("知马   /   马克思主义基本原理", 44, 29, 9, 600, accent);
      text("模拟考试", 514, 29, 9);
      line(47, ink);
      line(795);
      text("姓名  ________________      学号  __________________", 44, 805, 9);
      text(`第 ${pages.length + 1} 页`, 520, 805, 9);
      y = 62;
      if (!pages.length) {
        text("马克思主义基本原理模拟试卷", 44, y, 20, 600);
        const score = questions.reduce((sum, q) => sum + exam[q.type + "Score"], 0);
        text(`共 ${questions.length} 题      满分 ${score} 分      考试时间 ${exam.durationMinutes} 分钟`, 44, y + 34);
        text("得分  __________", 464, y + 34);
        y += 66;
      }
    }
    const titles = { single: "一、单选题", multiple: "二、多选题", short: "三、简答题", essay: "四、分析论述题" };
    newPage();
    questions.forEach((q, index) => {
      const first = questions[index - 1]?.type !== q.type;
      const stem = wrap(q.stem, 464, 500);
      const choices = isSubjective(q) ? [] : q.options.map(o => wrap(o.label + ".  " + o.text, 462, 400));
      const height = (first ? 32 : 0) + stem.length * 17 + choices.flat().length * 16 + 17;
      if ((isSubjective(q) && first) || y + height > 785 || (q.type === "short" && y + 224 > 785)) newPage();
      if (first) {
        text(titles[q.type], 44, y, 14, 600, accent);
        const rule = q.type === "multiple" ? "    少选或多选均不得分" : q.type === "essay" ? "    约 600 字" : "";
        text(`共 ${exam[q.type + "Count"]} 题，每题 ${exam[q.type + "Score"]} 分${rule}`, 170, y + 2, 10);
        y += 32;
      }
      const top = y;
      text((index + 1) + ".", 44, y, 11, 600);
      for (const row of stem) {
        text(row, 68, y, 11, 500);
        y += 17;
      }
      if (isSubjective(q)) {
        const end = q.type === "essay" ? 784 : top + 222;
        for (let baseline = y + 22; baseline < end - 6; baseline += 24) line(baseline);
        y = end + 2;
      } else {
        y += 4;
        for (const row of choices.flat()) {
          text(row, 76, y);
          y += 16;
        }
        y += 13;
      }
    });
    finishPage();
    canvas.width = 0;
    return pages;
  }

  // A4 PDF with a single JPEG image per page. Offsets are byte counts.
  function examPdf(pages) {
    const parts = [];
    const offsets = [0];
    let position = 0;
    function write(data) {
      parts.push(data);
      position += data.length; // All PDF syntax below is ASCII.
    }
    function object(body, bytes) {
      offsets.push(position);
      write(`${offsets.length - 1} 0 obj\n${body}\n`);
      if (bytes) {
        write("stream\n");
        write(bytes);
        write("\nendstream\n");
      }
      write("endobj\n");
    }
    write("%PDF-1.4\n");
    object("<< /Type /Catalog /Pages 2 0 R >>");
    const kids = pages.map((_, i) => (3 + 3 * i) + " 0 R").join(" ");
    object(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
    pages.forEach((bytes, i) => {
      const id = 3 + i * 3;
      object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Paper ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
      const draw = "q 595 0 0 842 0 0 cm /Paper Do Q";
      object(`<< /Length ${draw.length} >>`, draw);
      object(`<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, bytes);
    });
    const xref = position;
    write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (const offset of offsets.slice(1)) write(String(offset).padStart(10, "0") + " 00000 n \n");
    write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }

  const examFilename = "马克思主义基本原理模拟试卷.pdf";
  let paper = null;

  function clearPaper() {
    if (paper?.url) URL.revokeObjectURL(paper.url);
    paper = null;
  }

  function exportExam() {
    const panel = document.getElementById("export-result");
    const active = getActiveSession();
    clearPaper();
    const questions = active?.mode === "exam" ? active.questionIds.map(id => QUESTION_MAP.get(id)) : drawExam();
    paper = { questions };
    try {
      paper.blob = examPdf(examPages(questions));
      paper.url = URL.createObjectURL(paper.blob);
    } catch (error) {
      console.error("PDF generation", error);
    }
    panel.hidden = false;
    panel.innerHTML = `
      <strong role="status">${paper.url ? "试卷已生成。未看到下载？可用下方方式保存。" : "无法直接下载，请点击打印并选择“另存为 PDF”。"}</strong>
      <div>
        ${paper.url ? `<a class="secondary-button" href="${paper.url}" download="${examFilename}">重新下载</a>
          <a class="secondary-button" href="${paper.url}" target="_blank" rel="noopener">打开 PDF</a>` : ""}
        ${paper.blob && typeof window.showSaveFilePicker === "function" ? '<button class="primary-button" data-action="save-paper">另存为…</button>' : ""}
        <button class="secondary-button" data-action="print-paper">打印为 PDF</button>
      </div>`;
    try {
      panel.querySelector("a[download]")?.click();
    } catch (error) {
      console.error("PDF download", error);
      panel.querySelector("strong").textContent = "下载受阻，请打开 PDF 保存或选择打印为 PDF。";
    }
  }

  async function savePaper() {
    if (!paper?.blob) return;
    const blob = paper.blob;
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: examFilename,
        types: [{ description: "PDF", accept: { "application/pdf": [".pdf"] } }],
      });
      const stream = await handle.createWritable();
      await stream.write(blob);
      await stream.close();
      showToast("试卷已保存");
    } catch (error) {
      if (error.name !== "AbortError") showToast("未能写入文件，请选择打印为 PDF");
    }
  }

  // Keep printing independent of canvas, Blob URLs and automatic downloads.
  function printPaper() {
    if (!paper) return;
    const exam = BANK.meta.exam;
    const sheet = document.createElement("article");
    sheet.id = "print-paper";
    sheet.innerHTML = `<h1>马克思主义基本原理模拟试卷</h1>
      <p>考试时间 ${exam.durationMinutes} 分钟　满分 100 分　姓名 __________　学号 __________</p>
      ${paper.questions.map((q, i, list) => {
        const first = list[i - 1]?.type !== q.type;
        return `<section class="${q.type}">
          ${first ? `<h2>${TYPE[q.type].label}　每题 ${exam[q.type + "Score"]} 分${q.type === "multiple" ? "（少选或多选均不得分）" : ""}</h2>` : ""}
          <strong>${i + 1}. ${escapeHTML(q.stem)}</strong>
          ${isSubjective(q) ? "<div></div>".repeat(q.type === "essay" ? 24 : 7)
            : q.options.map(o => `<p>${escapeHTML(o.label)}. ${escapeHTML(o.text)}</p>`).join("")}
        </section>`;
      }).join("")}`;
    document.body.append(sheet);
    const previous = document.title;
    document.title = examFilename.slice(0, -4);
    try {
      window.print();
    } finally {
      sheet.remove();
      document.title = previous;
    }
  }

  function startExam() {
    const session = createSession("exam", drawExam().map(question => question.id), { title: "全真模拟考试" });
    ui.quizSessionId = null;
    ui.route = "quiz";
    closeModal();
    render();
    window.scrollTo({ top: 0 });
  }

  function filterSetupQuestions() {
    const wrong = new Set(getWrongIds());
    const favorites = new Set(state.favorites);
    const answered = getAnsweredIds();
    return QUESTIONS.filter(question => {
      const typeMatch = !ui.setup.types.length || ui.setup.types.includes(question.type);

      const chapterMatch = ui.setup.chapter === "all" || question.chapter === ui.setup.chapter;
      let scopeMatch = true;
      if (ui.setup.scope === "unseen") scopeMatch = !answered.has(question.id);
      if (ui.setup.scope === "wrong") scopeMatch = wrong.has(question.id);
      if (ui.setup.scope === "favorites") scopeMatch = favorites.has(question.id);
      return typeMatch && chapterMatch && scopeMatch;
    });
  }

  function isAnswered(session, questionId) {
    if (session.recited?.[questionId]) return true;
    const answer = session.answers[questionId];
    return Array.isArray(answer) ? answer.length > 0 : typeof answer === "string" && answer.trim().length > 0;
  }

  function isCorrect(question, answer) {
    if (!Array.isArray(answer)) return false;
    const selected = [...answer].sort();
    const correct = [...question.answer].sort();
    return selected.length === correct.length && selected.every((value, index) => value === correct[index]);
  }

  function sessionStats(session) {
    const questions = session.questionIds.map(id => QUESTION_MAP.get(id)).filter(Boolean);
    const objective = questions.filter(question => ["single", "multiple"].includes(question.type));
    const subjective = questions.filter(question => ["short", "essay"].includes(question.type));
    const correct = objective.filter(question => isCorrect(question, session.answers[question.id])).length;
    const answered = questions.filter(question => isAnswered(session, question.id)).length;
    const singleCorrect = objective.filter(question => question.type === "single" && isCorrect(question, session.answers[question.id])).length;
    const multipleCorrect = objective.filter(question => question.type === "multiple" && isCorrect(question, session.answers[question.id])).length;
    const score = singleCorrect * BANK.meta.exam.singleScore + multipleCorrect * BANK.meta.exam.multipleScore;
    const subjectiveAnswered = subjective.filter(question => isAnswered(session, question.id)).length;
    const endedAt = session.completedAt || Date.now();
    return {
      total: questions.length,
      answered,
      correct,
      incorrect: objective.length - correct,
      objectiveTotal: objective.length,
      subjectiveTotal: subjective.length,
      subjectiveAnswered,
      score,
      accuracy: objective.length ? Math.round(correct / objective.length * 100) : 0,
      elapsed: Math.max(0, Math.round((endedAt - session.startedAt) / 1000)),
    };
  }

  function navigate(route) {
    ui.route = route;
    if (route !== "quiz") ui.quizSessionId = null;
    closeModal();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render() {
    clearPaper();
    updateNavigation();
    pageContext.textContent = ROUTE_NAMES[ui.route] || "知马研习";
    document.title = `${ROUTE_NAMES[ui.route] || "刷题"} · 知马`;
    const routes = {
      home: renderHome,
      practice: renderPracticeSetup,
      exam: renderExamSetup,
      review: renderReview,
      history: renderHistory,
      quiz: renderQuiz,
      result: renderResult,
    };
    app.innerHTML = (routes[ui.route] || renderHome)();
    app.focus({ preventScroll: true });
    updateReviewBadge();
  }

  function updateNavigation() {
    const navRoute = ui.route === "quiz" || ui.route === "result"
      ? (getActiveSession()?.mode || getSession(ui.resultSessionId)?.mode || "practice")
      : ui.route;
    document.querySelectorAll("[data-route]").forEach(button => {
      if (button.classList.contains("nav-item") || button.closest(".mobile-nav")) {
        button.classList.toggle("active", button.dataset.route === navRoute);
      }
    });
  }

  function updateReviewBadge() {
    const count = getWrongIds().length;
    const badge = document.getElementById("review-nav-count");
    badge.hidden = count === 0;
    badge.textContent = count;
  }

  function renderHome() {
    const answered = getAnsweredIds();
    const accuracy = getAccuracy();
    const wrongCount = getWrongIds().length;
    const active = getActiveSession();
    const progress = Math.round(answered.size / QUESTIONS.length * 100);
    const chapters = [...new Set(QUESTIONS.filter(question => question.type === "single").map(question => question.chapter))];
    const activeQuestion = active ? QUESTION_MAP.get(active.questionIds[active.currentIndex]) : null;

    return `
      <section class="home-hero">
        <div class="hero-copy">
          <h1>马克思主义基本原理</h1>

          <div class="hero-actions">
            <button class="primary-button accent" data-action="quick-start">随机快练 20 题 ${icon("arrow")}</button>
            <button class="secondary-button" data-route="exam">${icon("exam")} 进入模拟考</button>
          </div>
        </div>
        <div class="hero-art">
          <div class="orbit" style="--progress:${progress}">
            <div class="orbit-content"><strong>${progress}<small>%</small></strong><span>学习进度</span></div>
          </div>
        </div>
      </section>

      <section class="stats-grid">
        ${statCard("题库总量", QUESTIONS.length, "题", "book")}
        ${statCard("已完成", answered.size, "题", "practice")}
        ${statCard("客观题正确率", accuracy === null ? "—" : accuracy, accuracy === null ? "" : "%", "target")}
        ${statCard("待复习", wrongCount, "题", "refresh")}
      </section>

      ${active && activeQuestion ? `
        <section class="continue-card paper-card">
          <div class="continue-icon">${icon(active.mode === "exam" ? "exam" : "practice")}</div>
          <div class="continue-copy">
            <strong>${active.mode === "exam" ? "模拟考试尚未交卷" : "继续上次练习"}</strong>
            <span>第 ${active.currentIndex + 1} / ${active.questionIds.length} 题 · ${escapeHTML(activeQuestion.stem)}</span>
          </div>
          <button class="primary-button" data-action="continue-session">继续作答 ${icon("arrow")}</button>
        </section>` : ""}

      ${renderChapters(chapters.filter(c => chapterPool(c, true).length), true, answered)}
      ${renderChapters(chapters, false, answered)}
    `;
  }

  function renderChapters(chapters, subjective, answered) {
    return `
      <div class="section-header">
        <h2>${subjective ? "主观题背诵" : "单选题练习"}</h2>
        ${subjective
          ? `<button class="section-link" data-action="start-chapter" data-subjective="true" data-chapter="all">全部大题 ${icon("chevron")}</button>`
          : `<button class="section-link" data-route="practice">自由组题 ${icon("chevron")}</button>`}
      </div>
      <section class="chapter-grid ${subjective ? "recite-grid" : ""}">
        ${chapters.map(chapter => {
          const questions = chapterPool(chapter, subjective);
          const done = questions.filter(q => answered.has(q.id)).length;
          return `<button class="chapter-card paper-card" data-action="start-chapter" data-chapter="${chapter}" data-subjective="${subjective}">
            <h3>${chapter}</h3><span class="chapter-count">${done} / ${questions.length} 题已练</span>
            <div class="progress-track"><span style="width:${done / questions.length * 100}%"></span></div>
          </button>`;
        }).join("")}
      </section>

    `;
  }

  function statCard(label, value, unit, iconName) {
    return `<article class="stat-card paper-card">
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}<small>${unit}</small></div>
      <div class="stat-icon">${icon(iconName)}</div>
    </article>`;
  }

  function renderPracticeSetup() {
    const count = filterSetupQuestions().length;
    const active = getActiveSession();
    const chapters = [...new Set(QUESTIONS.map(question => question.chapter))];
    return `
      <div class="page-heading">
        <div><h1>自由练习</h1></div>
        <button class="secondary-button heading-action" data-action="quick-start">${icon("spark")} 随机快练 20 题</button>
      </div>
      ${active?.mode === "practice" ? `<div class="continue-card paper-card" style="margin:0 0 18px">
        <div class="continue-icon">${icon("practice")}</div><div class="continue-copy"><strong>你有一场未完成的练习</strong><span>已完成到第 ${active.currentIndex + 1} 题，作答内容仍在</span></div>
        <button class="secondary-button" data-action="continue-session">继续上次</button></div>` : ""}
      <div class="setup-layout">
        <section class="setup-main paper-card">
          <div class="form-section">
            <div class="form-label">题型（可多选）</div>
            <div class="choice-row">
              ${Object.entries({ all: "全部题型", single: "单选题", multiple: "多选题", subjective: "主观题", short: "简答题", essay: "论述题" }).map(([value, label]) => {
                const checked = value === "all" ? !ui.setup.types.length : typeGroup(value).every(t => ui.setup.types.includes(t));
                return `<label class="choice-chip"><input type="checkbox" data-action="setup-change" data-key="types" value="${value}" ${checked ? "checked" : ""}><span>${label}</span></label>`;
              }).join("")}
            </div>
          </div>
          <div class="form-section">
            <div class="form-label">章节</div>
            <select class="select" data-action="setup-change" data-key="chapter" aria-label="选择章节">
              <option value="all" ${ui.setup.chapter === "all" ? "selected" : ""}>全部章节</option>
              ${chapters.map(chapter => `<option value="${chapter}" ${ui.setup.chapter === chapter ? "selected" : ""}>${chapter}</option>`).join("")}
            </select>
          </div>
          <div class="form-section">
            <div class="form-label">学习状态</div>
            <div class="choice-row">
              ${choiceChip("setup-scope", "scope", "all", "全部题目", ui.setup.scope)}
              ${choiceChip("setup-scope", "scope", "unseen", "未做题", ui.setup.scope)}
              ${choiceChip("setup-scope", "scope", "wrong", "待复习错题", ui.setup.scope)}
              ${choiceChip("setup-scope", "scope", "favorites", "我的收藏", ui.setup.scope)}
            </div>
          </div>
          <div class="form-section">
            <div class="form-label">出题顺序</div>
            <div class="choice-row">
              ${choiceChip("setup-order", "order", "sequential", "按原题顺序", ui.setup.order)}
              ${choiceChip("setup-order", "order", "random", "随机打乱", ui.setup.order)}
            </div>
          </div>
          <div class="form-section">
            <div class="form-label">本场题量</div>
            <div class="choice-row">
              ${["10", "20", "50", "all"].map(value => choiceChip("setup-count", "count", value, value === "all" ? "全部" : `${value} 题`, ui.setup.count)).join("")}
            </div>
          </div>
        </section>
        <aside class="setup-side paper-card">
          <h3>本场练习</h3>
          <div class="selection-count"><strong>${ui.setup.count === "all" ? count : Math.min(count, Number(ui.setup.count))}</strong><span>道题已就绪</span></div>
          <button class="primary-button full-width" data-action="start-configured" ${count === 0 ? "disabled" : ""}>开始练习 ${icon("arrow")}</button>
          ${count === 0 ? `<p class="muted" style="font-size:11px;text-align:center">当前没有符合条件的题目，请调整筛选。</p>` : ""}
        </aside>
      </div>
    `;
  }

  function choiceChip(name, key, value, label, current) {
    return `<label class="choice-chip"><input type="radio" name="${name}" value="${value}" data-action="setup-change" data-key="${key}" ${current === value ? "checked" : ""}><span>${label}</span></label>`;
  }

  function renderExamSetup() {
    const exam = BANK.meta.exam;
    const active = getActiveSession();
    return `
      <div class="page-heading exam-heading">
        <h1>模拟考试</h1>
        <button class="primary-button export-exam" data-action="export-exam">
          ${icon("download")} ${active?.mode === "exam" ? "点击导出当前试卷 PDF" : "点击直接导出试卷 PDF"}
        </button>
      </div>
      <div class="paper-card" id="export-result" hidden></div>
      ${active?.mode === "exam" ? `<div class="continue-card paper-card" style="margin:0 0 18px">
        <div class="continue-icon">${icon("exam")}</div><div class="continue-copy"><strong>你有一场未交卷的模拟考试</strong><span>倒计时仍在继续，答案已自动保存</span></div>
        <button class="primary-button accent" data-action="continue-session">返回考场 ${icon("arrow")}</button></div>` : ""}
      <div class="setup-layout">
        <div>
          <section class="exam-structure paper-card">
            <div class="exam-structure-head"><h2>试卷结构</h2><p>26 道题 · 满分 100 分 · 120 分钟 · 随机抽题</p></div>
            <div class="exam-type-row header"><strong>题型</strong><span>抽题数</span><span>每题分值</span><span>小计</span></div>
            ${examRow("单选题", exam.singleCount, exam.singleScore)}
            ${examRow("多选题", exam.multipleCount, exam.multipleScore)}
            ${examRow("简答题", exam.shortCount, exam.shortScore)}
            ${examRow("分析论述题", exam.essayCount, exam.essayScore)}
          </section>
          <section class="exam-notice paper-card">
            <h3>${icon("info")} 交卷与评分说明</h3>
            <ul>
              <li>多选题少选或多选均不得分；客观题满分 25 分，由系统自动评分。</li>
              <li>简答题与论述题共 75 分，交卷后对照参考答案自行评阅，不生成虚假机器总分。</li>
              <li>论述题参考要求为 600 字左右；原题库未附主观题官方答案。</li>
            </ul>
          </section>
        </div>
        <aside class="setup-side paper-card">
          <h3>考前准备</h3>
          <div class="selection-count"><strong>120</strong><span>分钟 · 独立作答</span></div>
          <ul class="rule-list">
            <li>${icon("check")}<span>答题卡可随时跳转题目</span></li>
            <li>${icon("check")}<span>所有答案实时保存在本机</span></li>
            <li>${icon("check")}<span>交卷后逐题查看答案与解析框架</span></li>
          </ul>
          <button class="primary-button accent full-width" data-action="confirm-start-exam">${active?.mode === "exam" ? "重新生成试卷" : "开始模拟考试"} ${icon("arrow")}</button>
          <p class="muted" style="font-size:10px;text-align:center;margin-bottom:0">开考即计时，请预留完整作答时间</p>
        </aside>
      </div>
    `;
  }

  function examRow(label, count, score) {
    return `<div class="exam-type-row"><strong>${label}</strong><span>${count} 道</span><span>${score} 分</span><span>${count * score} 分</span></div>`;
  }

  function renderQuiz() {
    const session = currentQuizSession();
    if (!session) return renderHome();
    const question = QUESTION_MAP.get(session.questionIds[session.currentIndex]);
    if (!question) return renderHome();
    const viewOnly = session.completed;
    const canPreview = !viewOnly && session.mode === "practice" && isSubjective(question);
    const revealed = viewOnly || !!session.revealed[question.id] || (canPreview && state.showAnswers);
    const answer = session.answers[question.id] ?? (["short", "essay"].includes(question.type) ? "" : []);
    const stats = sessionStats(session);
    const correct = ["single", "multiple"].includes(question.type) ? isCorrect(question, answer) : null;
    const isFavorite = state.favorites.includes(question.id);
    const title = session.mode === "exam" ? "全真模拟考试" : (session.config.title || "自由练习");
    const remaining = session.mode === "exam" && !viewOnly ? getRemainingSeconds(session) : null;

    return `<div class="quiz-page">
      <div class="quiz-top">
        <button class="ghost-button small-button" data-action="${viewOnly ? "back-result" : "leave-quiz"}">${icon("chevron", "back-icon")}<span class="button-label">${viewOnly ? "返回报告" : "暂存退出"}</span></button>
        <div class="quiz-top-copy"><strong>${viewOnly ? "逐题复盘" : title}</strong><span>${viewOnly ? "对照作答与参考答案" : (session.mode === "exam" ? "答案将在交卷后显示" : "认真读题，独立完成")}</span></div>
        <div class="progress-track"><span style="width:${Math.round(stats.answered / stats.total * 100)}%"></span></div>
        <span class="progress-number">${session.currentIndex + 1} / ${session.questionIds.length}</span>
      </div>
      ${remaining !== null ? `<div class="timer-card ${remaining < 600 ? "urgent" : ""}" id="exam-timer">${icon("exam")}<div><small>距考试结束</small><strong id="timer-text">${formatTimer(remaining)}</strong></div></div>` : ""}
      <div class="quiz-layout">
        <article class="question-card paper-card">
          <div class="question-meta">
            <span class="tag ${TYPE[question.type].color === "cinnabar" ? "cinnabar" : TYPE[question.type].color === "green" ? "green" : TYPE[question.type].color === "amber" ? "amber" : ""}">${TYPE[question.type].label}</span>
            <span class="tag neutral">${question.chapter}</span>
            <span class="question-source">${question.supplemental ? "AI 补充题" : "原题号 " + question.originalNumber}</span>
            <button class="favorite-button ${isFavorite ? "active" : ""}" data-action="toggle-favorite" data-id="${question.id}" aria-label="${isFavorite ? "取消收藏" : "收藏题目"}">${icon("bookmark")}</button>
          </div>
          ${canPreview ? `<button class="answer-switch" role="switch" aria-checked="${!!state.showAnswers}" data-action="toggle-answers">直接显示答案</button>` : ""}
          <h1 class="question-stem"><span class="question-index">${String(session.currentIndex + 1).padStart(2, "0")}.</span>${escapeHTML(question.stem)}</h1>
          ${question.type === "multiple" ? `<div class="multi-hint">${icon("info")} ${session.mode === "exam" ? "可选多项，交卷后判分" : "选满 " + question.answer.length + " 项后自动判分"}</div>` : ""}
          ${["single", "multiple"].includes(question.type)
            ? renderOptions(question, answer, revealed)
            : revealed && !answer ? "" : session.config.recite && !revealed
              ? `<details ${answer ? "open" : ""}><summary>默写答案</summary>${renderSubjectiveEditor(question, answer, false)}</details>`
              : renderSubjectiveEditor(question, answer, revealed)}
          ${revealed && ["single", "multiple"].includes(question.type) ? renderObjectiveFeedback(question, answer, correct) : ""}
          ${revealed && ["short", "essay"].includes(question.type) ? renderReferenceAnswer(question) : ""}
          <div class="question-actions">
            <div>
              <button class="ghost-button small-button" data-action="previous-question" ${session.currentIndex === 0 ? "disabled" : ""}>${icon("chevron", "back-icon")} 上一题</button>
              <button class="ghost-button small-button mobile-palette-button" data-action="show-palette">${icon("grid")}<span class="button-label">答题卡</span></button>
            </div>
            <div class="question-actions-right">
              ${!viewOnly && !revealed && session.mode === "practice" && ["short", "essay"].includes(question.type) ? `<button class="primary-button" data-action="submit-subjective">${session.config.recite ? "对照答案并自评" : "查看参考答案"} ${icon("arrow")}</button>` : ""}
              ${revealed || viewOnly ? `<button class="primary-button" data-action="next-question">${session.currentIndex === session.questionIds.length - 1 ? (session.mode === "exam" && !viewOnly ? "检查并交卷" : viewOnly ? "返回学习报告" : "完成练习") : "下一题"} ${icon("arrow")}</button>` : ""}
              ${!viewOnly && session.mode === "exam" && !revealed ? `<button class="secondary-button" data-action="next-question">${session.currentIndex === session.questionIds.length - 1 ? "交卷" : "下一题"} ${icon("arrow")}</button>` : ""}
              ${!viewOnly && session.mode === "practice" && !revealed ? `<button class="secondary-button" data-action="next-question">${session.currentIndex === session.questionIds.length - 1 ? "结束" : "跳过"} ${icon("arrow")}</button>` : ""}
            </div>
          </div>
        </article>
        <aside class="quiz-sidebar">
          <section class="quiz-side-card paper-card">
            <h3>答题卡 · 已答 ${stats.answered}/${stats.total}</h3>
            ${renderQuestionGrid(session)}
            <div class="nav-legend"><span class="done"><i></i>已答</span><span class="now"><i></i>当前</span><span><i></i>未答</span></div>
          </section>
          ${!viewOnly ? `<button class="${session.mode === "exam" ? "primary-button accent" : "secondary-button"} full-width" data-action="${session.mode === "exam" ? "confirm-submit-exam" : "confirm-finish-practice"}">${session.mode === "exam" ? "检查并交卷" : "结束并查看报告"}</button>` : ""}
          <div class="info-strip" style="margin-top:0">${icon("note")}<span>${session.mode === "exam" ? "考试中不显示正误，保持独立判断。" : "客观题点击选项即可判分；错题连续答对 2 次后标记掌握。"}</span></div>
        </aside>
      </div>
    </div>`;
  }

  function renderOptions(question, answer, revealed) {
    const selected = Array.isArray(answer) ? answer : [];
    return `<div class="options-list">${question.options.map(option => {
      const isSelected = selected.includes(option.label);
      const isCorrect = question.answer.includes(option.label);
      let className = "option-card";
      if (revealed) {
        if (isCorrect) className += " correct";
        else if (isSelected) className += " incorrect";
        else className += " dimmed";
      } else if (isSelected) className += " selected";
      return `<button class="${className}" data-action="select-option" data-label="${option.label}" ${revealed ? "disabled" : ""} aria-pressed="${isSelected}">
        <span class="option-letter">${option.label}</span><span class="option-text">${escapeHTML(option.text)}</span>
      </button>`;
    }).join("")}</div>`;
  }

  function renderSubjectiveEditor(question, answer, revealed) {
    const text = typeof answer === "string" ? answer : "";
    return `<div class="subjective-editor">
      <textarea data-action="subjective-input" placeholder="${revealed ? "本题未填写作答内容" : "先独立写下你的思路与要点……"}" ${revealed ? "disabled" : ""} aria-label="主观题作答区">${escapeHTML(text)}</textarea>
      <div class="editor-foot"><span>${question.type === "essay" ? "建议 600 字左右 · 逻辑清晰、分析全面" : "建议按“要点＋适度分析”组织答案"}</span><span id="character-count">${text.replace(/\s/g, "").length} 字</span></div>
    </div>`;
  }

  function renderObjectiveFeedback(question, answer, correct) {
    const selected = Array.isArray(answer) ? answer : [];
    const status = !selected.length ? "未作答" : correct ? "回答正确" : "回答有误";
    const missing = question.answer.filter(label => !selected.includes(label));
    const extra = selected.filter(label => !question.answer.includes(label));
    const differences = selected.length && question.type === "multiple"
      ? [missing.length && "漏选 " + missing.join("、"), extra.length && "错选 " + extra.join("、")].filter(Boolean)
      : [];
    return `<div class="feedback-card ${!selected.length ? "neutral" : correct ? "correct" : "incorrect"}">
      <div class="feedback-heading">${icon(!selected.length ? "info" : correct ? "check" : "close")} ${status}</div>
      <p>正确答案：<span class="correct-answer">${question.answer.join("、")}</span>${selected.length ? "　你的答案：" + escapeHTML(selected.join("、")) : ""}</p>
      ${differences.length ? `<p>${differences.join("　")}</p>` : ""}
      ${question.explanation ? `<p class="answer-explanation" style="line-height:1.8;font-size:14px"><strong>解析　</strong>${escapeHTML(question.explanation)}</p>` : ""}
    </div>`;
  }

  function renderReferenceAnswer(question) {
    const reference = question.referenceAnswer;
    if (!reference) return "";
    const review = state.selfReviews[question.id];
    return `<section class="reference-answer">
      <div class="reference-head"><h3>参考答案</h3><span class="ai-disclaimer">${icon("spark")} AI 辅助整理 · 非官方标准答案</span></div>
      ${reference.outline ? `<div class="answer-section"><h4>写作提纲</h4><ol class="key-points">${reference.outline.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ol></div>` : ""}
      <div class="answer-section"><h4>${question.type === "essay" ? "核心得分点" : "答题要点 · 70%"}</h4><ol class="key-points">${reference.keyPoints.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ol></div>
      <div class="answer-section"><h4>${question.type === "essay" ? "参考成文 · 约 600 字" : "适度分析 · 30%"}</h4><div class="answer-paragraphs">${reference.paragraphs.map(paragraph => `<p>${escapeHTML(paragraph)}</p>`).join("")}</div></div>
      <div class="answer-section"><h4>关键词自查</h4><div class="keyword-row">${reference.keywords.map(keyword => `<span class="tag neutral">${escapeHTML(keyword)}</span>`).join("")}</div></div>
      <div class="self-review"><p>掌握程度</p><div class="self-review-actions">
        <button class="secondary-button small-button ${review === "review" ? "active" : ""}" data-action="self-review" data-value="review" data-id="${question.id}">${icon("refresh")} ${review === "review" ? "已加入复习" : "还需复习"}</button>
        <button class="primary-button small-button" data-action="self-review" data-value="mastered" data-id="${question.id}">${icon("check")} ${review === "mastered" ? "已标记掌握" : "基本掌握"}</button>
      </div></div>
    </section>`;
  }

  function renderQuestionGrid(session) {
    return `<div class="question-grid">${session.questionIds.map((id, index) => {
      const question = QUESTION_MAP.get(id);
      const answered = isAnswered(session, id);
      const revealed = session.completed || session.revealed[id];
      let status = answered ? "answered" : "";
      if (revealed && ["single", "multiple"].includes(question.type) && answered) status = isCorrect(question, session.answers[id]) ? "correct" : "incorrect";
      if (session.completed && ["single", "multiple"].includes(question.type) && !answered) status = "incorrect";
      return `<button class="question-dot ${status} ${index === session.currentIndex ? "current" : ""}" data-action="jump-question" data-index="${index}" aria-label="第 ${index + 1} 题">${index + 1}</button>`;
    }).join("")}</div>`;
  }

  function renderResult() {
    const session = getSession(ui.resultSessionId);
    if (!session) return renderHistory();
    const stats = sessionStats(session);
    const isExam = session.mode === "exam";
    const title = isExam ? "本场模考已完成" : "这一组练习，完成了";
    const scoreDisplay = isExam ? stats.score : stats.accuracy;
    const scoreUnit = isExam ? "客观题得分 / 25" : "客观题正确率 %";
    return `<div class="result-page">
      <section class="result-hero">
        <div><h1>${title}</h1><p>${formatDate(session.completedAt, true)} · 用时 ${formatDuration(stats.elapsed)} · ${stats.answered}/${stats.total} 题已作答</p>
          <div class="result-actions">
            <button class="primary-button" data-action="${isExam ? "confirm-start-exam" : "quick-start"}">${icon("refresh")} ${isExam ? "再考一场" : "再练一组"}</button>
            <button class="secondary-button" data-route="review">复习待巩固题</button>
          </div>
        </div>
        <div class="score-medallion"><strong>${scoreDisplay}</strong><span>${scoreUnit}</span></div>
      </section>
      <section class="breakdown-grid">
        <article class="breakdown-card paper-card"><strong>${stats.correct}</strong><span>客观题答对</span></article>
        <article class="breakdown-card paper-card"><strong>${stats.incorrect}</strong><span>客观题答错 / 未答</span></article>
        <article class="breakdown-card paper-card"><strong>${stats.subjectiveAnswered}/${stats.subjectiveTotal}</strong><span>主观题已完成</span></article>
        <article class="breakdown-card paper-card"><strong>${formatDuration(stats.elapsed)}</strong><span>本场学习用时</span></article>
      </section>
      ${isExam ? `<div class="info-strip">${icon("info")}<span>客观题得分 ${stats.score} / 25；主观题满分 75，需在逐题复盘中对照参考答案自评。系统不会把自评伪装成机器评分。</span></div>` : ""}
      <section class="result-review paper-card">
        <div class="result-review-head"><h2>逐题复盘</h2><span class="tag neutral">${stats.total} 题</span></div>
        ${session.questionIds.map((id, index) => {
          const question = QUESTION_MAP.get(id);
          const objective = ["single", "multiple"].includes(question.type);
          const answered = isAnswered(session, id);
          const correct = objective && isCorrect(question, session.answers[id]);
          const status = objective ? (correct ? "correct" : "incorrect") : "neutral";
          return `<button class="result-review-item" data-action="result-question" data-index="${index}" data-session="${session.id}">
            <span class="result-status ${status}">${objective ? icon(correct ? "check" : "close") : index + 1}</span>
            <span class="result-review-copy"><strong>${escapeHTML(question.stem)}</strong><span>${TYPE[question.type].label} · ${question.chapter} · ${answered ? "已作答" : "未作答"}</span></span>
            ${objective ? `<span class="tag ${correct ? "green" : "cinnabar"}">${correct ? "正确" : "待巩固"}</span>` : `<span class="tag amber">对照自评</span>`}
            ${icon("chevron")}
          </button>`;
        }).join("")}
      </section>
    </div>`;
  }

  function renderReview() {
    const tabs = { wrong: getWrongIds(), favorites: state.favorites, mastered: getMasteredIds() };
    const ids = (tabs[ui.reviewTab] || []).map(id => QUESTION_MAP.has(id) ? id : null).filter(Boolean);
    const labels = { wrong: "待复习错题", favorites: "我的收藏", mastered: "已掌握" };
    return `
      <div class="page-heading"><div><h1>错题与收藏</h1></div>
        ${ids.length ? `<button class="primary-button heading-action" data-action="start-review-queue">${icon("refresh")} 练当前 ${ids.length} 题</button>` : ""}</div>
      <div class="review-toolbar">
        <div class="filter-tabs">
          <button class="filter-tab ${ui.reviewTab === "wrong" ? "active" : ""}" data-action="review-tab" data-tab="wrong">待复习 ${tabs.wrong.length}</button>
          <button class="filter-tab ${ui.reviewTab === "favorites" ? "active" : ""}" data-action="review-tab" data-tab="favorites">收藏 ${tabs.favorites.length}</button>
          <button class="filter-tab ${ui.reviewTab === "mastered" ? "active" : ""}" data-action="review-tab" data-tab="mastered">已掌握 ${tabs.mastered.length}</button>
        </div>
        <span class="muted" style="font-size:11px">客观题连续答对 2 次标记掌握</span>
      </div>
      ${ids.length ? `<section class="review-list">${ids.map(id => renderReviewCard(QUESTION_MAP.get(id))).join("")}</section>` : `
        <section class="empty-state paper-card"><div class="empty-illustration">${icon(ui.reviewTab === "wrong" ? "check" : "bookmark")}</div>
          <h2>${ui.reviewTab === "wrong" ? "太棒了，暂无待复习错题" : ui.reviewTab === "favorites" ? "还没有收藏题目" : "还没有标记掌握的题目"}</h2>
          <p>${ui.reviewTab === "wrong" ? "新答错的题会自动出现在这里。去练一组题，检验一下当前状态。" : ui.reviewTab === "favorites" ? "答题时点击题干右上方的书签，就能把值得回看的题收进来。" : "客观题连续答对两次，或主观题主动标记基本掌握后，会出现在这里。"}</p>
          <button class="primary-button" data-route="practice">去自由练习 ${icon("arrow")}</button>
        </section>`}
      <div class="info-strip">${icon("info")}<span>${labels[ui.reviewTab]}只改变复习状态，不删除任何作答历史。主观题是否掌握由你对照参考答案后自行判断。</span></div>
    `;
  }

  function renderReviewCard(question) {
    const progress = getProgress(question.id);
    const favorite = state.favorites.includes(question.id);
    return `<article class="review-card paper-card">
      <div class="review-card-index">${String(question.order).padStart(3, "0")}</div>
      <div class="review-card-copy"><div class="review-card-meta"><span class="tag ${question.type === "multiple" ? "cinnabar" : question.type === "short" ? "green" : question.type === "essay" ? "amber" : ""}">${TYPE[question.type].label}</span><span class="tag neutral">${question.chapter}</span></div>
        <h3>${escapeHTML(question.stem)}</h3></div>
      ${["single", "multiple"].includes(question.type) ? `<div class="review-card-stats"><strong>${progress.wrongCount}</strong>次答错<br>连对 ${progress.correctStreak}/2</div>` : ""}
      <div class="review-card-actions">
        <button class="icon-button favorite-button ${favorite ? "active" : ""}" data-action="toggle-favorite" data-id="${question.id}" aria-label="${favorite ? "取消收藏" : "收藏"}">${icon("bookmark")}</button>
        <button class="primary-button small-button" data-action="start-review-queue" data-id="${question.id}">从这里练 ${icon("arrow")}</button>
      </div>
    </article>`;
  }

  function renderHistory() {
    const answered = getAnsweredIds();
    const accuracy = getAccuracy();
    const completed = state.sessions.filter(session => session.completed).sort((a, b) => b.completedAt - a.completedAt);
    const totalSeconds = completed.reduce((sum, session) => sum + sessionStats(session).elapsed, 0);
    const chapters = [...new Set(QUESTIONS.filter(question => question.type === "single").map(question => question.chapter))];
    return `
      <div class="page-heading"><div><h1>学习记录</h1></div></div>
      <section class="stats-grid" style="margin-top:0">
        ${statCard("累计练习", answered.size, "题", "practice")}
        ${statCard("客观题正确率", accuracy === null ? "—" : accuracy, accuracy === null ? "" : "%", "target")}
        ${statCard("完成场次", completed.length, "场", "history")}
        ${statCard("累计用时", totalSeconds ? Math.round(totalSeconds / 60) : 0, "分钟", "exam")}
      </section>
      <div class="section-header"><div><h2>章节覆盖</h2><p>至少作答过一次即计为已练</p></div></div>
      <section class="record-panel paper-card">
        ${answered.size ? `<div class="bar-list">${chapters.map(chapter => {
          const questions = QUESTIONS.filter(question => question.chapter === chapter);
          const done = questions.filter(question => answered.has(question.id)).length;
          const percent = Math.round(done / questions.length * 100);
          return `<div class="bar-row"><div class="bar-row-top"><span>${chapter}</span><span>${done}/${questions.length} 题 · ${percent}%</span></div><div class="progress-track"><span style="width:${percent}%"></span></div></div>`;
        }).join("")}</div>` : `<div class="empty-state" style="padding:25px"><p>完成第一道题后，这里会出现你的章节进度。</p></div>`}
      </section>
      <section class="records-list paper-card">
        <div class="records-list-head"><h2>最近场次</h2></div>
        ${completed.length ? completed.slice(0, 20).map(session => {
          const stats = sessionStats(session);
          return `<div class="record-row">
            <div class="record-icon">${icon(session.mode === "exam" ? "exam" : "practice")}</div>
            <div class="record-main"><strong>${session.mode === "exam" ? "全真模拟考试" : (session.config.title || "自由练习")}</strong><span>${formatDate(session.completedAt, true)}</span></div>
            <div class="record-cell"><small>完成</small><strong>${stats.answered}/${stats.total}</strong></div>
            <div class="record-cell"><small>${session.mode === "exam" ? "客观得分" : "客观正确率"}</small><strong>${session.mode === "exam" ? `${stats.score}/25` : `${stats.accuracy}%`}</strong></div>
            <button class="text-button" data-action="open-result" data-session="${session.id}">查看报告 ${icon("chevron")}</button>
          </div>`;
        }).join("") : `<div class="empty-state"><div class="empty-illustration">${icon("history")}</div><h2>第一场学习，等你完成</h2><p>这里不会出现预置的演示记录。完成练习或模考后，就能查看真实学习报告。</p><button class="primary-button" data-route="practice">开始第一场</button></div>`}
      </section>
      <section class="backup-row paper-card">
        <div><h3>本地数据备份</h3><p>导出真实答题记录与收藏；换浏览器或清理数据前建议先备份。</p></div>
        <div class="backup-actions"><button class="secondary-button small-button" data-action="export-backup">${icon("download")} 导出备份</button><button class="ghost-button small-button" data-action="import-backup">${icon("upload")} 恢复备份</button></div>
      </section>
    `;
  }

  function submitObjective() {
    const session = getActiveSession();
    if (!session || session.mode !== "practice" || session.completed) return;
    const question = QUESTION_MAP.get(session.questionIds[session.currentIndex]);
    if (!question || !["single", "multiple"].includes(question.type) || session.revealed[question.id]) return;
    const answer = session.answers[question.id] || [];
    if (!answer.length) {
      showToast(question.type === "multiple" ? "请选择一个或多个选项" : "请先选择一个选项");
      return;
    }
    const correct = isCorrect(question, answer);
    session.revealed[question.id] = true;
    recordAttempt(session, question, answer, correct);
    saveState();
    render();
  }

  function submitSubjective() {
    const session = getActiveSession();
    if (!session || session.mode !== "practice" || session.completed) return;
    const question = QUESTION_MAP.get(session.questionIds[session.currentIndex]);
    if (!question || !["short", "essay"].includes(question.type) || session.revealed[question.id]) return;
    const answer = session.answers[question.id] || "";
    session.revealed[question.id] = true;
    if (answer.trim() && !session.recited?.[question.id]) recordAttempt(session, question, answer, null);
    saveState();
    render();
  }

  function moveQuestion(direction) {
    const session = currentQuizSession();
    if (!session) return;
    if (direction > 0 && session.currentIndex === session.questionIds.length - 1) {
      if (session.completed) {
        ui.route = "result";
        render();
      } else if (session.mode === "exam") confirmSubmitExam();
      else confirmFinishPractice();
      return;
    }
    session.currentIndex = Math.max(0, Math.min(session.questionIds.length - 1, session.currentIndex + direction));
    session.questionStartAt = Date.now();
    saveState();
    closeModal();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function finishPractice() {
    const session = getActiveSession();
    if (!session || session.mode !== "practice") return;
    session.completed = true;
    session.completedAt = Date.now();
    state.activeSessionId = null;
    ui.resultSessionId = session.id;
    ui.route = "result";
    closeModal();
    saveState();
    render();
    window.scrollTo({ top: 0 });
  }

  function finishExam(auto = false) {
    const session = getActiveSession();
    if (!session || session.mode !== "exam" || session.completed) return;
    session.questionIds.forEach(id => {
      const question = QUESTION_MAP.get(id);
      const answer = session.answers[id] ?? (["short", "essay"].includes(question.type) ? "" : []);
      if (["single", "multiple"].includes(question.type)) {
        recordAttempt(session, question, answer, isCorrect(question, answer));
      } else if (typeof answer === "string" && answer.trim()) {
        recordAttempt(session, question, answer, null);
      }
    });
    session.completed = true;
    session.completedAt = Date.now();
    state.activeSessionId = null;
    ui.resultSessionId = session.id;
    ui.route = "result";
    closeModal();
    saveState();
    render();
    window.scrollTo({ top: 0 });
    if (auto) showToast("考试时间已到，系统已自动交卷");
  }

  function getRemainingSeconds(session) {
    return Math.max(0, session.durationSeconds - Math.floor((Date.now() - session.startedAt) / 1000));
  }

  function formatTimer(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    return [hours, minutes, rest].map(value => String(value).padStart(2, "0")).join(":");
  }

  function confirmFinishPractice() {
    const session = getActiveSession();
    if (!session) return;
    const stats = sessionStats(session);
    const unanswered = stats.total - stats.answered;
    showModal({
      title: "结束这组练习？",
      body: `<p>本场共 ${stats.total} 题，已作答 ${stats.answered} 题${unanswered ? `，还有 <strong>${unanswered} 题未答</strong>` : ""}。</p><p>结束后会生成学习报告，未提交的客观题不会计入答对数。</p>`,
      confirmText: "结束并查看报告",
      action: "finish-practice",
    });
  }

  function confirmSubmitExam() {
    const session = getActiveSession();
    if (!session || session.mode !== "exam") return;
    const stats = sessionStats(session);
    const unanswered = stats.total - stats.answered;
    showModal({
      title: "确认交卷？",
      body: `<p>试卷共 ${stats.total} 题，已作答 ${stats.answered} 题。${unanswered ? `仍有 <strong>${unanswered} 题未作答</strong>。` : "所有题目均已留下作答。"}</p><p>交卷后不可修改答案。客观题自动评分，主观题进入对照自评。</p>`,
      confirmText: "确认交卷",
      action: "finish-exam",
      accent: true,
    });
  }

  function showModal({ title, body, confirmText = "确定", action = "close-modal", accent = false, iconName = "info", cancelText = "再检查一下" }) {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-icon">${icon(iconName)}</div><h2 id="modal-title">${title}</h2><div class="modal-body">${body}</div>
        <div class="modal-actions"><button class="ghost-button" data-action="close-modal">${cancelText}</button><button class="primary-button ${accent ? "accent" : ""}" data-action="${action}">${confirmText}</button></div>
      </section>
    </div>`;
    modalRoot.querySelector(".primary-button")?.focus();
  }

  function closeModal() {
    modalRoot.innerHTML = "";
  }

  function showHelp() {
    showModal({
      title: "这样使用知马",
      iconName: "book",
      confirmText: "开始复习",
      cancelText: "关闭",
      body: `<ul><li><strong>自由练习：</strong>客观题确认后立即显示正误；主观题可默写或口述，查看答案后自评。</li><li><strong>错题复习：</strong>客观题连续答对 2 次后标记掌握，历史不会删除；主观题由你主动标记。</li><li><strong>模拟考试：</strong>随机抽取 26 题，计时 120 分钟，交卷后统一复盘。</li><li><strong>快捷键：</strong>数字键 1—5 选择 A—E，方向键左右切换题目，F 收藏。</li><li><strong>数据保存：</strong>记录只存于当前浏览器，请定期在“学习记录”导出备份。</li></ul><p>${BANK.meta.answerNotice}</p>`,
    });
  }

  function showPalette() {
    const session = currentQuizSession();
    if (!session) return;
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop-close"><section class="modal" role="dialog" aria-modal="true"><div class="modal-icon">${icon("grid")}</div><h2>答题卡</h2><div class="modal-body"><p>点击题号直接跳转，当前题有外框标记。</p>${renderQuestionGrid(session)}</div><div class="modal-actions"><button class="primary-button" data-action="close-modal">继续作答</button></div></section></div>`;
  }

  function showToast(message) {
    const root = document.getElementById("toast-root");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `${icon("check")}<span>${escapeHTML(message)}</span>`;
    root.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
  }

  function exportBackup() {
    const payload = {
      app: "知马 · 马克思主义基本原理刷题",
      exportedAt: new Date().toISOString(),
      bankTitle: BANK.meta.title,
      state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `知马学习记录-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("学习记录已导出");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(reader.result);
        const imported = payload.state || payload;
        if (!imported || !Array.isArray(imported.attempts) || !Array.isArray(imported.sessions)) throw new Error("invalid");
        showModal({
          title: "恢复这份学习记录？",
          body: `<p>备份包含 ${imported.attempts.length} 次作答、${imported.sessions.length} 个练习场次。</p><p><strong>恢复后将替换当前浏览器中的记录。</strong>如需保留现状，请先取消并导出当前备份。</p>`,
          confirmText: "确认恢复",
          action: "apply-import",
          accent: true,
        });
        ui.pendingImport = imported;
      } catch (error) {
        showToast("无法读取备份，请选择知马导出的 JSON 文件");
      }
    };
    reader.readAsText(file);
  }

  function handleAction(action, element, event) {
    const session = currentQuizSession();
    switch (action) {
      case "quick-start": startQuickPractice(); break;
      case "start-chapter": startChapterPractice(element.dataset.chapter, element.dataset.subjective === "true"); break;
      case "start-configured": startConfiguredPractice(); break;
      case "continue-session":
        ui.quizSessionId = null;
        ui.route = "quiz";
        render();
        break;
      case "save-paper": savePaper(); break;
      case "print-paper": printPaper(); break;
      case "export-exam": exportExam(); break;
      case "confirm-start-exam":
        if (getActiveSession()?.mode === "exam") {
          showModal({ title: "重新生成试卷？", body: "<p>当前未交卷的考试将被新试卷替代，原作答仍保留在历史数据中。</p>", confirmText: "重新开考", action: "start-exam", accent: true });
        } else startExam();
        break;
      case "start-exam": startExam(); break;
      case "select-option": {
        if (!session || session.completed) break;
        const question = QUESTION_MAP.get(session.questionIds[session.currentIndex]);
        if (session.revealed[question.id]) break;
        const label = element.dataset.label;
        let answer = session.answers[question.id] || [];
        if (question.type === "single") answer = [label];
        else answer = answer.includes(label) ? answer.filter(item => item !== label) : [...answer, label].sort();
        session.answers[question.id] = answer;
        const shouldReveal = session.mode === "practice"
          && (question.type === "single" || (question.type === "multiple" && answer.length === question.answer.length));
        if (shouldReveal) submitObjective();
        else {
          saveState(false);
          render();
        }
        break;
      }
      case "submit-answer": submitObjective(); break;
      case "toggle-answers":
        if (session?.mode !== "practice" || session.completed) break;
        state.showAnswers = !state.showAnswers;
        saveState();
        render();
        app.querySelector(".answer-switch")?.focus({ preventScroll: true });
        break;
      case "submit-subjective": submitSubjective(); break;
      case "previous-question": moveQuestion(-1); break;
      case "next-question": moveQuestion(1); break;
      case "jump-question":
        if (!session) break;
        session.currentIndex = Number(element.dataset.index);
        session.questionStartAt = Date.now();
        saveState();
        closeModal();
        render();
        break;
      case "show-palette": showPalette(); break;
      case "toggle-favorite": {
        const id = element.dataset.id;
        if (!QUESTION_MAP.has(id)) break;
        const exists = state.favorites.includes(id);
        state.favorites = exists ? state.favorites.filter(item => item !== id) : [...state.favorites, id];
        saveState();
        render();
        showToast(exists ? "已取消收藏" : "已加入收藏");
        break;
      }
      case "self-review":
        const id = element.dataset.id;
        if (session?.mode === "practice" && !session.completed && !session.revealed[id] && !session.recited?.[id] && session.answers[id]?.trim()) {
          session.revealed[id] = true;
          recordAttempt(session, QUESTION_MAP.get(id), session.answers[id], null);
        } else if (session?.mode === "practice" && !session.completed && !isAnswered(session, id)) {
          session.recited ??= {};
          session.recited[id] = true;
          recordAttempt(session, QUESTION_MAP.get(id), "", null);
        }
        state.selfReviews[id] = element.dataset.value;
        saveState();
        render();
        showToast(element.dataset.value === "mastered" ? "已标记为基本掌握" : "已加入待复习");
        break;
      case "leave-quiz": navigate("home"); break;
      case "back-result": ui.route = "result"; render(); break;
      case "confirm-finish-practice": confirmFinishPractice(); break;
      case "finish-practice": finishPractice(); break;
      case "confirm-submit-exam": confirmSubmitExam(); break;
      case "finish-exam": finishExam(); break;
      case "result-question":
        ui.resultSessionId = element.dataset.session;
        ui.quizSessionId = element.dataset.session;
        const resultSession = getSession(ui.resultSessionId);
        resultSession.currentIndex = Number(element.dataset.index);
        ui.route = "quiz";
        saveState();
        render();
        window.scrollTo({ top: 0 });
        break;
      case "open-result": ui.resultSessionId = element.dataset.session; ui.route = "result"; render(); break;
      case "review-tab": ui.reviewTab = element.dataset.tab; render(); break;
      case "start-review-queue": {
        const map = { wrong: getWrongIds(), favorites: state.favorites, mastered: getMasteredIds() };
        const ids = map[ui.reviewTab].filter(id => QUESTION_MAP.has(id));
        const index = Math.max(0, ids.indexOf(element.dataset.id));
        startPractice([...ids.slice(index), ...ids.slice(0, index)], { title: ui.reviewTab === "wrong" ? "错题重练" : ui.reviewTab === "favorites" ? "收藏题练习" : "掌握题回顾" });
        break;
      }

      case "show-help": showHelp(); break;
      case "close-modal": closeModal(); break;
      case "backdrop-close": if (event.target === element) closeModal(); break;
      case "export-backup": exportBackup(); break;
      case "import-backup": document.getElementById("backup-input").click(); break;
      case "apply-import":
        state = { ...defaultState(), ...ui.pendingImport };
        ui.pendingImport = null;
        saveState();
        closeModal();
        render();
        showToast("学习记录已恢复");
        break;
      default: break;
    }
  }

  document.addEventListener("click", event => {
    const routeButton = event.target.closest("[data-route]");
    if (routeButton) {
      navigate(routeButton.dataset.route);
      return;
    }
    const actionButton = event.target.closest("[data-action]");
    if (actionButton && !["setup-change", "subjective-input", "backdrop-close"].includes(actionButton.dataset.action)) {
      handleAction(actionButton.dataset.action, actionButton, event);
    }
    if (actionButton?.dataset.action === "backdrop-close") handleAction("backdrop-close", actionButton, event);
  });

  document.addEventListener("change", event => {
    const element = event.target.closest('[data-action="setup-change"]');
    if (element) {
      if (element.dataset.key === "types") {
        const selected = new Set(ui.setup.types);
        if (element.value === "all") selected.clear();
        else for (const type of typeGroup(element.value)) {
          if (element.checked) selected.add(type);
          else selected.delete(type);
        }
        ui.setup.types = [...selected];
      } else ui.setup[element.dataset.key] = element.value;
      render();
    }
  });

  document.addEventListener("input", event => {
    const element = event.target.closest('[data-action="subjective-input"]');
    if (!element) return;
    const session = getActiveSession();
    if (!session) return;
    const id = session.questionIds[session.currentIndex];
    session.answers[id] = element.value;
    const counter = document.getElementById("character-count");
    if (counter) counter.textContent = `${element.value.replace(/\s/g, "").length} 字`;
    saveState(false);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeModal();
      return;
    }
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (ui.route !== "quiz") return;
    const session = currentQuizSession();
    if (!session) return;
    if (event.key === "ArrowLeft") moveQuestion(-1);
    if (event.key === "ArrowRight") moveQuestion(1);
    if (event.key.toLowerCase() === "f") {
      const id = session.questionIds[session.currentIndex];
      state.favorites = state.favorites.includes(id) ? state.favorites.filter(item => item !== id) : [...state.favorites, id];
      saveState();
      render();
    }
    const number = Number(event.key);
    if (number >= 1 && number <= 5 && !session.completed) {
      const question = QUESTION_MAP.get(session.questionIds[session.currentIndex]);
      const option = question.options[number - 1];
      if (option && !session.revealed[question.id]) {
        event.preventDefault();
        const fake = { dataset: { label: option.label } };
        handleAction("select-option", fake, event);
      }
    }
  });

  document.getElementById("backup-input").addEventListener("change", event => {
    const file = event.target.files[0];
    if (file) importBackup(file);
    event.target.value = "";
  });

  setInterval(() => {
    const session = getActiveSession();
    if (!session || session.mode !== "exam") return;
    const remaining = getRemainingSeconds(session);
    const timer = document.getElementById("timer-text");
    if (timer) timer.textContent = formatTimer(remaining);
    const timerCard = document.getElementById("exam-timer");
    if (timerCard) timerCard.classList.toggle("urgent", remaining < 600);
    if (remaining <= 0) finishExam(true);
  }, 1000);

  window.addEventListener("beforeunload", () => saveState());

  if (!BANK || BANK.questions?.length !== BANK.meta.total) {
    app.innerHTML = `<section class="empty-state paper-card"><h2>题库加载失败</h2><p>请确认 data/questions.js 与 index.html 位于同一项目目录。</p></section>`;
    return;
  }
  render();
})();

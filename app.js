/* ============================================================
   Dierenspel Gezins-PWA — App Logic (Klein 4 & Groot 8 + Samen)
   Requires data.js (ANIMALS, NUMBERS, QUIZ_QUESTIONS, PRAISE_PHRASES)
   ============================================================ */

const STORAGE_KEY = "dierengeluiden_prefs_v2";
const KLEIN_ROUNDS = 5;
const QUIZ_ROUNDS = 10;
const COOP_ROUNDS = 6;
const RACE_SECONDS = 60;

const ANIMAL_BY_ID = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

// ==================== STATE ====================
const state = {
  tier: "klein", // 'klein' | 'groot'
  world: "boerderij", // 'boerderij' | 'dierentuin' | 'oceaan' | 'alles'
  mode: "guess", // 'guess' | 'numbers' | 'race' | 'quiz' | 'math' | 'coop'
  mathType: "tafels", // 'tafels' | 'plusmin' | 'mix'
  choiceCount: 3,
  voiceEnabled: true,
  showLabels: false,
  showDots: true,
  totalStars: 0,
  collected: [], // array of animal IDs unlocked
  highscores: { race: 0, quiz: 0, math: 0 },

  // Active game round
  roundIndex: 0,
  totalRounds: 5,
  targetItem: null,
  lastTargetId: null,
  recentQueue: [],
  solvedInSet: [],
  quizQueue: [],
  currentQuiz: null,
  currentMath: null,
  coopSubMode: "guess", // 'guess' | 'quiz' | 'math'
  score: 0,
  streak: 0,
  bestStreak: 0,
  timeLeft: 0,
  timerInterval: null,
  locked: false,
  activeScreen: "home",
  albumFilter: "boerderij",
  passportAnimal: null,
};

// ==================== DOM REFS ====================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const screens = {
  home: $("#screen-home"),
  game: $("#screen-game"),
  album: $("#screen-album"),
};

const el = {
  homeStars: $("#home-stars-count"),
  homeCollected: $("#home-collected-count"),
  modesKlein: $("#modes-klein"),
  modesGroot: $("#modes-groot"),
  hsRace: $("#hs-race"),
  hsQuiz: $("#hs-quiz"),
  hsMath: $("#hs-math"),
  progressStars: $("#progress-stars"),
  hudBar: $("#hud-bar"),
  hudTimer: $("#hud-timer"),
  hudScore: $("#hud-score"),
  hudStreak: $("#hud-streak"),
  coopBanner: $("#coop-turn-banner"),
  stageGuess: $("#stage-guess"),
  stageNumbers: $("#stage-numbers"),
  stageQuiz: $("#stage-quiz"),
  stageMath: $("#stage-math"),
  bigSpeaker: $("#btn-big-speaker"),
  speakerCaption: $("#speaker-caption"),
  numberSpeaker: $("#btn-number-speaker"),
  replayTop: $("#btn-replay-sound"),
  quizProgressBadge: $("#quiz-progress-badge"),
  quizQuestionText: $("#quiz-question-text"),
  quizFactBox: $("#quiz-fact-box"),
  factHeader: $("#fact-header"),
  factText: $("#fact-text"),
  btnQuizNext: $("#btn-quiz-next"),
  mathModePills: $("#math-mode-pills"),
  mathEquation: $("#math-equation"),
  feedbackPill: $("#feedback-pill"),
  choicesGrid: $("#choices-grid"),
  albumTitle: $("#album-title"),
  albumProgressText: $("#album-progress-text"),
  albumGrid: $("#album-grid"),
  overlayCelebrate: $("#overlay-celebrate"),
  celebrateStars: $("#celebrate-stars"),
  celebrateTitle: $("#celebrate-title"),
  celebrateSubtitle: $("#celebrate-subtitle"),
  celebrateRecord: $("#celebrate-record"),
  celebrateAnimals: $("#celebrate-animals"),
  overlayPassport: $("#overlay-passport"),
  passportImg: $("#passport-img"),
  passportBadge: $("#passport-collected-badge"),
  passportName: $("#passport-name"),
  passportHabitat: $("#passport-habitat"),
  passportFactText: $("#passport-fact-text"),
  statSpeed: $("#stat-speed"),
  statSize: $("#stat-size"),
  statVolume: $("#stat-volume"),
  overlaySettings: $("#overlay-settings"),
  parentLockBtn: $("#btn-parent-lock"),
  holdRingProgress: $("#hold-ring-progress"),
  settingVoice: $("#setting-voice"),
  settingLabels: $("#setting-labels"),
  settingDots: $("#setting-dots"),
  confettiCanvas: $("#confetti-canvas"),
};

// ==================== PERSISTENCE ====================
function loadPrefs() {
  try {
    // Migrate from v1 if present
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("dierengeluiden_prefs_v1");
    if (!raw) return;
    const s = JSON.parse(raw);
    if (["klein", "groot"].includes(s.tier)) state.tier = s.tier;
    if (["boerderij", "dierentuin", "oceaan", "alles"].includes(s.world)) state.world = s.world;
    if ([2, 3, 4].includes(s.choiceCount)) state.choiceCount = s.choiceCount;
    if (["tafels", "plusmin", "mix"].includes(s.mathType)) state.mathType = s.mathType;
    if (typeof s.voiceEnabled === "boolean") state.voiceEnabled = s.voiceEnabled;
    if (typeof s.showLabels === "boolean") state.showLabels = s.showLabels;
    if (typeof s.showDots === "boolean") state.showDots = s.showDots;
    if (typeof s.totalStars === "number" && s.totalStars >= 0) state.totalStars = s.totalStars;
    if (Array.isArray(s.collected)) state.collected = s.collected.filter((id) => Boolean(ANIMAL_BY_ID[id]));
    if (s.highscores && typeof s.highscores === "object") {
      state.highscores.race = Number(s.highscores.race) || 0;
      state.highscores.quiz = Number(s.highscores.quiz) || 0;
      state.highscores.math = Number(s.highscores.math) || 0;
    }
  } catch (_) {}
}

function savePrefs() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        tier: state.tier,
        world: state.world,
        mathType: state.mathType,
        choiceCount: state.choiceCount,
        voiceEnabled: state.voiceEnabled,
        showLabels: state.showLabels,
        showDots: state.showDots,
        totalStars: state.totalStars,
        collected: state.collected,
        highscores: state.highscores,
      })
    );
  } catch (_) {}
}

function unlockAnimal(animalId) {
  if (!animalId || !ANIMAL_BY_ID[animalId]) return;
  if (!state.collected.includes(animalId)) {
    state.collected.push(animalId);
    savePrefs();
    refreshHomeStats();
  }
}

function refreshHomeStats() {
  el.homeStars.textContent = String(state.totalStars);
  el.homeCollected.textContent = `${state.collected.length} / ${ANIMALS.length}`;
  el.hsRace.textContent = `Record: ${state.highscores.race}`;
  el.hsQuiz.textContent = `Record: ${state.highscores.quiz}/${QUIZ_ROUNDS}`;
  el.hsMath.textContent = `Record: ${state.highscores.math}`;
}

// ==================== AUDIO ENGINE ====================
let currentAnimalAudio = null;
let audioCtx = null;
let dutchVoice = null;
let scheduledTimers = [];

function clearScheduled() {
  scheduledTimers.forEach((id) => clearTimeout(id));
  scheduledTimers = [];
}

function schedule(fn, ms) {
  const id = setTimeout(() => {
    scheduledTimers = scheduledTimers.filter((t) => t !== id);
    fn();
  }, ms);
  scheduledTimers.push(id);
  return id;
}

function clearCountdown() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function pickDutchVoice() {
  if (!("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || !voices.length) return;
  dutchVoice =
    voices.find((v) => v.lang.toLowerCase() === "nl-nl" && /google|female|claire|xander|ellen|fiona|natural/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === "nl-nl") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("nl")) ||
    null;
}

if ("speechSynthesis" in window) {
  pickDutchVoice();
  window.speechSynthesis.onvoiceschanged = pickDutchVoice;
}

function setSpeakerPlaying(isPlaying) {
  el.bigSpeaker.classList.toggle("playing", isPlaying);
  el.numberSpeaker.classList.toggle("playing", isPlaying);
  el.replayTop.classList.toggle("playing", isPlaying);
}

function stopAllAudio() {
  if (currentAnimalAudio) {
    try {
      currentAnimalAudio.pause();
      currentAnimalAudio.currentTime = 0;
    } catch (_) {}
    currentAnimalAudio = null;
  }
  setSpeakerPlaying(false);
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
  }
}

function playAnimalSound(animalId, onEnd) {
  stopAllAudio();
  ensureAudioContext();

  const audio = new Audio(`./assets/sounds/${animalId}.mp3`);
  currentAnimalAudio = audio;
  setSpeakerPlaying(true);

  const cleanup = () => {
    if (currentAnimalAudio === audio) {
      setSpeakerPlaying(false);
      currentAnimalAudio = null;
    }
    if (onEnd) onEnd();
  };

  audio.addEventListener("ended", cleanup, { once: true });
  audio.addEventListener("error", cleanup, { once: true });
  audio.play().catch(cleanup);
}

function speakDutch(text, onEnd, options = {}) {
  const { force = false, pulseSpeaker = false } = options;
  if ((!state.voiceEnabled && !force) || !("speechSynthesis" in window)) {
    if (onEnd) schedule(onEnd, 320);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    if (!dutchVoice) pickDutchVoice();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "nl-NL";
    if (dutchVoice) utter.voice = dutchVoice;
    utter.rate = 0.94;
    utter.pitch = 1.06;
    utter.volume = 1.0;

    if (pulseSpeaker) setSpeakerPlaying(true);

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (pulseSpeaker) setSpeakerPlaying(false);
      if (onEnd) onEnd();
    };

    utter.onend = done;
    utter.onerror = done;
    schedule(done, Math.max(1700, text.length * 90));
    window.speechSynthesis.speak(utter);
  } catch (_) {
    if (pulseSpeaker) setSpeakerPlaying(false);
    if (onEnd) schedule(onEnd, 320);
  }
}

function playTone(freq, startOffset, duration, gainVal = 0.16, type = "triangle") {
  ensureAudioContext();
  if (!audioCtx) return;
  const now = audioCtx.currentTime + startOffset;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playSuccessJingle() {
  playTone(523.25, 0.0, 0.2, 0.16);
  playTone(659.25, 0.08, 0.2, 0.16);
  playTone(783.99, 0.16, 0.24, 0.18);
  playTone(1046.5, 0.25, 0.36, 0.18);
}

function playQuickPop(streak = 1) {
  const boost = Math.min(streak, 6) * 45;
  playTone(540 + boost, 0.0, 0.12, 0.15, "triangle");
  playTone(720 + boost, 0.07, 0.18, 0.16, "triangle");
}

function playGentleBoing() {
  playTone(350, 0.0, 0.14, 0.11, "sine");
  playTone(270, 0.11, 0.2, 0.1, "sine");
}

function playFanfare() {
  const notes = [
    [523.25, 0.0, 0.16],
    [659.25, 0.14, 0.16],
    [783.99, 0.28, 0.16],
    [1046.5, 0.44, 0.24],
    [783.99, 0.68, 0.15],
    [1046.5, 0.82, 0.55],
  ];
  notes.forEach(([f, t, d]) => playTone(f, t, d, 0.18, "triangle"));
}

// ==================== CONFETTI ENGINE ====================
const confetti = { particles: [], rafId: null };

function launchConfetti(count = 55) {
  const canvas = el.confettiCanvas;
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#FFD43B", "#4CAF50", "#29A9E1", "#FF6B8B", "#FF9800", "#A855F7"];
  for (let i = 0; i < count; i++) {
    confetti.particles.push({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.28 + (Math.random() * 60 - 30),
      vx: (Math.random() - 0.5) * 11,
      vy: -5 - Math.random() * 9,
      size: 7 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 14,
      life: 1,
      shape: Math.random() > 0.45 ? "rect" : "circle",
    });
  }

  if (!confetti.rafId) {
    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confetti.particles = confetti.particles.filter((p) => p.life > 0.02 && p.y < canvas.height + 40);
      for (const p of confetti.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.vx *= 0.99;
        p.rot += p.vrot;
        p.life -= 0.011;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (confetti.particles.length > 0) {
        confetti.rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confetti.rafId = null;
      }
    };
    confetti.rafId = requestAnimationFrame(tick);
  }
}

// ==================== HELPERS ====================
function getAnimalPool(world = state.world) {
  if (world === "alles") return [...ANIMALS];
  return ANIMALS.filter((a) => a.world === world);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function animalFullName(animal) {
  return `${animal.article} ${animal.name.toLowerCase()}`;
}

function dotsMarkup(count) {
  return `<div class="number-dots" aria-hidden="true">${'<span class="number-dot"></span>'.repeat(count)}</div>`;
}

function setTier(tier) {
  state.tier = tier;
  document.body.classList.toggle("tier-klein", tier === "klein");
  document.body.classList.toggle("tier-groot", tier === "groot");
  $$(".tier-btn").forEach((b) => {
    const active = b.dataset.tier === tier;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  el.modesKlein.classList.toggle("hidden", tier !== "klein");
  el.modesGroot.classList.toggle("hidden", tier !== "groot");
  savePrefs();
}

function setWorld(world) {
  state.world = world;
  document.body.classList.remove("world-boerderij", "world-dierentuin", "world-oceaan", "world-alles");
  document.body.classList.add(`world-${world}`);
  $$(".world-card").forEach((card) => {
    const active = card.dataset.world === world;
    card.classList.toggle("selected", active);
    card.setAttribute("aria-pressed", active ? "true" : "false");
  });
  state.recentQueue = [];
  savePrefs();
}

function showScreen(name) {
  clearScheduled();
  clearCountdown();
  stopAllAudio();
  state.activeScreen = name;
  Object.entries(screens).forEach(([key, node]) => {
    node.classList.toggle("active", key === name);
  });
  el.overlayCelebrate.classList.add("hidden");
  el.overlayPassport.classList.add("hidden");
  refreshHomeStats();
}

function showFeedback(text, type = "") {
  if (!text) {
    el.feedbackPill.classList.add("hidden");
    return;
  }
  el.feedbackPill.textContent = text;
  el.feedbackPill.className = `feedback-pill ${type}`.trim();
}

function renderProgressStars(total, filled) {
  el.progressStars.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const span = document.createElement("span");
    span.className = `p-star${i < filled ? " filled" : ""}`;
    span.textContent = i < filled ? "★" : "☆";
    el.progressStars.appendChild(span);
  }
}

function updateHud() {
  el.hudScore.textContent =
    state.mode === "quiz" ? `🏆 ${state.score}/${QUIZ_ROUNDS}` : `🏆 ${state.score}`;
  const showTimer = state.mode === "race" || state.mode === "math";
  el.hudTimer.classList.toggle("hidden", !showTimer);
  if (showTimer) {
    el.hudTimer.textContent = `⏱️ ${state.timeLeft}`;
    el.hudTimer.classList.toggle("urgent", state.timeLeft <= 10);
  }
  const showStreak = state.streak >= 2 && (state.mode === "race" || state.mode === "math");
  el.hudStreak.classList.toggle("hidden", !showStreak);
  if (showStreak) {
    el.hudStreak.textContent = `🔥 ${state.streak}`;
  }
}

function setActiveStage(stageName) {
  el.stageGuess.classList.toggle("hidden", stageName !== "guess");
  el.stageNumbers.classList.toggle("hidden", stageName !== "numbers");
  el.stageQuiz.classList.toggle("hidden", stageName !== "quiz");
  el.stageMath.classList.toggle("hidden", stageName !== "math");
  el.quizFactBox.classList.add("hidden");
  const showTopReplay = stageName === "guess" || stageName === "numbers";
  el.replayTop.classList.toggle("hidden", !showTopReplay);
}

// ==================== GAME START & COUNTDOWN ====================
function startGame(mode) {
  ensureAudioContext();
  clearScheduled();
  clearCountdown();
  stopAllAudio();

  state.mode = mode;
  state.roundIndex = 0;
  state.solvedInSet = [];
  state.recentQueue = [];
  state.lastTargetId = null;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.locked = false;

  showScreen("game");
  el.coopBanner.classList.add("hidden");

  if (mode === "guess" || mode === "numbers") {
    state.totalRounds = KLEIN_ROUNDS;
    el.progressStars.classList.remove("hidden");
    el.hudBar.classList.add("hidden");
    renderProgressStars(KLEIN_ROUNDS, 0);
  } else if (mode === "coop") {
    state.totalRounds = COOP_ROUNDS;
    state.quizQueue = shuffle(QUIZ_QUESTIONS);
    el.progressStars.classList.remove("hidden");
    el.hudBar.classList.add("hidden");
    renderProgressStars(COOP_ROUNDS, 0);
  } else if (mode === "quiz") {
    state.totalRounds = QUIZ_ROUNDS;
    state.quizQueue = shuffle(QUIZ_QUESTIONS).slice(0, QUIZ_ROUNDS);
    el.progressStars.classList.add("hidden");
    el.hudBar.classList.remove("hidden");
    updateHud();
  } else if (mode === "race" || mode === "math") {
    state.timeLeft = RACE_SECONDS;
    el.progressStars.classList.add("hidden");
    el.hudBar.classList.remove("hidden");
    updateHud();
    startCountdown();
  }

  nextRound();
}

function startCountdown() {
  clearCountdown();
  state.timerInterval = setInterval(() => {
    if (state.activeScreen !== "game") {
      clearCountdown();
      return;
    }
    state.timeLeft -= 1;
    updateHud();
    if (state.timeLeft <= 5 && state.timeLeft > 0) {
      playTone(880, 0, 0.06, 0.07, "sine");
    }
    if (state.timeLeft <= 0) {
      clearCountdown();
      state.locked = true;
      showCelebration();
    }
  }, 1000);
}

function pickFromQueue(pool) {
  if (state.recentQueue.length === 0) {
    state.recentQueue = shuffle(pool);
    if (state.recentQueue.length > 1 && state.recentQueue[0].id === state.lastTargetId) {
      state.recentQueue.push(state.recentQueue.shift());
    }
  }
  const target = state.recentQueue.shift();
  state.lastTargetId = target.id;
  return target;
}

// ==================== ROUND DISPATCHER ====================
function nextRound() {
  clearScheduled();
  stopAllAudio();
  state.locked = false;
  showFeedback("");
  el.quizFactBox.classList.add("hidden");

  if (state.mode === "guess") {
    renderAnimalSoundRound(state.choiceCount, false);
  } else if (state.mode === "race") {
    renderAnimalSoundRound(6, true);
  } else if (state.mode === "numbers") {
    renderNumbersRound();
  } else if (state.mode === "quiz") {
    renderQuizRound(false);
  } else if (state.mode === "math") {
    renderMathRound(false);
  } else if (state.mode === "coop") {
    renderCoopRound();
  }
}

// ==================== 1. ANIMAL SOUND (KLEIN & GROOT RACE) ====================
function renderAnimalSoundRound(count, isRace) {
  setActiveStage("guess");
  el.speakerCaption.textContent = isRace ? "Snel luisteren!" : "Luister!";

  let pool = getAnimalPool();
  // Ensure enough animals for 6-choice race
  const distractorPool = pool.length >= count ? pool : [...ANIMALS];
  const target = pickFromQueue(pool);
  state.targetItem = target;

  const distractors = shuffle(distractorPool.filter((a) => a.id !== target.id)).slice(0, count - 1);
  const choices = shuffle([target, ...distractors]);

  el.choicesGrid.className = `choices-grid choices-${choices.length}`;
  el.choicesGrid.innerHTML = "";
  choices.forEach((animal) => {
    const btn = document.createElement("button");
    btn.className = `animal-card${isRace ? " always-label" : ""}`;
    btn.dataset.id = animal.id;
    btn.setAttribute("aria-label", animal.name);
    btn.innerHTML = `
      <div class="photo-frame">
        <img src="./assets/images/${animal.id}.jpg" alt="${animal.name}" loading="eager" />
      </div>
      <span class="animal-name">${animal.name}</span>
    `;
    btn.addEventListener("click", () => handleAnimalChoice(animal, btn, isRace));
    el.choicesGrid.appendChild(btn);
  });

  schedule(() => {
    if (state.activeScreen !== "game") return;
    playAnimalSound(target.id);
  }, isRace ? 120 : 300);
}

function handleAnimalChoice(chosen, cardEl, isRace) {
  if (state.locked) return;
  ensureAudioContext();

  const target = state.targetItem;
  if (!target) return;

  if (chosen.id === target.id) {
    state.locked = true;
    clearScheduled();
    stopAllAudio();
    unlockAnimal(target.id);

    cardEl.classList.add("correct");
    $$("#choices-grid .animal-card").forEach((c) => {
      if (c !== cardEl) c.classList.add("dimmed");
    });

    state.totalStars += 1;
    state.solvedInSet.push(target);

    if (isRace) {
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      const bonus = state.streak >= 5 ? 2 : state.streak >= 3 ? 1 : 0;
      state.score += 1 + bonus;
      savePrefs();
      updateHud();
      playQuickPop(state.streak);
      launchConfetti(bonus ? 40 : 20);
      showFeedback(
        bonus ? `🔥 ${target.name}! +${1 + bonus} (Combo!)` : `✅ ${target.name}!`,
        "good"
      );
      schedule(() => {
        if (state.activeScreen === "game" && state.timeLeft > 0) nextRound();
      }, 620);
      return;
    }

    // Klein or Coop Klein turn
    state.roundIndex += 1;
    savePrefs();
    renderProgressStars(state.totalRounds, state.roundIndex);
    refreshHomeStats();

    const praise = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
    showFeedback(`🎉 ${praise} Dat is ${animalFullName(target)}!`, "good");
    playSuccessJingle();
    launchConfetti(60);

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(`${praise} Dat is ${animalFullName(target)}!`, () => {
        schedule(() => {
          if (state.activeScreen !== "game") return;
          if (state.roundIndex >= state.totalRounds) {
            showCelebration();
          } else {
            nextRound();
          }
        }, 520);
      });
    }, 380);
  } else {
    // Wrong choice
    if (isRace) {
      state.streak = 0;
      updateHud();
      cardEl.classList.add("wrong");
      playGentleBoing();
      showFeedback(`Dat is ${animalFullName(chosen)} — probeer nog eens!`, "try-again");
      return;
    }

    state.locked = true;
    clearScheduled();
    stopAllAudio();
    cardEl.classList.add("wrong");
    playGentleBoing();
    showFeedback(`Dat is ${animalFullName(chosen)}! Luister nog eens...`, "try-again");

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(`Dat is ${animalFullName(chosen)}. Luister nog eens goed!`, () => {
        if (state.activeScreen !== "game") return;
        state.locked = false;
        playAnimalSound(target.id);
      });
    }, 260);
  }
}

// ==================== 2. NUMBERS 1-10 (KLEIN) ====================
function playNumberPrompt(numObj, isReplay = false) {
  stopAllAudio();
  ensureAudioContext();
  const phrase = isReplay ? numObj.spoken : `Waar is de ${numObj.spoken}?`;
  speakDutch(phrase, null, { force: true, pulseSpeaker: true });
}

function renderNumbersRound() {
  setActiveStage("numbers");
  const target = pickFromQueue(NUMBERS);
  state.targetItem = target;

  const distractors = shuffle(NUMBERS.filter((n) => n.id !== target.id)).slice(0, state.choiceCount - 1);
  const choices = shuffle([target, ...distractors]);

  el.choicesGrid.className = `choices-grid choices-${choices.length}`;
  el.choicesGrid.innerHTML = "";
  choices.forEach((numObj) => {
    const btn = document.createElement("button");
    btn.className = "number-card";
    btn.style.setProperty("--num-color", numObj.color);
    btn.style.setProperty("--num-bg", numObj.bg);
    btn.setAttribute("aria-label", `Getal ${numObj.label}`);
    btn.innerHTML = `
      <div class="number-card-inner">
        <span class="number-digit">${numObj.label}</span>
        ${dotsMarkup(numObj.id)}
      </div>
    `;
    btn.addEventListener("click", () => handleNumberChoice(numObj, btn));
    el.choicesGrid.appendChild(btn);
  });

  schedule(() => {
    if (state.activeScreen !== "game") return;
    playNumberPrompt(target, false);
  }, 260);
}

function handleNumberChoice(chosen, cardEl) {
  if (state.locked) return;
  ensureAudioContext();
  const target = state.targetItem;
  if (!target) return;

  if (chosen.id === target.id) {
    state.locked = true;
    clearScheduled();
    stopAllAudio();

    cardEl.classList.add("correct");
    $$("#choices-grid .number-card").forEach((c) => {
      if (c !== cardEl) c.classList.add("dimmed");
    });

    state.roundIndex += 1;
    state.totalStars += 1;
    state.solvedInSet.push(target);
    savePrefs();
    renderProgressStars(state.totalRounds, state.roundIndex);
    refreshHomeStats();

    const praise = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];
    showFeedback(`🎉 ${praise} Dat is de ${target.label}!`, "good");
    playSuccessJingle();
    launchConfetti(60);

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(
        `${praise} Dat is de ${target.spoken}!`,
        () => {
          schedule(() => {
            if (state.activeScreen !== "game") return;
            if (state.roundIndex >= state.totalRounds) {
              showCelebration();
            } else {
              nextRound();
            }
          }, 500);
        },
        { force: true }
      );
    }, 380);
  } else {
    state.locked = true;
    clearScheduled();
    stopAllAudio();

    cardEl.classList.add("wrong");
    playGentleBoing();
    showFeedback(`Dat is de ${chosen.label}! Zoek nog eens...`, "try-again");

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(
        `Dat is de ${chosen.spoken}. Zoek de ${target.spoken}!`,
        () => {
          if (state.activeScreen !== "game") return;
          state.locked = false;
        },
        { force: true, pulseSpeaker: true }
      );
    }, 260);
  }
}

// ==================== 3. DIERENQUIZ & WEETJES (GROOT & COOP) ====================
function renderQuizRound(isCoop) {
  setActiveStage("quiz");
  if (state.quizQueue.length === 0) state.quizQueue = shuffle(QUIZ_QUESTIONS);
  const qObj = state.quizQueue.shift();
  state.currentQuiz = qObj;

  el.quizProgressBadge.textContent = isCoop
    ? "🧠 Dierenweetje voor Groot!"
    : `Vraag ${state.roundIndex + 1} / ${QUIZ_ROUNDS}`;
  el.quizQuestionText.textContent = qObj.q;

  const optionAnimals = shuffle(qObj.options.map((id) => ANIMAL_BY_ID[id]).filter(Boolean));
  el.choicesGrid.className = "choices-grid choices-4";
  el.choicesGrid.innerHTML = "";

  optionAnimals.forEach((animal) => {
    const btn = document.createElement("button");
    btn.className = "animal-card always-label";
    btn.dataset.id = animal.id;
    btn.innerHTML = `
      <div class="photo-frame">
        <img src="./assets/images/${animal.id}.jpg" alt="${animal.name}" loading="eager" />
      </div>
      <span class="animal-name">${animal.name}</span>
    `;
    btn.addEventListener("click", () => handleQuizChoice(animal, btn, isCoop));
    el.choicesGrid.appendChild(btn);
  });
}

function handleQuizChoice(chosen, cardEl, isCoop) {
  if (state.locked) return;
  state.locked = true;
  ensureAudioContext();

  const qObj = state.currentQuiz;
  const correctAnimal = ANIMAL_BY_ID[qObj.answer];
  const isCorrect = chosen.id === qObj.answer;

  $$("#choices-grid .animal-card").forEach((c) => {
    if (c.dataset.id === qObj.answer) {
      c.classList.add("correct");
    } else if (c === cardEl && !isCorrect) {
      c.classList.add("wrong");
    } else {
      c.classList.add("dimmed");
    }
  });

  if (isCorrect) {
    state.score += 1;
    state.totalStars += 1;
    unlockAnimal(correctAnimal.id);
    state.solvedInSet.push(correctAnimal);
    playSuccessJingle();
    launchConfetti(55);
    el.factHeader.textContent = `🎉 Goed! Het is ${animalFullName(correctAnimal)}! 💡 Wist je dat...`;
  } else {
    playGentleBoing();
    el.factHeader.textContent = `Bijna! Het goede antwoord is ${animalFullName(correctAnimal)}. 💡 Wist je dat...`;
  }

  state.roundIndex += 1;
  savePrefs();
  if (isCoop) {
    renderProgressStars(state.totalRounds, state.roundIndex);
  } else {
    updateHud();
  }

  el.factText.textContent = qObj.fact;
  el.btnQuizNext.textContent =
    state.roundIndex >= state.totalRounds ? "Bekijk resultaat! 🏆" : "Volgende →";
  el.quizFactBox.classList.remove("hidden");
  playAnimalSound(correctAnimal.id);
}

// ==================== 4. REKEN-RACE (TAFELS + PLUS/MIN TOT 100) ====================
function generateMathQuestion(type = state.mathType) {
  const actualType = type === "mix" ? (Math.random() < 0.55 ? "tafels" : "plusmin") : type;
  let text = "";
  let answer = 0;
  let distractors = new Set();

  if (actualType === "tafels") {
    const a = randInt(2, 10);
    const b = randInt(2, 10);
    answer = a * b;
    text = `${a} × ${b} = ?`;
    // Realistic table distractors (off by one step or +/- 1..4)
    const candidates = [
      (a - 1) * b,
      (a + 1) * b,
      a * (b - 1),
      a * (b + 1),
      answer + 2,
      answer - 2,
      answer + 10,
      answer - 10,
    ].filter((v) => v > 0 && v !== answer);
    for (const c of shuffle(candidates)) {
      if (distractors.size < 3) distractors.add(c);
    }
  } else {
    const isAdd = Math.random() < 0.55;
    if (isAdd) {
      const a = randInt(12, 68);
      const b = randInt(7, 99 - a);
      answer = a + b;
      text = `${a} + ${b} = ?`;
    } else {
      const a = randInt(24, 98);
      const b = randInt(6, a - 5);
      answer = a - b;
      text = `${a} − ${b} = ?`;
    }
    const offsets = [-10, -2, -1, 1, 2, 10, -3, 3, -5, 5];
    for (const off of shuffle(offsets)) {
      const cand = answer + off;
      if (cand > 0 && cand <= 110 && cand !== answer && distractors.size < 3) {
        distractors.add(cand);
      }
    }
  }

  while (distractors.size < 3) {
    const r = Math.max(1, answer + randInt(-8, 8));
    if (r !== answer) distractors.add(r);
  }

  return {
    text,
    answer,
    options: shuffle([answer, ...Array.from(distractors)]),
  };
}

function renderMathRound(isCoop) {
  setActiveStage("math");
  el.mathModePills.classList.toggle("hidden", isCoop);
  $$("#math-mode-pills .math-pill").forEach((p) => {
    p.classList.toggle("active", p.dataset.math === state.mathType);
  });

  const q = generateMathQuestion(isCoop ? "mix" : state.mathType);
  state.currentMath = q;
  el.mathEquation.textContent = q.text;

  const palette = [
    { color: "#1565C0", bg: "#E3F2FD" },
    { color: "#00695C", bg: "#E0F2F1" },
    { color: "#6A1B9A", bg: "#F3E5F5" },
    { color: "#E65100", bg: "#FFF3E0" },
  ];

  el.choicesGrid.className = "choices-grid choices-4";
  el.choicesGrid.innerHTML = "";

  q.options.forEach((val, idx) => {
    const pal = palette[idx % palette.length];
    const btn = document.createElement("button");
    btn.className = "number-card math-answer-card";
    btn.style.setProperty("--num-color", pal.color);
    btn.style.setProperty("--num-bg", pal.bg);
    btn.innerHTML = `
      <div class="number-card-inner">
        <span class="number-digit">${val}</span>
      </div>
    `;
    btn.addEventListener("click", () => handleMathChoice(val, btn, isCoop));
    el.choicesGrid.appendChild(btn);
  });
}

function handleMathChoice(val, cardEl, isCoop) {
  if (state.locked) return;
  ensureAudioContext();
  const q = state.currentMath;
  if (!q) return;

  if (val === q.answer) {
    state.locked = true;
    cardEl.classList.add("correct");
    $$("#choices-grid .number-card").forEach((c) => {
      if (c !== cardEl) c.classList.add("dimmed");
    });

    state.totalStars += 1;

    if (isCoop) {
      state.roundIndex += 1;
      savePrefs();
      renderProgressStars(state.totalRounds, state.roundIndex);
      playSuccessJingle();
      launchConfetti(50);
      showFeedback(`🎉 Super gerekend! ${q.text.replace("?", q.answer)}`, "good");
      schedule(() => {
        if (state.activeScreen !== "game") return;
        if (state.roundIndex >= state.totalRounds) {
          showCelebration();
        } else {
          nextRound();
        }
      }, 1150);
      return;
    }

    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    const bonus = state.streak >= 5 ? 2 : state.streak >= 3 ? 1 : 0;
    state.score += 1 + bonus;
    savePrefs();
    updateHud();
    playQuickPop(state.streak);
    launchConfetti(bonus ? 35 : 16);
    showFeedback(
      bonus ? `🔥 ${q.text.replace("?", q.answer)} (+${1 + bonus} Combo!)` : `✅ ${q.text.replace("?", q.answer)}`,
      "good"
    );

    schedule(() => {
      if (state.activeScreen === "game" && state.timeLeft > 0) nextRound();
    }, 520);
  } else {
    state.streak = 0;
    if (!isCoop) updateHud();
    cardEl.classList.add("wrong");
    playGentleBoing();
    showFeedback("Oeps, probeer een ander antwoord!", "try-again");
  }
}

// ==================== 5. SAMEN SPELEN (CO-OP: KLEIN + GROOT) ====================
function renderCoopRound() {
  const isKleinTurn = state.roundIndex % 2 === 0;
  el.coopBanner.classList.remove("hidden");

  if (isKleinTurn) {
    state.coopSubMode = "guess";
    el.coopBanner.className = "coop-banner turn-klein";
    el.coopBanner.textContent = "🐣 Beurt voor Klein! Raad het dierengeluid";
    renderAnimalSoundRound(3, false);
  } else {
    el.coopBanner.className = "coop-banner turn-groot";
    if (state.roundIndex === 3) {
      state.coopSubMode = "math";
      el.coopBanner.textContent = "🚀 Beurt voor Groot! Los de som op";
      renderMathRound(true);
    } else {
      state.coopSubMode = "quiz";
      el.coopBanner.textContent = "🚀 Beurt voor Groot! Dierenquiz";
      renderQuizRound(true);
    }
  }
}

// ==================== CELEBRATION / RESULTS ====================
function showCelebration() {
  clearScheduled();
  clearCountdown();
  stopAllAudio();

  el.celebrateAnimals.innerHTML = "";
  el.celebrateRecord.classList.add("hidden");

  let isNewRecord = false;
  let spoken = "Hoera! Super knap gedaan! Wil je nog een keer spelen?";

  if (state.mode === "race") {
    if (state.score > state.highscores.race) {
      state.highscores.race = state.score;
      isNewRecord = true;
      savePrefs();
    }
    el.celebrateStars.textContent = isNewRecord ? "🏆⚡🏆" : "⚡⭐⚡";
    el.celebrateTitle.textContent = isNewRecord ? "Nieuw Record!" : "Tijd is om!";
    el.celebrateSubtitle.textContent = `Je scoorde ${state.score} punten in 60 seconden! (Beste reeks: ${state.bestStreak}🔥)`;
    el.celebrateRecord.textContent = `🏆 Record Geluiden-race: ${state.highscores.race} punten`;
    el.celebrateRecord.classList.remove("hidden");
    state.solvedInSet.slice(-6).forEach((a) => {
      const img = document.createElement("img");
      img.src = `./assets/images/${a.id}.jpg`;
      img.alt = a.name;
      el.celebrateAnimals.appendChild(img);
    });
    spoken = isNewRecord
      ? `Wauw! Nieuw record! ${state.score} punten!`
      : `Knap gedaan! Je hebt ${state.score} punten gehaald!`;
  } else if (state.mode === "math") {
    if (state.score > state.highscores.math) {
      state.highscores.math = state.score;
      isNewRecord = true;
      savePrefs();
    }
    el.celebrateStars.textContent = isNewRecord ? "🏆➗🏆" : "➗⭐➗";
    el.celebrateTitle.textContent = isNewRecord ? "Nieuw Rekenrecord!" : "Goed gerekend!";
    el.celebrateSubtitle.textContent = `Je haalde ${state.score} punten! (Beste reeks: ${state.bestStreak}🔥)`;
    el.celebrateRecord.textContent = `🏆 Record Reken-race: ${state.highscores.math} punten`;
    el.celebrateRecord.classList.remove("hidden");
    spoken = isNewRecord
      ? `Super! Een nieuw rekenrecord van ${state.score} punten!`
      : `Goed gerekend! ${state.score} punten!`;
  } else if (state.mode === "quiz") {
    if (state.score > state.highscores.quiz) {
      state.highscores.quiz = state.score;
      isNewRecord = true;
      savePrefs();
    }
    el.celebrateStars.textContent = state.score >= 8 ? "🏆🧠⭐" : "🧠⭐⭐";
    el.celebrateTitle.textContent =
      state.score >= 8 ? "Echte Dierenexpert!" : "Super gedaan!";
    el.celebrateSubtitle.textContent = `Je had ${state.score} van de ${QUIZ_ROUNDS} vragen goed!`;
    el.celebrateRecord.textContent = `🏆 Beste Quizscore: ${state.highscores.quiz} / ${QUIZ_ROUNDS}`;
    el.celebrateRecord.classList.remove("hidden");
    state.solvedInSet.slice(0, 6).forEach((a) => {
      const img = document.createElement("img");
      img.src = `./assets/images/${a.id}.jpg`;
      img.alt = a.name;
      el.celebrateAnimals.appendChild(img);
    });
    spoken = `Super gedaan! Je had ${state.score} van de ${QUIZ_ROUNDS} vragen goed!`;
  } else if (state.mode === "coop") {
    el.celebrateStars.textContent = "👯🏆🎉";
    el.celebrateTitle.textContent = "Samen de schatkist open!";
    el.celebrateSubtitle.textContent = "🐣 Klein en 🚀 Groot hebben alle 6 opdrachten samen gehaald!";
    state.solvedInSet.slice(0, 6).forEach((a) => {
      const img = document.createElement("img");
      img.src = `./assets/images/${a.id}.jpg`;
      img.alt = a.name;
      el.celebrateAnimals.appendChild(img);
    });
    spoken = "Hoera! Jullie hebben samen de schatkist geopend! Super teamwork!";
  } else if (state.mode === "numbers") {
    el.celebrateStars.textContent = "⭐⭐⭐⭐⭐";
    el.celebrateTitle.textContent = "Hoera! Super knap!";
    el.celebrateSubtitle.textContent = "Je hebt alle 5 getallen geraden!";
    state.solvedInSet.forEach((numObj) => {
      const badge = document.createElement("span");
      badge.className = "celebrate-num-badge";
      badge.style.setProperty("--num-color", numObj.color);
      badge.style.setProperty("--num-bg", numObj.bg);
      badge.textContent = numObj.label;
      el.celebrateAnimals.appendChild(badge);
    });
  } else {
    el.celebrateStars.textContent = "⭐⭐⭐⭐⭐";
    el.celebrateTitle.textContent = "Hoera! Super knap!";
    el.celebrateSubtitle.textContent = "Je hebt alle 5 dierengeluiden geraden!";
    state.solvedInSet.forEach((a) => {
      const img = document.createElement("img");
      img.src = `./assets/images/${a.id}.jpg`;
      img.alt = a.name;
      el.celebrateAnimals.appendChild(img);
    });
  }

  refreshHomeStats();
  el.overlayCelebrate.classList.remove("hidden");

  playFanfare();
  launchConfetti(120);
  schedule(() => launchConfetti(80), 500);
  schedule(() => {
    speakDutch(spoken, null, { force: state.mode === "numbers" });
  }, 600);
}

// ==================== ALBUM & DIERENPASPOORT ====================
function renderAlbum(filterWorld = state.albumFilter) {
  state.albumFilter = filterWorld;
  $$(".filter-tab").forEach((t) => t.classList.toggle("active", t.dataset.filter === filterWorld));

  el.albumTitle.textContent = state.tier === "groot" ? "Dierenpaspoort" : "Tik en luister!";
  el.albumProgressText.textContent = `🏆 ${state.collected.length} / ${ANIMALS.length} verzameld`;
  el.albumGrid.innerHTML = "";

  if (filterWorld === "getallen") {
    NUMBERS.forEach((numObj) => {
      const card = document.createElement("button");
      card.className = "album-card";
      card.style.setProperty("--num-color", numObj.color);
      card.style.setProperty("--num-bg", numObj.bg);
      card.innerHTML = `
        <div class="album-number-tile">
          <span class="number-digit">${numObj.label}</span>
          ${dotsMarkup(numObj.id)}
        </div>
        <span class="album-card-label">${numObj.spoken}</span>
      `;
      card.addEventListener("click", () => {
        ensureAudioContext();
        $$(".album-card").forEach((c) => c.classList.remove("playing"));
        card.classList.add("playing");
        playTone(460 + numObj.id * 45, 0, 0.14, 0.11, "triangle");
        speakDutch(numObj.spoken, () => card.classList.remove("playing"), { force: true });
      });
      el.albumGrid.appendChild(card);
    });
    return;
  }

  const list = ANIMALS.filter((a) => a.world === filterWorld);
  list.forEach((animal) => {
    const isCollected = state.collected.includes(animal.id);
    const card = document.createElement("button");
    card.className = `album-card${isCollected ? " collected" : ""}`;
    card.innerHTML = `
      ${isCollected ? '<span class="collected-star" title="Verzameld">⭐</span>' : ""}
      <img src="./assets/images/${animal.id}.jpg" alt="${animal.name}" />
      <span class="album-card-label">${animal.name}</span>
    `;
    card.addEventListener("click", () => {
      if (state.tier === "groot") {
        openPassport(animal);
      } else {
        $$(".album-card").forEach((c) => c.classList.remove("playing"));
        card.classList.add("playing");
        playAnimalSound(animal.id, () => {
          card.classList.remove("playing");
          if (state.activeScreen === "album") speakDutch(animalFullName(animal));
        });
      }
    });
    el.albumGrid.appendChild(card);
  });
}

function openPassport(animal) {
  state.passportAnimal = animal;
  const isCollected = state.collected.includes(animal.id);
  el.passportImg.src = `./assets/images/${animal.id}.jpg`;
  el.passportImg.alt = animal.name;
  el.passportName.textContent = animal.name;
  el.passportHabitat.textContent = `📍 ${animal.habitat}`;
  el.passportFactText.textContent = animal.fact;
  el.passportBadge.textContent = isCollected ? "⭐ Verzameld" : "🔒 Raad mij om te verzamelen!";
  el.passportBadge.classList.toggle("uncollected", !isCollected);
  el.statSpeed.style.width = `${animal.speed * 20}%`;
  el.statSize.style.width = `${animal.size * 20}%`;
  el.statVolume.style.width = `${animal.volume * 20}%`;
  el.overlayPassport.classList.remove("hidden");
  playAnimalSound(animal.id);
}

// ==================== PARENT LOCK (1.1s HOLD) ====================
function setupParentLock() {
  const HOLD_MS = 1100;
  const CIRCUMFERENCE = 120;
  let holdStart = 0;
  let rafId = null;

  const resetRing = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    holdStart = 0;
    el.holdRingProgress.style.strokeDashoffset = String(CIRCUMFERENCE);
  };

  const startHold = (e) => {
    e.preventDefault();
    holdStart = performance.now();
    const step = (now) => {
      const ratio = Math.min(1, (now - holdStart) / HOLD_MS);
      el.holdRingProgress.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - ratio));
      if (ratio >= 1) {
        resetRing();
        openSettings();
      } else {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
  };

  const btn = el.parentLockBtn;
  btn.addEventListener("pointerdown", startHold);
  btn.addEventListener("pointerup", resetRing);
  btn.addEventListener("pointerleave", resetRing);
  btn.addEventListener("pointercancel", resetRing);
}

function openSettings() {
  stopAllAudio();
  $$("#setting-choices button").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.val) === state.choiceCount);
  });
  el.settingVoice.checked = state.voiceEnabled;
  el.settingLabels.checked = state.showLabels;
  el.settingDots.checked = state.showDots;
  el.overlaySettings.classList.remove("hidden");
}

function applyDisplaySettings() {
  document.body.classList.toggle("show-labels", state.showLabels);
  document.body.classList.toggle("hide-dots", !state.showDots);
}

// ==================== PRELOAD & SERVICE WORKER ====================
function preloadAssets() {
  ANIMALS.forEach((a) => {
    const img = new Image();
    img.src = `./assets/images/${a.id}.jpg`;
  });
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
}

// ==================== INIT ====================
function init() {
  loadPrefs();
  setTier(state.tier);
  setWorld(state.world);
  applyDisplaySettings();
  refreshHomeStats();

  // Tier switcher
  $$(".tier-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ensureAudioContext();
      playTone(btn.dataset.tier === "groot" ? 660 : 520, 0, 0.08, 0.08, "sine");
      setTier(btn.dataset.tier);
    });
  });

  // World selection
  $$(".world-card").forEach((card) => {
    card.addEventListener("click", () => {
      ensureAudioContext();
      playTone(580, 0, 0.08, 0.08, "sine");
      setWorld(card.dataset.world);
    });
  });

  // Start buttons
  $("#btn-mode-guess").addEventListener("click", () => startGame("guess"));
  $("#btn-mode-numbers").addEventListener("click", () => startGame("numbers"));
  $("#btn-mode-race").addEventListener("click", () => startGame("race"));
  $("#btn-mode-quiz").addEventListener("click", () => startGame("quiz"));
  $("#btn-mode-math").addEventListener("click", () => startGame("math"));
  $("#btn-mode-coop-klein").addEventListener("click", () => startGame("coop"));
  $("#btn-mode-coop-groot").addEventListener("click", () => startGame("coop"));

  // Game controls
  $("#btn-back-home").addEventListener("click", () => showScreen("home"));

  const replayCurrent = () => {
    if (state.locked && state.mode !== "race") return;
    if (state.mode === "numbers") {
      if (state.targetItem) playNumberPrompt(state.targetItem, true);
    } else if (state.mode === "guess" || state.mode === "race" || (state.mode === "coop" && state.coopSubMode === "guess")) {
      if (state.targetItem) playAnimalSound(state.targetItem.id);
    }
  };
  el.bigSpeaker.addEventListener("click", replayCurrent);
  el.numberSpeaker.addEventListener("click", replayCurrent);
  el.replayTop.addEventListener("click", replayCurrent);

  // Quiz next button
  el.btnQuizNext.addEventListener("click", () => {
    stopAllAudio();
    if (state.roundIndex >= state.totalRounds) {
      showCelebration();
    } else {
      nextRound();
    }
  });

  // Math sub-mode switcher
  $$("#math-mode-pills .math-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      if (state.mode !== "math") return;
      state.mathType = pill.dataset.math;
      savePrefs();
      startGame("math");
    });
  });

  // Celebration actions
  $("#btn-play-again").addEventListener("click", () => startGame(state.mode));
  $("#btn-celebrate-home").addEventListener("click", () => showScreen("home"));

  // Album & Passport
  $("#btn-open-album").addEventListener("click", () => {
    showScreen("album");
    const initTab = state.world === "alles" ? "boerderij" : state.world;
    renderAlbum(initTab);
  });
  $("#btn-album-home").addEventListener("click", () => showScreen("home"));
  $$(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      stopAllAudio();
      renderAlbum(tab.dataset.filter);
    });
  });

  $("#btn-close-passport").addEventListener("click", () => {
    stopAllAudio();
    el.overlayPassport.classList.add("hidden");
  });
  el.overlayPassport.addEventListener("click", (e) => {
    if (e.target === el.overlayPassport) {
      stopAllAudio();
      el.overlayPassport.classList.add("hidden");
    }
  });
  $("#btn-passport-sound").addEventListener("click", () => {
    if (state.passportAnimal) playAnimalSound(state.passportAnimal.id);
  });

  // Parent Settings
  setupParentLock();
  $("#btn-close-settings").addEventListener("click", () => {
    el.overlaySettings.classList.add("hidden");
  });
  el.overlaySettings.addEventListener("click", (e) => {
    if (e.target === el.overlaySettings) el.overlaySettings.classList.add("hidden");
  });

  $$("#setting-choices button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.choiceCount = Number(btn.dataset.val);
      $$("#setting-choices button").forEach((b) => b.classList.toggle("active", b === btn));
      savePrefs();
    });
  });

  el.settingVoice.addEventListener("change", () => {
    state.voiceEnabled = el.settingVoice.checked;
    savePrefs();
  });

  el.settingLabels.addEventListener("change", () => {
    state.showLabels = el.settingLabels.checked;
    applyDisplaySettings();
    savePrefs();
  });

  el.settingDots.addEventListener("change", () => {
    state.showDots = el.settingDots.checked;
    applyDisplaySettings();
    savePrefs();
  });

  $("#btn-reset-stars").addEventListener("click", () => {
    state.totalStars = 0;
    state.collected = [];
    state.highscores = { race: 0, quiz: 0, math: 0 };
    savePrefs();
    refreshHomeStats();
  });

  preloadAssets();
  registerServiceWorker();
}

init();

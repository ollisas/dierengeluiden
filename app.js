/* ============================================================
   Dierengeluiden — Spel-logica (Nederlands, Peuters/Kleuters)
   ============================================================ */

const ANIMALS = [
  // Boerderij (8 dieren)
  { id: "koe", name: "Koe", article: "de", world: "boerderij", soundWord: "Boe!" },
  { id: "hond", name: "Hond", article: "de", world: "boerderij", soundWord: "Waf waf!" },
  { id: "kat", name: "Kat", article: "de", world: "boerderij", soundWord: "Miauw!" },
  { id: "schaap", name: "Schaap", article: "het", world: "boerderij", soundWord: "Bèè!" },
  { id: "paard", name: "Paard", article: "het", world: "boerderij", soundWord: "Hinnik!" },
  { id: "varken", name: "Varken", article: "het", world: "boerderij", soundWord: "Knor knor!" },
  { id: "eend", name: "Eend", article: "de", world: "boerderij", soundWord: "Kwak kwak!" },
  { id: "haan", name: "Haan", article: "de", world: "boerderij", soundWord: "Kukeleku!" },

  // Dierentuin (7 dieren)
  { id: "leeuw", name: "Leeuw", article: "de", world: "dierentuin", soundWord: "Grrr!" },
  { id: "olifant", name: "Olifant", article: "de", world: "dierentuin", soundWord: "Toeeet!" },
  { id: "aap", name: "Aap", article: "de", world: "dierentuin", soundWord: "Oeh oeh!" },
  { id: "kikker", name: "Kikker", article: "de", world: "dierentuin", soundWord: "Kwaak!" },
  { id: "uil", name: "Uil", article: "de", world: "dierentuin", soundWord: "Oehoe!" },
  { id: "wolf", name: "Wolf", article: "de", world: "dierentuin", soundWord: "Awoooo!" },
  { id: "papegaai", name: "Papegaai", article: "de", world: "dierentuin", soundWord: "Kraak!" },
];

const PRAISE_PHRASES = [
  "Goed zo!",
  "Knap hoor!",
  "Super!",
  "Jaaa!",
  "Wat goed!",
  "Bravo!",
];

const ROUNDS_PER_SET = 5;

const STORAGE_KEY = "dierengeluiden_prefs_v1";

// ==================== STATE ====================
const state = {
  world: "boerderij", // 'boerderij' | 'dierentuin' | 'alles'
  mode: "guess", // 'guess' | 'peekaboo'
  choiceCount: 3,
  voiceEnabled: true,
  showLabels: false,
  totalStars: 0,

  // Active game round
  roundIndex: 0,
  targetAnimal: null,
  lastTargetId: null,
  recentQueue: [],
  solvedInSet: [],
  locked: false,
  activeScreen: "home",
  albumFilter: "boerderij",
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
  progressStars: $$("#progress-stars .p-star"),
  stageGuess: $("#stage-guess"),
  stagePeekaboo: $("#stage-peekaboo"),
  bigSpeaker: $("#btn-big-speaker"),
  replayTop: $("#btn-replay-sound"),
  peekabooBox: $("#peekaboo-box"),
  peekabooImg: $("#peekaboo-animal-img"),
  peekabooBanner: $("#peekaboo-banner"),
  feedbackPill: $("#feedback-pill"),
  choicesGrid: $("#choices-grid"),
  albumGrid: $("#album-grid"),
  overlayCelebrate: $("#overlay-celebrate"),
  celebrateAnimals: $("#celebrate-animals"),
  celebrateSubtitle: $("#celebrate-subtitle"),
  overlaySettings: $("#overlay-settings"),
  parentLockBtn: $("#btn-parent-lock"),
  holdRingProgress: $("#hold-ring-progress"),
  settingVoice: $("#setting-voice"),
  settingLabels: $("#setting-labels"),
  confettiCanvas: $("#confetti-canvas"),
};

// ==================== PERSISTENCE ====================
function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (["boerderij", "dierentuin", "alles"].includes(saved.world)) state.world = saved.world;
    if ([2, 3, 4].includes(saved.choiceCount)) state.choiceCount = saved.choiceCount;
    if (typeof saved.voiceEnabled === "boolean") state.voiceEnabled = saved.voiceEnabled;
    if (typeof saved.showLabels === "boolean") state.showLabels = saved.showLabels;
    if (typeof saved.totalStars === "number" && saved.totalStars >= 0) state.totalStars = saved.totalStars;
  } catch (_) {}
}

function savePrefs() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        world: state.world,
        choiceCount: state.choiceCount,
        voiceEnabled: state.voiceEnabled,
        showLabels: state.showLabels,
        totalStars: state.totalStars,
      })
    );
  } catch (_) {}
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
  // Prefer Google Nederlands / nl-NL female/natural voices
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

function stopAllAudio() {
  if (currentAnimalAudio) {
    try {
      currentAnimalAudio.pause();
      currentAnimalAudio.currentTime = 0;
    } catch (_) {}
    currentAnimalAudio = null;
  }
  el.bigSpeaker.classList.remove("playing");
  el.replayTop.classList.remove("playing");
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

  el.bigSpeaker.classList.add("playing");
  el.replayTop.classList.add("playing");
  if (state.mode === "peekaboo" && !el.peekabooBox.classList.contains("revealed")) {
    el.peekabooBox.classList.remove("wiggle");
    void el.peekabooBox.offsetWidth;
    el.peekabooBox.classList.add("wiggle");
  }

  const cleanup = () => {
    if (currentAnimalAudio === audio) {
      el.bigSpeaker.classList.remove("playing");
      el.replayTop.classList.remove("playing");
      currentAnimalAudio = null;
    }
    if (onEnd) onEnd();
  };

  audio.addEventListener("ended", cleanup, { once: true });
  audio.addEventListener("error", cleanup, { once: true });
  audio.play().catch(() => {
    cleanup();
  });
}

function speakDutch(text, onEnd) {
  if (!state.voiceEnabled || !("speechSynthesis" in window)) {
    if (onEnd) schedule(onEnd, 350);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    if (!dutchVoice) pickDutchVoice();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "nl-NL";
    if (dutchVoice) utter.voice = dutchVoice;
    utter.rate = 0.94;
    utter.pitch = 1.08;
    utter.volume = 1.0;

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      if (onEnd) onEnd();
    };

    utter.onend = done;
    utter.onerror = done;
    // Safety fallback in case speechSynthesis hangs on some Android builds
    schedule(done, Math.max(1800, text.length * 95));
    window.speechSynthesis.speak(utter);
  } catch (_) {
    if (onEnd) schedule(onEnd, 350);
  }
}

// Cheerful Web Audio xylophone / chimes (zero harsh sounds!)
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
  // Happy C-E-G-C xylophone chord
  playTone(523.25, 0.0, 0.22, 0.16);
  playTone(659.25, 0.09, 0.22, 0.16);
  playTone(783.99, 0.18, 0.26, 0.18);
  playTone(1046.5, 0.28, 0.42, 0.18);
}

function playGentleBoing() {
  // Soft, playful downward blip (friendly, never scary)
  playTone(360, 0.0, 0.16, 0.11, "sine");
  playTone(290, 0.12, 0.22, 0.1, "sine");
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
const confetti = {
  particles: [],
  rafId: null,
};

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
function getPool(world = state.world) {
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

function animalFullName(animal) {
  return `${animal.article} ${animal.name.toLowerCase()}`;
}

function setWorld(world) {
  state.world = world;
  document.body.classList.remove("world-boerderij", "world-dierentuin", "world-alles");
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
  stopAllAudio();
  state.activeScreen = name;
  Object.entries(screens).forEach(([key, node]) => {
    node.classList.toggle("active", key === name);
  });
  el.overlayCelebrate.classList.add("hidden");
  el.homeStars.textContent = String(state.totalStars);
}

function showFeedback(text, type = "") {
  if (!text) {
    el.feedbackPill.classList.add("hidden");
    return;
  }
  el.feedbackPill.textContent = text;
  el.feedbackPill.className = `feedback-pill ${type}`.trim();
}

function updateProgressStars() {
  el.progressStars.forEach((star, idx) => {
    const filled = idx < state.roundIndex;
    star.textContent = filled ? "★" : "☆";
    star.classList.toggle("filled", filled);
  });
}

// ==================== GAME LOGIC ====================
function startGame(mode) {
  ensureAudioContext();
  state.mode = mode;
  state.roundIndex = 0;
  state.solvedInSet = [];
  state.recentQueue = [];
  showScreen("game");

  el.stageGuess.classList.toggle("hidden", mode !== "guess");
  el.stagePeekaboo.classList.toggle("hidden", mode !== "peekaboo");

  updateProgressStars();
  nextRound();
}

function pickNextTarget() {
  const pool = getPool();
  if (state.recentQueue.length === 0) {
    state.recentQueue = shuffle(pool);
    // Avoid immediate repeat from previous round
    if (state.recentQueue.length > 1 && state.recentQueue[0].id === state.lastTargetId) {
      const first = state.recentQueue.shift();
      state.recentQueue.push(first);
    }
  }
  const target = state.recentQueue.shift();
  state.lastTargetId = target.id;
  return target;
}

function nextRound() {
  clearScheduled();
  stopAllAudio();
  state.locked = false;
  showFeedback("");

  const pool = getPool();
  const target = pickNextTarget();
  state.targetAnimal = target;

  const distractors = shuffle(pool.filter((a) => a.id !== target.id)).slice(0, state.choiceCount - 1);
  const choices = shuffle([target, ...distractors]);

  // Reset Kiekeboe box
  el.peekabooBox.classList.remove("revealed", "wiggle");
  el.peekabooImg.src = `./assets/images/${target.id}.jpg`;
  el.peekabooImg.alt = target.name;
  el.peekabooBanner.textContent = `Kiekeboe! ${target.name}!`;

  // Render choice cards
  el.choicesGrid.className = `choices-grid choices-${choices.length}`;
  el.choicesGrid.innerHTML = "";
  choices.forEach((animal) => {
    const btn = document.createElement("button");
    btn.className = "animal-card";
    btn.dataset.id = animal.id;
    btn.setAttribute("aria-label", animal.name);
    btn.innerHTML = `
      <div class="photo-frame">
        <img src="./assets/images/${animal.id}.jpg" alt="${animal.name}" loading="eager" />
      </div>
      <span class="animal-name">${animal.name}</span>
    `;
    btn.addEventListener("click", () => handleChoice(animal, btn));
    el.choicesGrid.appendChild(btn);
  });

  // Auto-play the target animal's sound after a brief calm pause
  schedule(() => {
    if (state.activeScreen !== "game") return;
    playAnimalSound(target.id);
  }, 320);
}

function handleChoice(chosen, cardEl) {
  if (state.locked) return;
  ensureAudioContext();

  const target = state.targetAnimal;
  if (!target) return;

  if (chosen.id === target.id) {
    // ===== CORRECT! =====
    state.locked = true;
    clearScheduled();
    stopAllAudio();

    cardEl.classList.add("correct");
    $$("#choices-grid .animal-card").forEach((c) => {
      if (c !== cardEl) c.classList.add("dimmed");
    });

    state.roundIndex += 1;
    state.totalStars += 1;
    state.solvedInSet.push(target);
    savePrefs();
    updateProgressStars();
    el.homeStars.textContent = String(state.totalStars);

    const praise = PRAISE_PHRASES[Math.floor(Math.random() * PRAISE_PHRASES.length)];

    if (state.mode === "peekaboo") {
      el.peekabooBox.classList.add("revealed");
      showFeedback(`🎉 Kiekeboe! Dat is ${animalFullName(target)}!`, "good");
    } else {
      showFeedback(`🎉 ${praise} Dat is ${animalFullName(target)}!`, "good");
    }

    playSuccessJingle();
    launchConfetti(60);

    const spokenText =
      state.mode === "peekaboo"
        ? `Kiekeboe! ${praise} Dat is ${animalFullName(target)}!`
        : `${praise} Dat is ${animalFullName(target)}!`;

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(spokenText, () => {
        schedule(() => {
          if (state.activeScreen !== "game") return;
          if (state.roundIndex >= ROUNDS_PER_SET) {
            showCelebration();
          } else {
            nextRound();
          }
        }, 550);
      });
    }, 420);
  } else {
    // ===== TRY AGAIN (zachte feedback, geen straf!) =====
    state.locked = true;
    clearScheduled();
    stopAllAudio();

    cardEl.classList.add("wrong");
    playGentleBoing();
    showFeedback(`Dat is ${animalFullName(chosen)}! Luister nog eens...`, "try-again");

    const promptText =
      state.mode === "peekaboo"
        ? `Dat is ${animalFullName(chosen)}. Wie zit er verstopt?`
        : `Dat is ${animalFullName(chosen)}. Luister nog eens goed!`;

    schedule(() => {
      if (state.activeScreen !== "game") return;
      speakDutch(promptText, () => {
        if (state.activeScreen !== "game") return;
        state.locked = false;
        playAnimalSound(target.id);
      });
    }, 280);
  }
}

function showCelebration() {
  stopAllAudio();
  clearScheduled();
  el.celebrateAnimals.innerHTML = "";
  state.solvedInSet.forEach((a) => {
    const img = document.createElement("img");
    img.src = `./assets/images/${a.id}.jpg`;
    img.alt = a.name;
    el.celebrateAnimals.appendChild(img);
  });
  el.celebrateSubtitle.textContent =
    state.mode === "peekaboo"
      ? "Je hebt alle 5 verstopte dieren gevonden!"
      : "Je hebt alle 5 dierengeluiden geraden!";
  el.overlayCelebrate.classList.remove("hidden");

  playFanfare();
  launchConfetti(120);
  schedule(() => launchConfetti(80), 500);
  schedule(() => {
    speakDutch("Hoera! Super knap gedaan! Wil je nog een keer spelen?");
  }, 650);
}

// ==================== ALBUM (VRIJ ONTDEKKEN) ====================
function renderAlbum(filterWorld = state.albumFilter) {
  state.albumFilter = filterWorld;
  $$(".filter-tab").forEach((t) => t.classList.toggle("active", t.dataset.filter === filterWorld));

  const list = ANIMALS.filter((a) => a.world === filterWorld);
  el.albumGrid.innerHTML = "";
  list.forEach((animal) => {
    const card = document.createElement("button");
    card.className = "album-card";
    card.innerHTML = `
      <img src="./assets/images/${animal.id}.jpg" alt="${animal.name}" />
      <span>${animal.name}</span>
    `;
    card.addEventListener("click", () => {
      $$(".album-card").forEach((c) => c.classList.remove("playing"));
      card.classList.add("playing");
      playAnimalSound(animal.id, () => {
        card.classList.remove("playing");
        if (state.activeScreen === "album") {
          speakDutch(animalFullName(animal));
        }
      });
    });
    el.albumGrid.appendChild(card);
  });
}

// ==================== PARENT LOCK (1.2s HOLD) ====================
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
  el.overlaySettings.classList.remove("hidden");
}

function applyLabelSetting() {
  document.body.classList.toggle("show-labels", state.showLabels);
}

// ==================== PRELOAD ASSETS ====================
function preloadAssets() {
  ANIMALS.forEach((a) => {
    const img = new Image();
    img.src = `./assets/images/${a.id}.jpg`;
  });
}

// ==================== SERVICE WORKER ====================
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }
}

// ==================== INIT & EVENT LISTENERS ====================
function init() {
  loadPrefs();
  setWorld(state.world);
  applyLabelSetting();
  el.homeStars.textContent = String(state.totalStars);

  // World selection
  $$(".world-card").forEach((card) => {
    card.addEventListener("click", () => {
      ensureAudioContext();
      playTone(580, 0, 0.08, 0.08, "sine");
      setWorld(card.dataset.world);
    });
  });

  // Start modes
  $("#btn-mode-guess").addEventListener("click", () => startGame("guess"));
  $("#btn-mode-peekaboo").addEventListener("click", () => startGame("peekaboo"));

  // Game controls
  $("#btn-back-home").addEventListener("click", () => showScreen("home"));

  const replayCurrent = () => {
    if (state.locked || !state.targetAnimal) return;
    playAnimalSound(state.targetAnimal.id);
  };
  el.bigSpeaker.addEventListener("click", replayCurrent);
  el.replayTop.addEventListener("click", replayCurrent);
  el.peekabooBox.addEventListener("click", replayCurrent);

  // Celebration actions
  $("#btn-play-again").addEventListener("click", () => startGame(state.mode));
  $("#btn-celebrate-home").addEventListener("click", () => showScreen("home"));

  // Album
  $("#btn-open-album").addEventListener("click", () => {
    showScreen("album");
    renderAlbum(state.world === "dierentuin" ? "dierentuin" : "boerderij");
  });
  $("#btn-album-home").addEventListener("click", () => showScreen("home"));
  $$(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      stopAllAudio();
      renderAlbum(tab.dataset.filter);
    });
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
    applyLabelSetting();
    savePrefs();
  });

  $("#btn-reset-stars").addEventListener("click", () => {
    state.totalStars = 0;
    el.homeStars.textContent = "0";
    savePrefs();
  });

  preloadAssets();
  registerServiceWorker();
}

init();

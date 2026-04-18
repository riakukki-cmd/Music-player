const tracks = [
  {
    title: "Neon Run",
    artist: "Local Synth Loop",
    src: "./audio/neon-run.wav",
    art: createCover(
      ["#f857a6", "#ff5858"],
      "NEON",
      "RUN"
    ),
  },
  {
    title: "After Dark",
    artist: "Local Synth Loop",
    src: "./audio/after-dark.wav",
    art: createCover(
      ["#00dbde", "#7f00ff"],
      "AFTER",
      "DARK"
    ),
  },
  {
    title: "City Pulse",
    artist: "Local Synth Loop",
    src: "./audio/city-pulse.wav",
    art: createCover(
      ["#f7971e", "#ffd200"],
      "CITY",
      "PULSE"
    ),
  },
  {
    title: "Bassline Heat",
    artist: "Local Synth Loop",
    src: "./audio/bassline-heat.wav",
    art: createCover(
      ["#43cea2", "#185a9d"],
      "BASS",
      "HEAT"
    ),
  },
];

const audio = document.getElementById("audio-player");
const songTitle = document.getElementById("song-title");
const songArtist = document.getElementById("song-artist");
const currentTimeEl = document.getElementById("current-time");
const totalTimeEl = document.getElementById("total-time");
const progressTrack = document.getElementById("progress-track");
const progressFill = document.getElementById("progress-fill");
const progressGlow = document.getElementById("progress-glow");
const progressThumb = document.getElementById("progress-thumb");
const playBtn = document.getElementById("play-btn");
const playLabel = document.getElementById("play-label");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const volumeDownBtn = document.getElementById("volume-down-btn");
const volumeUpBtn = document.getElementById("volume-up-btn");
const volumeSlider = document.getElementById("volume-slider");
const volumeReadout = document.getElementById("volume-readout");
const trackList = document.getElementById("track-list");
const record = document.getElementById("record");
const coverArt = document.getElementById("cover-art");
const waveDisplay = document.getElementById("wave-display");
const microWave = document.getElementById("micro-wave");
const djLights = document.querySelector(".dj-lights");
const showFxBtn = document.getElementById("show-fx-btn");
const showFxLabel = document.getElementById("show-fx-label");
const confettiLayer = document.getElementById("confetti-layer");
const discoBall = document.getElementById("disco-ball");

let currentTrackIndex = 0;
let rafId = null;
let beatFallbackPhase = 0;
let audioContext = null;
let analyser = null;
let sourceNode = null;
let dataArray = null;
let analyserReady = false;
let showFxEnabled = false;
let confettiIntervalId = null;

audio.volume = 0.7;

function createCover(colors, lineOne, lineTwo) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${colors[0]}"/>
          <stop offset="100%" stop-color="${colors[1]}"/>
        </linearGradient>
      </defs>
      <rect width="500" height="500" rx="36" fill="url(#g)"/>
      <circle cx="410" cy="90" r="62" fill="rgba(255,255,255,0.12)"/>
      <circle cx="120" cy="420" r="88" fill="rgba(0,0,0,0.14)"/>
      <text x="50%" y="44%" text-anchor="middle" fill="white" font-size="52" font-family="Orbitron, Arial" letter-spacing="8">${lineOne}</text>
      <text x="50%" y="58%" text-anchor="middle" fill="white" font-size="52" font-family="Orbitron, Arial" letter-spacing="8">${lineTwo}</text>
    </svg>
  `;

  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

function formatTime(time) {
  if (!Number.isFinite(time)) return "0:00";
  const minutes = Math.floor(time / 60);
  const seconds = Math.floor(time % 60)
    .toString()
    .padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function createWaveBars(container, count) {
  container.innerHTML = "";
  const waveLine = document.createElement("span");
  waveLine.className = "wave-line";
  container.appendChild(waveLine);

  for (let index = 0; index < count; index += 1) {
    const bar = document.createElement("span");
    bar.className = "wave-bar";
    bar.style.setProperty("--bar-index", index);
    bar.style.setProperty("--beat-group", index % 5);
    bar.style.setProperty("--base-scale", (0.16 + (index % 4) * 0.03).toFixed(2));
    bar.style.setProperty("--beat-scale", (0.42 + (index % 6) * 0.08).toFixed(2));
    bar.style.transitionDelay = `${index * 6}ms`;
    container.appendChild(bar);
  }
}

function setBeatLevel(level) {
  return level;
}

function updateWaveBars(levels) {
  const allBars = document.querySelectorAll(".wave-bar");
  allBars.forEach((bar, index) => {
    const source = levels[index % levels.length] || 0;
    const pulseWeight = index % 5 === 2 ? 1.35 : index % 5 === 1 || index % 5 === 3 ? 1.05 : 0.82;
    const scale = 0.14 + source * pulseWeight;
    bar.style.setProperty("--live-scale", scale.toFixed(2));
    bar.style.opacity = `${0.45 + source * 0.55}`;
    bar.style.setProperty("--beat-scale", (0.36 + source * 1.1).toFixed(2));
  });
}

function getFallbackLevels() {
  beatFallbackPhase += audio.paused ? 0.02 : 0.12;
  const beat = audio.paused ? 0.08 : 0.24 + (Math.sin(beatFallbackPhase) + 1) * 0.18;
  const displayBars = Array.from({ length: 30 }, (_, index) => {
    const variation = Math.sin(beatFallbackPhase * 1.7 + index * 0.42) * 0.2;
    return Math.max(0.08, beat + variation);
  });
  return displayBars;
}

function ensureAudioAnalysis() {
  if (analyserReady) return;

  try {
    audioContext = new AudioContext();
    sourceNode = audioContext.createMediaElementSource(audio);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    dataArray = new Uint8Array(analyser.frequencyBinCount);

    sourceNode.connect(analyser);
    analyser.connect(audioContext.destination);
    analyserReady = true;
  } catch (error) {
    console.warn("Audio analysis unavailable, using visual fallback.", error);
    analyserReady = false;
  }
}

function sampleAudioLevels() {
  if (!analyserReady || !analyser || !dataArray) {
    return getFallbackLevels();
  }

  analyser.getByteFrequencyData(dataArray);
  const sliceSize = Math.max(1, Math.floor(dataArray.length / 30));
  const levels = [];

  for (let index = 0; index < 30; index += 1) {
    const start = index * sliceSize;
    const slice = dataArray.slice(start, start + sliceSize);
    const average = slice.reduce((sum, value) => sum + value, 0) / (slice.length || 1);
    levels.push(average / 255);
  }

  return levels;
}

function updateVolumeUI() {
  const percent = Math.round(audio.volume * 100);
  volumeSlider.value = String(percent);
  volumeReadout.textContent = `${percent}%`;
}

function updateProgress() {
  const duration = audio.duration || 0;
  const current = audio.currentTime || 0;
  const progress = duration ? (current / duration) * 100 : 0;

  progressFill.style.width = `${progress}%`;
  progressGlow.style.width = `${progress}%`;
  progressThumb.style.left = `${progress}%`;
  currentTimeEl.textContent = formatTime(current);
  totalTimeEl.textContent = formatTime(duration);

  const levels = sampleAudioLevels();
  updateWaveBars(levels);

  if (!audio.paused) {
    rafId = requestAnimationFrame(updateProgress);
  }
}

function stopProgressLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startProgressLoop() {
  stopProgressLoop();
  rafId = requestAnimationFrame(updateProgress);
}

function syncPlayState() {
  const isPlaying = !audio.paused;
  playLabel.textContent = isPlaying ? "Pause" : "Play";
  record.classList.toggle("playing", isPlaying);
  waveDisplay.classList.toggle("playing", isPlaying);
  microWave.classList.toggle("playing", isPlaying);
}

function renderTrackList() {
  trackList.innerHTML = "";

  tracks.forEach((track, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `track-chip${index === currentTrackIndex ? " active" : ""}`;
    button.innerHTML = `
      <div>
        <strong>${track.title}</strong>
        <small>${track.artist}</small>
      </div>
      <span>${String(index + 1).padStart(2, "0")}</span>
    `;
    button.addEventListener("click", () => {
      loadTrack(index);
      playAudio();
    });
    trackList.appendChild(button);
  });
}

function updateTrackDisplay() {
  const track = tracks[currentTrackIndex];
  songTitle.textContent = track.title;
  songArtist.textContent = track.artist;
  coverArt.style.backgroundImage = track.art;

  document.querySelectorAll(".track-chip").forEach((item, index) => {
    item.classList.toggle("active", index === currentTrackIndex);
  });
}

function loadTrack(index) {
  currentTrackIndex = (index + tracks.length) % tracks.length;
  audio.src = tracks[currentTrackIndex].src;
  audio.load();
  progressFill.style.width = "0%";
  progressGlow.style.width = "0%";
  progressThumb.style.left = "0%";
  currentTimeEl.textContent = "0:00";
  totalTimeEl.textContent = "0:00";
  renderTrackList();
  updateTrackDisplay();
}

async function playAudio() {
  ensureAudioAnalysis();

  try {
    if (audioContext?.state === "suspended") {
      await audioContext.resume();
    }
    await audio.play();
  } catch (error) {
    console.error("Playback failed:", error);
  }
}

function togglePlay() {
  if (audio.paused) {
    playAudio();
  } else {
    audio.pause();
  }
}

function seek(event) {
  const rect = progressTrack.getBoundingClientRect();
  const ratio = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
  audio.currentTime = ratio * (audio.duration || 0);
  updateProgress();
}

function setVolume(percent) {
  audio.volume = Math.min(1, Math.max(0, percent / 100));
  updateVolumeUI();
}

function changeVolume(direction) {
  const step = 8;
  const current = Math.round(audio.volume * 100);
  const nextVolume = direction === "up" ? current + step : current - step;
  setVolume(nextVolume);
}

function setupEqKnobs() {
  const knobs = document.querySelectorAll(".eq-knob");

  knobs.forEach((knob, index) => {
    let rotation = -20 + index * 12;
    knob.style.setProperty("--knob-rotation", `${rotation}deg`);

    knob.addEventListener("click", () => {
      rotation += 42;
      if (rotation > 150) rotation = -140;
      knob.style.setProperty("--knob-rotation", `${rotation}deg`);
      knob.classList.add("active");
      window.setTimeout(() => knob.classList.remove("active"), 260);
    });
  });
}

function burstConfetti() {
  if (!confettiLayer) return;

  const colors = ["#ff4faf", "#3ce8ff", "#ffb95a", "#86f7ad", "#ffffff"];
  const burstCount = 34 + Math.floor(Math.random() * 20);

  for (let index = 0; index < burstCount; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.top = `${Math.random() * 78}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--drift-x", `${Math.random() * 520 - 260}px`);
    piece.style.setProperty("--fall-distance", `${28 + Math.random() * 82}vh`);
    piece.style.setProperty("--spin-end", `${Math.random() * 1080 - 540}deg`);
    piece.style.animationDelay = `${Math.random() * 140}ms`;
    piece.style.animationDuration = `${1500 + Math.random() * 1200}ms`;
    piece.style.width = `${10 + Math.random() * 10}px`;
    piece.style.height = `${16 + Math.random() * 18}px`;
    confettiLayer.appendChild(piece);

    window.setTimeout(() => {
      piece.remove();
    }, 3200);
  }
}

function startContinuousConfetti() {
  burstConfetti();

  if (confettiIntervalId !== null) {
    window.clearInterval(confettiIntervalId);
  }

  confettiIntervalId = window.setInterval(() => {
    burstConfetti();
  }, 1800);
}

function stopContinuousConfetti() {
  if (confettiIntervalId !== null) {
    window.clearInterval(confettiIntervalId);
    confettiIntervalId = null;
  }
}

function setShowFxState(enabled) {
  showFxEnabled = enabled;
  djLights?.classList.toggle("show-fx", enabled);
  discoBall?.classList.toggle("active", enabled);
  showFxBtn?.classList.toggle("active", enabled);
  showFxBtn?.setAttribute("aria-pressed", String(enabled));

  if (showFxLabel) {
    showFxLabel.textContent = enabled ? "On" : "Off";
  }

  if (enabled) {
    startContinuousConfetti();
  } else {
    stopContinuousConfetti();
  }
}

function handleKeyboardControls(event) {
  const target = event.target;
  const isTypingContext =
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "BUTTON" ||
      target.isContentEditable);

  if (isTypingContext) return;

  if (event.code === "Space") {
    event.preventDefault();
    togglePlay();
    return;
  }

  if (event.code === "ArrowLeft") {
    event.preventDefault();
    loadTrack(currentTrackIndex - 1);
    playAudio();
    return;
  }

  if (event.code === "ArrowRight") {
    event.preventDefault();
    loadTrack(currentTrackIndex + 1);
    playAudio();
    return;
  }

  if (event.code === "ArrowUp") {
    event.preventDefault();
    changeVolume("up");
    return;
  }

  if (event.code === "ArrowDown") {
    event.preventDefault();
    changeVolume("down");
  }
}

playBtn.addEventListener("click", togglePlay);
prevBtn.addEventListener("click", () => {
  loadTrack(currentTrackIndex - 1);
  playAudio();
});
nextBtn.addEventListener("click", () => {
  loadTrack(currentTrackIndex + 1);
  playAudio();
});
volumeDownBtn.addEventListener("click", () => changeVolume("down"));
volumeUpBtn.addEventListener("click", () => changeVolume("up"));
volumeSlider.addEventListener("input", (event) => {
  setVolume(Number(event.target.value));
});
progressTrack.addEventListener("click", seek);
window.addEventListener("keydown", handleKeyboardControls);
showFxBtn?.addEventListener("click", () => {
  setShowFxState(!showFxEnabled);
});

audio.addEventListener("play", () => {
  syncPlayState();
  startProgressLoop();
});

audio.addEventListener("pause", () => {
  syncPlayState();
  stopProgressLoop();
  updateProgress();
});

audio.addEventListener("loadedmetadata", updateProgress);
audio.addEventListener("ended", () => {
  loadTrack(currentTrackIndex + 1);
  playAudio();
});

createWaveBars(waveDisplay, 28);
createWaveBars(microWave, 14);
setupEqKnobs();
renderTrackList();
loadTrack(currentTrackIndex);
updateVolumeUI();
updateWaveBars(getFallbackLevels());

/* ── Constants ─────────────────────────────────────────────────────────────── */
const FOCUS_DURATION = 25 * 60;   // 1500 seconds
const BREAK_DURATION = 5 * 60;    // 300 seconds
const TICK_INTERVAL  = 1000;      // 1 second
const GRACE_DELAY    = 1500;      // 1.5s pause before auto-starting next session
const RING_CIRCUMFERENCE = 553;   // 2 * π * 88

/* ── State ─────────────────────────────────────────────────────────────────── */
const state = {
  status: 'IDLE',              // IDLE | FOCUS_RUNNING | FOCUS_PAUSED | BREAK_RUNNING | BREAK_PAUSED
  currentType: 'focus',        // 'focus' | 'break'
  timeRemaining: FOCUS_DURATION,
  totalDuration: FOCUS_DURATION,
  sessionsCompleted: 0,
  intervalId: null,
  graceTimeoutId: null,
};

/* ── DOM References ────────────────────────────────────────────────────────── */
const $ = (id) => document.getElementById(id);
const dom = {
  sessionLabel:  $('session-label'),
  timerDisplay:  $('timer-display'),
  progressRing:  $('progress-ring'),
  progressTrack: $('progress-ring-track'),
  sessionCounter: $('session-counter'),
  btnStart:      $('btn-start'),
  btnPause:      $('btn-pause'),
  btnReset:      $('btn-reset'),
  alwaysOnTop:   $('always-on-top'),
};

/* ── Helpers ───────────────────────────────────────────────────────────────── */
function formatTime(seconds) {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function calcProgress() {
  return (state.timeRemaining / state.totalDuration) * RING_CIRCUMFERENCE;
}

/* ── UI Update ─────────────────────────────────────────────────────────────── */
function updateDisplay() {
  const isBreak = state.currentType === 'break';
  const breakSuffix = isBreak ? ' break' : '';

  // Timer text
  dom.timerDisplay.textContent = formatTime(state.timeRemaining);
  dom.timerDisplay.className = 'timer-display' + breakSuffix;

  // Session label
  dom.sessionLabel.textContent = isBreak ? 'Break Time' : 'Focus Time';
  dom.sessionLabel.className = 'session-label' + breakSuffix;

  // Progress ring
  dom.progressRing.setAttribute('stroke-dashoffset', RING_CIRCUMFERENCE - calcProgress());
  dom.progressRing.className = 'progress-ring-fill' + breakSuffix;
  dom.progressTrack.className = 'progress-ring-track' + breakSuffix;

  // Session counter
  dom.sessionCounter.textContent = `Sessions: ${state.sessionsCompleted}`;

  // Button states — Start enabled when IDLE or paused
  dom.btnStart.disabled = !(state.status === 'IDLE' || state.status === 'FOCUS_PAUSED' || state.status === 'BREAK_PAUSED');

  dom.btnPause.disabled = !(state.status === 'FOCUS_RUNNING' || state.status === 'BREAK_RUNNING');
  dom.btnReset.disabled = state.status === 'IDLE';

  // Start button text
  if (state.status === 'IDLE' || state.status === 'FOCUS_PAUSED' || state.status === 'BREAK_PAUSED') {
    dom.btnStart.textContent = state.status === 'IDLE' ? 'Start' : 'Resume';
  } else {
    dom.btnStart.textContent = 'Start';
  }

  // Start button color
  dom.btnStart.className = 'btn btn-primary' + breakSuffix;
}

/* ── Timer Helpers ─────────────────────────────────────────────────────────── */
function clearTimerInterval() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
}

/* ── Timer Core ────────────────────────────────────────────────────────────── */
function tick() {
  state.timeRemaining--;

  if (state.timeRemaining <= 0) {
    sessionComplete();
    return;
  }

  updateDisplay();
}

function startTimer() {
  if (state.intervalId) return;
  state.intervalId = setInterval(tick, TICK_INTERVAL);

  if (state.currentType === 'focus') {
    state.status = 'FOCUS_RUNNING';
  } else {
    state.status = 'BREAK_RUNNING';
  }

  updateDisplay();
}

function pauseTimer() {
  clearTimerInterval();

  if (state.currentType === 'focus') {
    state.status = 'FOCUS_PAUSED';
  } else {
    state.status = 'BREAK_PAUSED';
  }

  updateDisplay();
}

function resetTimer() {
  // Stop interval and any pending grace timeout
  clearTimerInterval();
  if (state.graceTimeoutId) {
    clearTimeout(state.graceTimeoutId);
    state.graceTimeoutId = null;
  }

  state.status = 'IDLE';
  state.currentType = 'focus';
  state.timeRemaining = FOCUS_DURATION;
  state.totalDuration = FOCUS_DURATION;
  // sessionsCompleted unchanged — kept for the session
  updateDisplay();
}

function sessionComplete() {
  // Stop the interval
  clearTimerInterval();

  const wasFocus = state.currentType === 'focus';

  if (wasFocus) {
    state.sessionsCompleted++;
    window.electronAPI.notify('Focus Complete! 🎉', 'Take a 5-minute break.');
  } else {
    window.electronAPI.notify('Break Over! ⏰', 'Time to focus! Start a new session.');
  }

  // Switch session type
  state.currentType = wasFocus ? 'break' : 'focus';
  state.timeRemaining = wasFocus ? BREAK_DURATION : FOCUS_DURATION;
  state.totalDuration = state.timeRemaining;

  // Auto-start next session after grace delay
  state.graceTimeoutId = setTimeout(() => {
    state.graceTimeoutId = null;
    startTimer();
  }, GRACE_DELAY);

  // For the brief moment between sessions, show the next session type in IDLE-like state
  // (the grace timeout visually shows the new time before auto-starting)
  updateDisplay();
}

/* ── Event Handlers ────────────────────────────────────────────────────────── */
function handleStart() {
  startTimer();
}

function handlePause() {
  pauseTimer();
}

function handleReset() {
  resetTimer();
}

async function handleAlwaysOnTop(e) {
  const checked = e.target.checked;
  try {
    await window.electronAPI.setAlwaysOnTop(checked);
  } catch (err) {
    console.warn('Failed to set always-on-top:', err);
  }
}

/* ── Keyboard Shortcuts ────────────────────────────────────────────────────── */
function handleKeydown(e) {
  // Space → Start/Pause
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    if (state.status === 'FOCUS_RUNNING' || state.status === 'BREAK_RUNNING') {
      handlePause();
    } else if (!dom.btnStart.disabled) {
      handleStart();
    }
  }
  // Escape → Reset
  if (e.code === 'Escape' && !e.repeat) {
    e.preventDefault();
    if (!dom.btnReset.disabled) {
      handleReset();
    }
  }
}

/* ── Init ──────────────────────────────────────────────────────────────────── */
async function init() {
  // Restore always-on-top state
  try {
    const atop = await window.electronAPI.getAlwaysOnTop();
    dom.alwaysOnTop.checked = atop;
  } catch (_) {
    /* ignore */
  }

  // Wire up event listeners
  dom.btnStart.addEventListener('click', handleStart);
  dom.btnPause.addEventListener('click', handlePause);
  dom.btnReset.addEventListener('click', handleReset);
  dom.alwaysOnTop.addEventListener('change', handleAlwaysOnTop);
  document.addEventListener('keydown', handleKeydown);

  // Initial render
  updateDisplay();
}

document.addEventListener('DOMContentLoaded', init);

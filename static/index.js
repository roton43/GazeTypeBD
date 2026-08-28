const btns = {
  af:   document.querySelector('.btn-af'),
  gl:   document.querySelector('.btn-gl'),
  mr:   document.querySelector('.btn-mr'),
  sx:   document.querySelector('.btn-sx'),
  yz:   document.querySelector('.btn-yz'),
  dlt:  document.querySelector('.btn-dlt'),
  save: document.querySelector('.btn-save')
};

const inputBox       = document.getElementById('typed-text');
const videoContainer = document.getElementById('webgazer-center');
const targetWordEl   = document.getElementById('target-word');
const progressTextEl = document.getElementById('progress-text');

const MODE = localStorage.getItem('eye_mode') || 'steady';
const DWELL_TO_EXPAND  = MODE === 'fast' ? 520 : 750;
const DWELL_TO_TYPE    = MODE === 'fast' ? 520 : 780;
const DWELL_TO_DELETE  = MODE === 'fast' ? 700 : 1100;
const TYPE_COOLDOWN_MS = MODE === 'fast' ? 350 : 520;

const AUDIO_FEEDBACK   = true;
const POINTER_SIZE    = 40;
const STABLE_MS       = 140;
const GAZE_TIMEOUT_MS = 500;
const MIN_ALPHA       = 0.04;
const MAX_ALPHA       = 0.18;
const VEL_GAIN        = 0.10;

const ROOT_FOLDER     = 'data';
const studentId              = localStorage.getItem('eye_studentId') || 'unknown';
const calibrationCsv         = localStorage.getItem(`eye_calibration_${studentId}`) || '';
const calibrationSamplesJson = localStorage.getItem(`eye_calibration_samples_${studentId}`) || null;

const GROUPS = {
  af:  ['A','B','C','D','E','F'],
  gl:  ['G','H','I','J','K','L'],
  mr:  ['M','N','O','P','Q','R'],
  sx:  ['S','T','U','V','W','X'],
  yz:  ['Y','Z','.',',','!','?']
};

const INITIAL_LABELS = {
  af:  'A–F',
  gl:  'G–L',
  mr:  'M–R',
  sx:  'S–X',
  yz:  'Y–Z?.,!',
  dlt: 'DEL'
};

// Cleaned word list (no trailing spaces)
const wordList = [
  "AMI", "TUMI", "PANI", "BHAT", "KHUDA", "GORAM", "THANDA", "BYATHA", "GHUM", "MA",
  "BABA", "BON", "BHAI", "KHABO", "JOL", "BHALO", "KHARAP", "KOSTO", "SAHAJJO", "DOROZA",
  "JANALA", "ALO", "ANDHAKAR", "HAT", "TV", "MATHA", "PET", "CHOKH", "KAN", "NAK",
  "MUKH", "BUK", "GOLA", "ETA", "SWITCH", "KENO", "KOTHAY", "THIK", "ACHE", "DRUTO",
  "DHIRE", "UPOR", "NICHE", "BAIRE", "ZORE", "DAN", "FAN", "LIGHT", "WIFI", "TAXI"
];

let wordIndex         = 0;
let currentTargetWord = '';

const BENGALI_WORD_MAP = {
  'AMI':'আমি', 'TUI':'তুই', 'SE':'সে', 'TUMI':'তুমি',
  'APNI':'আপনি', 'AMRA':'আমরা', 'TOMRA':'তোমরা',
  'TARA':'তারা', 'ORA':'ওরা',
  'ETA':'এটা', 'OTA':'ওটা', 'EKHANE':'এখানে', 'OKHANE':'ওখানে',
  'KI':'কি', 'KE':'কে', 'KEN':'কেন', 'KOI':'কই',
  'KOTHAY':'কোথায়', 'KOBE':'কবে', 'KOTO':'কতো', 'KEMON':'কেমন',
  'HA':'হ্যাঁ', 'NA':'না', 'HOY':'হয়', 'HOY_NA':'হয় না',
  'BOL':'বলো', 'BOLO':'বলো', 'JAO':'যাও', 'ESHO':'এসো',
  'DAO':'দাও', 'NEO':'নেও', 'DEKHO':'দেখো', 'SHONO':'শোনো',
  'KOR':'কর', 'KORO':'করো', 'JANO':'জানো', 'CHAI':'চাই',
  'KHAO':'খাও', 'PIO':'পিও', 'JABO':'যাবো', 'ASHBO':'আসবো',
  'PARBO':'পারবো', 'LAGBE':'লাগবে',
  'MA':'মা', 'BABA':'বাবা', 'DADA':'দাদা', 'DIDI':'দিদি',
  'BHAI':'ভাই', 'APUR':'আপুর', 'APU':'আপু',
  'PANI':'পানি', 'KHABAR':'খাবার', 'OSUD':'ওষুধ',
  'BARI':'বাড়ি', 'SCHOOL':'স্কুল', 'HOSPITAL':'হাসপাতাল',
  'BHALO':'ভালো', 'KHUB':'খুব', 'BESHI':'বেশি', 'KOM':'কম',
  'BORO':'বড়', 'CHOTO':'ছোট', 'GORUM':'গরম', 'THANDA':'ঠান্ডা',
  'BAJE':'বাজে', 'SUNDER':'সুন্দর', 'KOTHIN':'কঠিন',
  'SALAM':'সালাম', 'ASSALAM':'আস্সালামু আলাইকুম',
  'DHONNOBAD':'ধন্যবাদ', 'SORRY':'সরি', 'PLEASE':'প্লিজ',
  'KEMON_ACHO':'কেমন আছো', 'BHALO_ACH':'ভালো আছি',
  'AJ':'আজ', 'KAL':'কাল', 'RAT':'রাত', 'DIN':'দিন',
  'SHOKAL':'সকাল', 'BIKEL':'বিকেল', 'SONDHA':'সন্ধ্যা',
  'EKHON':'এখন', 'PORE':'পরে', 'AGER':'আগের',
  'BEBHTA':'ব্যথা', 'BETHA':'ব্যথা', 'KHAITE_CHAI':'খেতে চাই',
  'THAKBO':'থাকবো', 'JABEN':'যাবেন', 'DAKUN':'ডাকুন',
  'DOCTOR':'ডাক্তার', 'NURSE':'নার্স',
  '.':'দাড়ি', ',':'কমা', '!':'বিস্ময়', '?':'প্রশ্ন'
};

function romanToBengali(roman) {
  const CONSONANTS = new Set([
    'B','C','D','F','G','H','J','K','L','M','N','P','Q','R','S','T','V','W','X','Y','Z'
  ]);
  const IND_VOWEL = { 'A':'আ', 'E':'এ', 'I':'ই', 'O':'ও', 'U':'উ' };
  const DEP_VOWEL = { 'A':'া', 'E':'ে', 'I':'ি', 'O':'ো', 'U':'ু' };
  const CONS = {
    'B':'ব', 'C':'ক', 'D':'দ', 'F':'ফ', 'G':'গ', 'H':'হ', 'J':'জ',
    'K':'ক', 'L':'ল', 'M':'ম', 'N':'ন', 'P':'প', 'Q':'ক', 'R':'র',
    'S':'স', 'T':'ত', 'V':'ভ', 'W':'ও', 'X':'ক্স', 'Y':'য', 'Z':'জ'
  };
  const DIGRAPHS = {
    'BHH':'ভ্ভ', 'CHH':'ছ', 'KHH':'খ', 'GHH':'ঘ', 'JHH':'ঝ',
    'PHH':'ফ',  'DHH':'ঢ', 'THH':'ঠ',
    'BH':'ভ', 'CH':'চ', 'DH':'ধ', 'GH':'ঘ', 'JH':'ঝ',
    'KH':'খ', 'PH':'ফ', 'SH':'শ', 'TH':'থ', 'NG':'ঙ', 'NY':'ঞ',
    'KT':'ক্ত', 'ND':'ন্দ', 'NGG':'ঙ্গ', 'NN':'ন্ন', 'MM':'ম্ম',
    'LL':'ল্ল', 'RR':'র্র', 'SK':'স্ক', 'SP':'স্প', 'ST':'স্ত', 'SN':'স্ন'
  };

  const s = roman.toUpperCase();
  let out = '';
  let i = 0;

  while (i < s.length) {
    if (s[i] === ' ') { out += ' '; i++; continue; }

    let matched = false;
    for (const len of [3, 2]) {
      if (i + len <= s.length) {
        const sub = s.substring(i, i + len);
        if (DIGRAPHS[sub]) { out += DIGRAPHS[sub]; i += len; matched = true; break; }
      }
    }
    if (matched) continue;

    const ch = s[i];
    if (IND_VOWEL[ch]) {
      const atWordStart = (i === 0 || s[i - 1] === ' ');
      const prevIsConsonant = CONSONANTS.has(s[i - 1]) || (i >= 2 && DIGRAPHS[s.substring(i - 2, i)]);
      if (atWordStart || !prevIsConsonant) {
        out += IND_VOWEL[ch];
      } else {
        out += DEP_VOWEL[ch];
      }
      i++;
      continue;
    }

    if (CONS[ch]) { out += CONS[ch]; i++; continue; }
    out += ch; i++;
  }
  return out;
}

function wordToBengali(word) {
  const key = word.toUpperCase().trim();
  return BENGALI_WORD_MAP[key] || romanToBengali(key);
}

function phraseToBengali(phrase) {
  return (phrase || '').trim().split(/\s+/).map(w => wordToBengali(w)).join(' ');
}

// ─── AUDIO SYSTEM ────────────────────────────────────────────────────
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playBeep(freq = 880, type = 'sine', duration = 0.1) {
  if (!AUDIO_FEEDBACK) return;
  try {
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    console.warn('[Audio] Beep failed:', e);
  }
}

function playClickSound() {
  playBeep(880, 'sine', 0.05);
}

function playSuccessSound() {
  playBeep(523.25, 'sine', 0.1); // C5
  setTimeout(() => playBeep(659.25, 'sine', 0.2), 100); // E5
}
// ─────────────────────────────────────────────────────────────────────

// ─── SERVER-SIDE TTS SYSTEM ──────────────────────────────────────────
// Replaces the broken browser SpeechSynthesis with a Python backend call

async function speakBengali(typedPhrase, onEnd) {
  if (!typedPhrase || !typedPhrase.trim()) {
    if (onEnd) onEnd();
    return;
  }

  const bengaliText = phraseToBengali(typedPhrase);
  if (!bengaliText.trim()) {
    if (onEnd) onEnd();
    return;
  }

  console.log('[TTS] Requesting server audio for:', bengaliText);

  try {
    // Call the Python backend
    const response = await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        text: bengaliText, 
        lang: 'bn' // Force Bengali voice on server
      })
    });

    if (response.ok) {
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      
      audio.onended = () => {
        URL.revokeObjectURL(url); // Clean up memory
        console.log('[TTS] Audio finished.');
        if (onEnd) onEnd();
      };
      
      audio.onerror = (e) => {
        console.error('[TTS] Audio playback error:', e);
        playSuccessSound(); // Fallback to beep
        if (onEnd) onEnd();
      };

      // Play the audio
      audio.play().catch(e => {
        console.error('[TTS] Play blocked (interaction needed?):', e);
        playSuccessSound();
        if (onEnd) onEnd();
      });
      
    } else {
      throw new Error('Server TTS failed');
    }
  } catch (e) {
    console.error('[TTS] Fetch error:', e);
    playSuccessSound(); // Fallback to beep if server fails
    if (onEnd) onEnd();
  }
}

function announceTyped(typed) {
  let flash = document.getElementById('tts-flash');
  if (!flash) {
    flash = document.createElement('div');
    flash.id = 'tts-flash';
    document.body.appendChild(flash);
  }

  const bengali = phraseToBengali(typed);
  flash.innerHTML =
    `<div style="font-size:0.65em;opacity:0.8;margin-bottom:4px">আপনি টাইপ করেছেন</div>` +
    `<div style="font-size:1.4em;font-weight:600;">${typed}</div>` +
    `<div style="font-size:1.2em;color:#ffe066;margin-top:4px;">${bengali}</div>`;

  flash.classList.add('visible');
  setTimeout(() => flash.classList.remove('visible'), 2800);

  speakBengali(typed, () => {
    console.log('[TTS] Finished.');
  });
}

// ─── MAIN LOGIC ──────────────────────────────────────────────────────
let wordCompleted    = false;
let gazePointer      = null;
let dwellCircle      = null;
let typedText        = '';
let expandedGroup    = null;
let currentFocus     = null;
let focusStart       = 0;
let cooldownUntil    = 0;
let lastCandidateKey = null;
let candidateSince   = 0;
let latestGaze       = null;
let lastGazeTs       = 0;
let validStreak      = 0;
const MIN_VALID_STREAK = 5;

let smoothX = null, smoothY = null, lastSmoothTs = null;
let gazeRawBuffer = [];
let gazeData      = [];
let eventLog      = [];
let lastCommitted = { ts: null, char: '', key: '', typed: '' };
let lastFocusLogged = null;

let manualInteractionActive = false;
let gazeSuppressedUntil     = 0;
let smoothingWarmupUntil    = 0;

let recorder       = null;
let recordedChunks = [];
const masterZip = new JSZip();
let masterHasMeta = false;
let sessionCount  = 0;

let adaptiveBuffer = [];
const ADAPTIVE_BATCH_SIZE        = 80;
const ADAPTIVE_TRAIN_DEBOUNCE_MS = 4000;
let adaptiveTrainTimer = null;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function isValidGaze(prev, curr) {
  if (!prev) return true;
  return Math.hypot(curr.x - prev.x, curr.y - prev.y) <
         0.9 * Math.max(window.innerWidth, window.innerHeight);
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildCsv(header, rows) {
  return ['sep=,', header.join(','), ...rows.map(r => r.map(csvEscape).join(','))]
    .join('\r\n') + '\r\n';
}

function logEvent(type, payload = {}) {
  const ts  = Date.now();
  const row = {
    ts, type,
    target:        currentTargetWord || '',
    typed:         typedText         || '',
    expandedGroup: expandedGroup     || '',
    currentFocus:  currentFocus      || '',
    ...payload
  };
  eventLog.push(row);

  if (type === 'char_commit' || type === 'delete_commit') {
    lastCommitted = { ts, char: row.char || '', key: row.key || '', typed: row.after ?? typedText ?? '' };
  }
}

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function getGroupForChar(ch) {
  if (!ch) return '';
  const upper = ch.toUpperCase();
  for (const [k, chars] of Object.entries(GROUPS)) {
    if (chars.includes(upper)) return k;
  }
  return '';
}

function getTargetChar() {
  if (!currentTargetWord || wordCompleted) return '';
  return currentTargetWord[typedText.length] || '';
}

function getTargetGroup() {
  return getGroupForChar(getTargetChar());
}

function createPointer() {
  if (gazePointer) return;

  gazePointer = document.createElement('div');
  Object.assign(gazePointer.style, {
    position: 'fixed', width: POINTER_SIZE + 'px', height: POINTER_SIZE + 'px',
    borderRadius: '50%', background: 'rgba(255,50,50,0.95)',
    border: '2px solid #fff', pointerEvents: 'none', zIndex: '9999',
    display: 'none', opacity: '1', transition: 'opacity 0.15s linear'
  });
  document.body.appendChild(gazePointer);

  dwellCircle = document.createElement('div');
  Object.assign(dwellCircle.style, {
    position: 'fixed', width: '40px', height: '40px',
    borderRadius: '50%', border: '6px solid rgba(111,106,5,0.85)',
    boxShadow: '0 0 10px rgba(111,106,5,0.8)', transform: 'scale(0)',
    pointerEvents: 'none', zIndex: '9998',
    transition: 'transform 0.08s linear, border-color .12s linear'
  });
  document.body.appendChild(dwellCircle);
}

function showDwellProgress(ex, ey, p) {
  const color = `hsl(${p * 120}, 100%, 50%)`;
  Object.assign(dwellCircle.style, {
    left: (ex - 22) + 'px', top: (ey - 22) + 'px',
    borderColor: color, transform: `scale(${Math.max(0.32, p)})`
  });
}

function hideDwellProgress() {
  if (dwellCircle) dwellCircle.style.transform = 'scale(0)';
}

function clearHighlights() {
  for (const k in btns) btns[k].classList.remove('active');
}

function setFocus(key) {
  if (key !== lastFocusLogged) { logEvent('focus', { key: key ?? '' }); lastFocusLogged = key; }
  currentFocus = key; focusStart = Date.now();
  clearHighlights(); hideDwellProgress();
  if (key && btns[key]) btns[key].classList.add('active');
}

function collapseGroups() {
  expandedGroup = null;
  for (const k in btns) {
    if (k === 'save') continue;
    btns[k].classList.remove('expanded');
    btns[k].textContent = INITIAL_LABELS[k] || '';
  }
  logEvent('group_collapse', {});
  currentFocus = null; lastFocusLogged = null;
  lastCandidateKey = null; candidateSince = 0;
  hideDwellProgress();
}

function expandGroup(key) {
  expandedGroup = key;
  const letters = GROUPS[key];
  Object.keys(btns).forEach((k, i) => {
    if (k === 'save') return;
    btns[k].textContent = letters && letters[i] ? letters[i] : '';
    btns[k].classList.add('expanded');
  });

  const tChar = getTargetChar();
  const tGroup = getTargetGroup();
  const isCorrect = (key === tGroup);

  logEvent('group_expand', {
    key,
    target_char: tChar,
    target_group: tGroup,
    is_correct: isCorrect
  });

  currentFocus = null; lastFocusLogged = null;
  lastCandidateKey = null; candidateSince = 0;
  focusStart = Date.now(); hideDwellProgress();
  cooldownUntil = Date.now() + 250;
}

function getButtonByPoint(x, y) {
  for (const key in btns) {
    const r = btns[key].getBoundingClientRect();
    const PAD = 12;
    if (x >= r.left - PAD && x <= r.right  + PAD &&
        y >= r.top  - PAD && y <= r.bottom + PAD) return key;
  }
  return null;
}

function triggerTyping(key) {
  if (wordCompleted) return;
  if (lastCommitted.ts && Date.now() - lastCommitted.ts < 300) return;
  if (!expandedGroup) return;

  const ch = btns[key].textContent.trim();
  if (!ch) return;

  const before = typedText;
  const targetChar = getTargetChar();
  const isCorrect = (ch === targetChar);

  typedText   += ch;
  inputBox.value = typedText;

  logEvent('char_commit', {
    key,
    char: ch,
    before,
    after: typedText,
    target_char: targetChar,
    is_correct: isCorrect
  });

  playClickSound();

  gazePointer.style.transform = 'scale(0.82)';
  setTimeout(() => { gazePointer.style.transform = 'scale(1)'; }, 120);

  if (typedText.length >= currentTargetWord.length) {
    wordCompleted = true;
    collapseGroups();
    cooldownUntil = Date.now() + 1000;
    announceTyped(typedText);
    setTimeout(() => autoFinalizeCurrentWord(), 700);
    return;
  }

  const rect    = btns[key].getBoundingClientRect();
  const centerX = rect.left + rect.width  / 2;
  const centerY = rect.top  + rect.height / 2;

  gazeData
    .slice(-120)
    .filter(s => getButtonByPoint(s.x, s.y) === key)
    .slice(-35)
    .forEach(s => {
      adaptiveBuffer.push({ ts: s.ts, x: s.x, y: s.y, targetX: centerX, targetY: centerY });
      try { webgazer.recordScreenPosition(centerX, centerY, 'typed'); } catch (_) {}
    });

  scheduleAdaptiveTrain();
  collapseGroups();
  cooldownUntil = Date.now() + TYPE_COOLDOWN_MS;
}

function triggerDelete() {
  if (!typedText.length || wordCompleted) return;

  const before = typedText;
  typedText = typedText.slice(0, -1);
  inputBox.value = typedText;

  const lastEvent = eventLog.slice().reverse().find(e => e.type === 'char_commit');
  const wasWrong = lastEvent ? lastEvent.is_correct === false : false;

  logEvent('delete_commit', {
    key: 'dlt',
    before,
    after: typedText,
    corrected_wrong_char: wasWrong
  });

  wordCompleted = false;
  cooldownUntil = Date.now() + TYPE_COOLDOWN_MS;
  focusStart = Date.now();
  hideDwellProgress();

  if (gazePointer) {
    gazePointer.style.background = 'rgba(255,100,100,1)';
    setTimeout(() => gazePointer.style.background = 'rgba(255,50,50,0.95)', 150);
  }
}

function scheduleAdaptiveTrain() {
  if (adaptiveTrainTimer) clearTimeout(adaptiveTrainTimer);
  adaptiveTrainTimer = setTimeout(async () => {
    if (adaptiveBuffer.length >= ADAPTIVE_BATCH_SIZE) {
      adaptiveBuffer.forEach(s => {
        try { webgazer.recordScreenPosition(s.targetX, s.targetY, 'adapt'); } catch (_) {}
      });
      try {
        await webgazer.trainRidge();
        logEvent('adaptive_train', { n_samples: adaptiveBuffer.length });
      } catch (e) {
        logEvent('adaptive_train_error', { error: String(e) });
      }
      adaptiveBuffer = [];
    }
  }, ADAPTIVE_TRAIN_DEBOUNCE_MS);
}

function setTargetWordByIndex(i) {
  currentTargetWord = wordList[i] || '';
  if (targetWordEl)   targetWordEl.textContent   = currentTargetWord;
  if (progressTextEl) progressTextEl.textContent = `(${i + 1} / ${wordList.length})`;
  logEvent('target_word_set', { target: currentTargetWord, word_index: i + 1 });
}

function ensureFaceGuideInsideTypingBox() {
  if (!videoContainer || videoContainer.querySelector('#typing-face-guide')) return;
  const g = document.createElement('div');
  g.id = 'typing-face-guide';
  videoContainer.appendChild(g);
}

function reattachWebgazerElements() {
  const wrapper = document.getElementById('webgazerVideoContainer');
  if (wrapper) wrapper.style.display = 'none';

  const video   = document.getElementById('webgazerVideoFeed');
  const overlay = document.getElementById('webgazerFaceOverlay') ||
                  document.getElementById('webgazerVideoCanvas');
  const fb      = document.getElementById('webgazerFaceFeedbackBox');
  if (fb) fb.style.display = 'none';

  if (video && videoContainer) {
    videoContainer.innerHTML = '';
    [video, overlay].forEach(el => {
      if (!el) return;
      Object.assign(el.style, {
        position: 'absolute', top: '0', left: '0',
        width: '100%', height: '100%', objectFit: 'cover', border: '0'
      });
      if (el.tagName === 'CANVAS') el.style.transform = 'scaleX(-1)';
      videoContainer.appendChild(el);
    });
    videoContainer.style.position = 'relative';
    videoContainer.style.overflow = 'hidden';
    ensureFaceGuideInsideTypingBox();
  }
}

function attachWebgazerVideoReliable() {
  [400, 1100, 2200].forEach(ms => setTimeout(reattachWebgazerElements, ms));
}

async function startRecorderFromWebgazerVideo() {
  recordedChunks = [];
  const videoEl = document.getElementById('webgazerVideoFeed');
  if (!videoEl) { logEvent('recorder_error', { error: 'video element missing' }); return; }

  let stream = null;
  try {
    if (videoEl.captureStream)         stream = videoEl.captureStream(30);
    else if (videoEl.mozCaptureStream) stream = videoEl.mozCaptureStream(30);
  } catch (_) {}

  if (!stream) { logEvent('recorder_warn', { warning: 'captureStream not supported' }); return; }

  let opts = { mimeType: 'video/webm; codecs=vp9' };
  try { recorder = new MediaRecorder(stream, opts); }
  catch (_) { recorder = new MediaRecorder(stream); }

  recorder.ondataavailable = ev => { if (ev.data?.size) recordedChunks.push(ev.data); };
  recorder.start();
  logEvent('recorder_start', { mode: 'captureStream' });
}

async function startWebGazerOnce() {
  if (document.getElementById('webgazerVideoFeed')) return;

  await webgazer
    .setRegression('weightedRidge')
    .setTracker('TFFacemesh')
    .begin();

  webgazer.showVideoPreview(true);
  webgazer.showPredictionPoints(false);

  attachWebgazerVideoReliable();

  if (calibrationSamplesJson) {
    try {
      const samples = JSON.parse(calibrationSamplesJson);
      samples.forEach(s => {
        try { webgazer.recordScreenPosition(s.targetX, s.targetY, 'cal'); } catch (_) {}
      });
      await webgazer.trainRidge();
      logEvent('calibration_loaded', { n_samples: samples.length });
    } catch (e) { logEvent('calibration_load_error', { error: String(e) }); }
  } else {
    logEvent('calibration_missing', {});
  }

  webgazer.setGazeListener(data => {
    if (!data || isNaN(data.x) || isNaN(data.y)) { validStreak = 0; return; }

    const g = { ts: Date.now(), x: data.x, y: data.y };
    if (!isValidGaze(latestGaze, g)) { validStreak = 0; return; }

    if (++validStreak >= MIN_VALID_STREAK) {
      latestGaze = g; lastGazeTs = g.ts;
      if (gazePointer) gazePointer.style.display = 'block';
    }
  });

  logEvent('webgazer_start', { tracker: 'TFFacemesh', regression: 'weightedRidge' });
}

function dynamicAlpha(prevX, prevY, x, y, dt) {
  if (prevX === null) return Date.now() < smoothingWarmupUntil ? MIN_ALPHA : MAX_ALPHA;
  const speed = Math.hypot(x - prevX, y - prevY) / Math.max(1, dt);
  return clamp(MIN_ALPHA + VEL_GAIN * Math.sqrt(speed < 0.12 ? speed * 0.6 : speed),
               MIN_ALPHA, MAX_ALPHA);
}

function showBanner(html, duration = 3000) {
  let b = document.getElementById('app-banner');
  if (!b) {
    b = document.createElement('div');
    b.id = 'app-banner';
    b.style.cssText =
      'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:30000;' +
      'background:#1a1a1a;color:#fff;padding:14px 28px;border-radius:10px;' +
      'font-family:sans-serif;font-size:1.05em;box-shadow:0 4px 20px rgba(0,0,0,0.35);' +
      'opacity:0;transition:opacity .3s;pointer-events:none;text-align:center;';
    document.body.appendChild(b);
  }
  b.innerHTML = html;
  b.style.opacity = '1';
  clearTimeout(b._t);
  b._t = setTimeout(() => b.style.opacity = '0', duration);
}

function uiLoop() {
  const now = Date.now();

  if (manualInteractionActive || now < gazeSuppressedUntil) {
    if (gazePointer) { gazePointer.style.display = 'block'; gazePointer.style.opacity = '0.15'; }
    return requestAnimationFrame(uiLoop);
  }

  if (!latestGaze || now - lastGazeTs > GAZE_TIMEOUT_MS) {
    if (gazePointer) gazePointer.style.opacity = '0.25';
    clearHighlights(); hideDwellProgress();
    currentFocus = null; lastFocusLogged = null;
    lastCandidateKey = null; candidateSince = 0;
    return requestAnimationFrame(uiLoop);
  }

  const W  = window.innerWidth, H = window.innerHeight;
  const rX = clamp(latestGaze.x, 0, W), rY = clamp(latestGaze.y, 0, H);

  const dt = lastSmoothTs ? Math.max(1, now - lastSmoothTs) : 16;

  gazeRawBuffer.push({ x: rX, y: rY });
  if (gazeRawBuffer.length > 3) gazeRawBuffer.shift();

  const medX = median(gazeRawBuffer.map(p => p.x));
  const medY = median(gazeRawBuffer.map(p => p.y));

  const a  = dynamicAlpha(smoothX, smoothY, medX, medY, dt);
  smoothX      = smoothX === null ? medX : smoothX + a * (medX - smoothX);
  smoothY      = smoothY === null ? medY : smoothY + a * (medY - smoothY);
  lastSmoothTs = now;

  const x = clamp(smoothX, 0, W), y = clamp(smoothY, 0, H);
  smoothX = clamp(smoothX, x - 60, x + 60);
  smoothY = clamp(smoothY, y - 60, y + 60);

  const x2 = clamp(smoothX, 0, W), y2 = clamp(smoothY, 0, H);

  const EDGE = 24;
  const ex   = clamp(x2, EDGE, W - EDGE);
  const ey   = clamp(y2, EDGE, H - EDGE);

  gazePointer.style.display = 'block';
  gazePointer.style.opacity = '1';
  gazePointer.style.left    = (x2 - POINTER_SIZE / 2) + 'px';
  gazePointer.style.top     = (y2 - POINTER_SIZE / 2) + 'px';

  const tChar  = getTargetChar();
  const tGroup = getTargetGroup();

  gazeData.push({
    ts: now, x: x2, y: y2,
    target: currentTargetWord, typed_so_far: typedText,
    target_char: tChar,
    target_group: tGroup,
    focus_key: currentFocus || '',
    expanded_group: expandedGroup || '',
    is_correct_group: currentFocus === tGroup,
    is_correct_char: expandedGroup && currentFocus ? (btns[currentFocus]?.textContent?.trim() === tChar) : false,
    last_char_ts: lastCommitted.ts || '', last_char: lastCommitted.char,
    last_key: lastCommitted.key
  });

  if (gazeData.length > 20000) gazeData.splice(0, gazeData.length - 20000);

  if (now < cooldownUntil) return requestAnimationFrame(uiLoop);

  const rawKey = getButtonByPoint(ex, ey);
  const key = rawKey;

  if (key !== lastCandidateKey) {
    lastCandidateKey = key; candidateSince = now;
    return requestAnimationFrame(uiLoop);
  }

  if (key && now - candidateSince < STABLE_MS) return requestAnimationFrame(uiLoop);

  if (key && currentFocus !== key) setFocus(key);

  if (!key) {
    currentFocus = null; clearHighlights(); hideDwellProgress();
    return requestAnimationFrame(uiLoop);
  }

  const elapsed = now - focusStart;

  if (!expandedGroup) {
    if (key === 'dlt') {
      if (typedText.length > 0) {
        showDwellProgress(ex, ey, Math.min(elapsed / DWELL_TO_DELETE, 1));
        if (elapsed >= DWELL_TO_DELETE) triggerDelete();
      } else {
        hideDwellProgress();
      }
    } else if (key !== 'save') {
      showDwellProgress(ex, ey, Math.min(elapsed / DWELL_TO_EXPAND, 1));
      if (elapsed >= DWELL_TO_EXPAND) {
        expandGroup(key);
        cooldownUntil = now + 120;
      }
    }
  } else {
    showDwellProgress(ex, ey, Math.min(elapsed / DWELL_TO_TYPE, 1));
    if (key !== currentFocus) {
      if (Math.hypot(rX - x2, rY - y2) > 16) setFocus(key);
      return requestAnimationFrame(uiLoop);
    }
    if (elapsed >= DWELL_TO_TYPE) triggerTyping(key);
  }

  requestAnimationFrame(uiLoop);
}

function buildAttemptTimeline(log) {
  const commits = log.filter(e => e.type === 'char_commit' || e.type === 'delete_commit')
                     .sort((a, b) => a.ts - b.ts);

  let idx = 0;
  const tl = [{
    idx: 0,
    ts: -Infinity,
    end_ts: Infinity,
    char: '',
    key: '',
    type: 'start',
    before: '',
    after: '',
    target_char: currentTargetWord[0] || '',
    target_group: getGroupForChar(currentTargetWord[0]) || ''
  }];

  for (const c of commits) {
    if (c.type === 'char_commit') {
      tl[tl.length - 1].end_ts = c.ts;
      idx++;
      const nextTarget = currentTargetWord[idx] || '';
      tl.push({
        idx: idx,
        ts: c.ts,
        end_ts: Infinity,
        char: c.char,
        key: c.key,
        type: c.type,
        before: c.before || '',
        after: c.after || '',
        target_char: nextTarget,
        target_group: getGroupForChar(nextTarget)
      });
    } else if (c.type === 'delete_commit') {
      tl[tl.length - 1].end_ts = c.ts;
      idx = Math.max(0, idx - 1);
      const nextTarget = currentTargetWord[idx] || '';
      tl.push({
        idx: idx,
        ts: c.ts,
        end_ts: Infinity,
        char: 'DEL',
        key: c.key,
        type: c.type,
        before: c.before || '',
        after: c.after || '',
        target_char: nextTarget,
        target_group: getGroupForChar(nextTarget)
      });
    }
  }
  return tl;
}

function alignSamplesToTimeline(samples, tl) {
  let j = 0;
  return samples.map(s => {
    while (j + 1 < tl.length && tl[j + 1].ts <= s.ts) j++;
    const t = tl[j];
    return {
      ts: s.ts, x: s.x, y: s.y,
      target: s.target, typed_so_far: s.typed_so_far,
      target_char: t.target_char || '',
      target_group: t.target_group || '',
      char_index: t.idx,
      label_char: t.char,
      label_event_ts: t.ts === -Infinity ? '' : t.ts,
      label_event_type: t.type,
      gaze_focus_key: s.focus_key || '',
      gaze_expanded_group: s.expanded_group || '',
      gaze_is_correct_group: s.is_correct_group,
      gaze_is_correct_char: s.is_correct_char
    };
  });
}

function computeSessionQuality(gd, evLog) {
  if (!gd?.length) return { n_samples: 0, jump_ratio: 0 };

  let jumps = 0;
  for (let i = 1; i < gd.length; i++)
    if (Math.hypot(gd[i].x - gd[i-1].x, gd[i].y - gd[i-1].y) > 150) jumps++;

  let wrongGroupExpansions = 0;
  let wrongCharsTyped = 0;
  let wrongGroupDwell = 0;
  let correctGroupDwell = 0;

  if (evLog) {
    for (const e of evLog) {
      if (e.type === 'group_expand' && e.is_correct === false) wrongGroupExpansions++;
      if (e.type === 'char_commit' && e.is_correct === false) wrongCharsTyped++;
    }
  }

  for (let i = 1; i < gd.length; i++) {
    const dt = gd[i].ts - gd[i-1].ts;
    if (gd[i].is_correct_group) correctGroupDwell += dt;
    else if (gd[i].focus_key && gd[i].focus_key !== 'save' && gd[i].focus_key !== 'dlt') wrongGroupDwell += dt;
  }

  return {
    n_samples: gd.length,
    jump_ratio: jumps / gd.length,
    wrong_group_expansions: wrongGroupExpansions,
    wrong_chars_typed: wrongCharsTyped,
    wrong_group_dwell_ms: wrongGroupDwell,
    correct_group_dwell_ms: correctGroupDwell
  };
}

function ensureMasterMeta() {
  if (masterHasMeta) return;
  const root = masterZip.folder(ROOT_FOLDER).folder(studentId);
  const meta = {
    ...JSON.parse(localStorage.getItem('eye_metadata') || '{}'),
    ...JSON.parse(localStorage.getItem(`eye_calibration_meta_${studentId}`) || '{}')
  };
  root.file('meta_data.json', JSON.stringify(meta, null, 2));

  const cal = root.folder('calibration');
  if (calibrationCsv)         cal.file('calibration.csv', calibrationCsv);
  if (calibrationSamplesJson) cal.file('calibration_samples.json', calibrationSamplesJson);

  masterHasMeta = true;
}

async function addWordSessionToMaster(idx, label, gCsv, eCsv, aCsv, jsonl, vBlob) {
  ensureMasterMeta();
  const f = masterZip.folder(ROOT_FOLDER).folder(studentId).folder(label);
  f.file('gaze_enriched.csv',   gCsv);
  f.file('events.csv',          eCsv);
  f.file('aligned_samples.csv', aCsv);
  f.file('sequence.jsonl',      jsonl + '\r\n');
  if (vBlob) f.file('video.webm', vBlob);
  f.file('labels.txt', `target: ${currentTargetWord}\nfinal_typed: ${typedText}\n`);
}

async function autoFinalizeCurrentWord() {
  logEvent('auto_word_complete', {});

  let videoBlob = null;
  if (recorder?.state !== 'inactive') {
    recorder.stop();
    await new Promise(r => setTimeout(r, 300));
    if (recordedChunks.length) videoBlob = new Blob(recordedChunks, { type: 'video/webm' });
  }

  sessionCount++;

  const gazeRows = gazeData.map(s => [
    s.ts, s.x, s.y, s.target, s.typed_so_far,
    s.target_char, s.target_group,
    s.focus_key, s.expanded_group, s.is_correct_group, s.is_correct_char,
    s.last_char_ts, s.last_char, s.last_key
  ]);

  const gazeCsv = buildCsv([
    'ts','x','y','target','typed_so_far',
    'target_char','target_group',
    'focus_key','expanded_group','is_correct_group','is_correct_char',
    'last_char_ts','last_char','last_key'
  ], gazeRows);

  const eventsRows = eventLog.map(e => [
    e.ts, e.type, e.target, e.typed, e.expandedGroup, e.currentFocus,
    e.key||'', e.char||'', e.before||'', e.after||'',
    e.target_char||'', e.is_correct===true?'1':(e.is_correct===false?'0':'')
  ]);

  const eventsCsv = buildCsv([
    'ts','type','target','typed','expandedGroup','currentFocus',
    'key','char','before','after',
    'target_char','is_correct'
  ], eventsRows);

  const timeline = buildAttemptTimeline(eventLog);
  const aligned = alignSamplesToTimeline(gazeData, timeline);

  const alignedRows = aligned.map(r => [
    r.ts, r.x, r.y, r.target, r.typed_so_far,
    r.target_char, r.target_group,
    r.char_index, r.label_char, r.label_event_ts, r.label_event_type,
    r.gaze_focus_key, r.gaze_expanded_group,
    r.gaze_is_correct_group, r.gaze_is_correct_char
  ]);

  const alignedCsv = buildCsv([
    'ts','x','y','target','typed_so_far',
    'target_char','target_group',
    'char_index','label_char','label_event_ts','label_event_type',
    'gaze_focus_key','gaze_expanded_group',
    'gaze_is_correct_group','gaze_is_correct_char'
  ], alignedRows);

  const seqJsonl = JSON.stringify({
    participant: studentId, session: sessionCount,
    word_index: wordIndex + 1, target_word: currentTargetWord,
    final_typed: typedText,
    bengali_output: phraseToBengali(typedText),
    label_sequence: timeline.filter(t => t.type === 'char_commit').map(t => t.char),
    events: eventLog,
    samples: aligned.map(r => ({
      t: r.ts, x: r.x, y: r.y,
      ci: r.char_index, lc: r.label_char,
      tc: r.target_char, tg: r.target_group,
      correct_g: r.gaze_is_correct_group, correct_c: r.gaze_is_correct_char
    })),
    quality: computeSessionQuality(gazeData, eventLog)
  });

  const wordLabel = `word${String(wordIndex + 1).padStart(2, '0')}_${currentTargetWord}`;
  await addWordSessionToMaster(sessionCount, wordLabel, gazeCsv, eventsCsv, alignedCsv, seqJsonl, videoBlob);

  typedText = ''; inputBox.value = '';
  gazeData = []; recordedChunks = []; eventLog = [];
  lastCommitted = { ts: null, char: '', key: '', typed: '' };
  lastFocusLogged = null; expandedGroup = null;
  currentFocus = null; focusStart = Date.now(); wordCompleted = false;

  wordIndex++;
  cooldownUntil = Date.now() + 700;

  if (wordIndex >= wordList.length) {
    showBanner('✅ All words completed. Downloading master ZIP…', 4000);
    await finalizeMasterZip({ promptIfEmpty: true });
    return;
  }

  setTargetWordByIndex(wordIndex);
  collapseGroups();
  await startRecorderFromWebgazerVideo();
}

let finalizeTriggered = false;
async function finalizeMasterZip({ promptIfEmpty = false } = {}) {
  if (finalizeTriggered) return;
  finalizeTriggered = true;

  if (!sessionCount && promptIfEmpty) { showBanner('No sessions — nothing to finalise.', 3000); return; }

  ensureMasterMeta();
  const name = `${studentId}_complete_${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;
  const blob = await masterZip.generateAsync({ type: 'blob' });
  const a    = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') finalizeMasterZip({ promptIfEmpty: false }).catch(() => {});
});

window.addEventListener('beforeunload', () => {
  finalizeMasterZip({ promptIfEmpty: false }).catch(() => {});
});

window.addEventListener('load', async () => {
  createPointer();
  ensureFaceGuideInsideTypingBox();
  collapseGroups();

  wordIndex = 0;
  setTargetWordByIndex(wordIndex);

  // Initialize Audio Context on first interaction
  document.body.addEventListener('click', () => initAudio(), { once: true });

  const alreadyUnlocked = localStorage.getItem('tts_unlocked') === '1';
  if (alreadyUnlocked) {
    try {
      const prime = new SpeechSynthesisUtterance('');
      prime.volume = 0;
      window.speechSynthesis.speak(prime);
      console.log('[index] TTS already unlocked from calibration');
    } catch (e) {
      console.warn('[index] Silent prime failed:', e);
    }
  } else {
    const overlay = document.createElement('div');
    overlay.id = 'tts-start-overlay';
    overlay.innerHTML = `
      <div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;
                  background:rgba(0,0,0,0.88);z-index:20000;color:#fff;font-family:sans-serif;
                  flex-direction:column;gap:18px;cursor:pointer;">
        <div style="font-size:1.7em;font-weight:600;">Eye Typer Ready</div>
        <div style="font-size:1.1em;opacity:0.85;">Click or press any key to start the session</div>
        <div style="font-size:0.85em;opacity:0.55;margin-top:8px;">This unlocks the Bengali voice</div>
      </div>`;
    document.body.appendChild(overlay);

    await new Promise(resolve => {
      const unlock = () => {
        try {
          initAudio();
          const prime = new SpeechSynthesisUtterance('');
          prime.volume = 0;
          window.speechSynthesis.speak(prime);
          localStorage.setItem('tts_unlocked', '1');
          console.log('[index] TTS unlocked via overlay');
        } catch (e) {
          console.warn('[index] TTS unlock failed:', e);
        }
        overlay.remove();
        resolve();
      };
      overlay.addEventListener('click', unlock, { once: true });
      document.addEventListener('keydown', unlock, { once: true });
    });
  }

  await startWebGazerOnce();
  setTimeout(() => startRecorderFromWebgazerVideo(), 800);
  requestAnimationFrame(uiLoop);
});
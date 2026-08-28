(async function () {
  // 1. Wait for WebGazer library to load
  while (typeof window.webgazer === 'undefined') {
    await new Promise(r => setTimeout(r, 100));
  }

  const REQUIRED_CLICKS = 5;
  const POINTS = ['tl', 'tc', 'tr', 'cl', 'cc', 'cr', 'bl', 'bc', 'br'];
  const clicks = {};
  POINTS.forEach(p => (clicks[p] = 0));
  const collectedSamples = [];
  const studentId = localStorage.getItem('eye_studentId') || 'unknown';

  const instr = document.createElement('div');
  instr.id = 'cal-instruction';
  instr.textContent = 'Initializing eye tracker… Please wait.';
  document.body.appendChild(instr);

  let completedCount = 0;
  function updateInstruction() {
    instr.textContent =
      `Click each dot 5 times while gazing at it. (${completedCount} / 9 complete)`;
  }

  // ─── 2. FORCE CPU BACKEND (Prevents WebGL crash) ───────────────────
  try {
    if (window.tf) {
      console.log('[INIT] Forcing TF CPU backend...');
      await tf.setBackend('cpu');
      await tf.ready();
    }
  } catch (e) {
    console.warn('[INIT] TF CPU force failed:', e);
  }

  // ─── 3. INITIALIZE WEBGAZER (Using TFFacemesh as it's the only valid option) ─
  try {
    console.log('[INIT] Starting WebGazer with TFFacemesh...');
    await webgazer
      .setRegression('weightedRidge')
      .setTracker('TFFacemesh') // <--- MUST USE THIS based on your console error
      .begin();
    console.log('[INIT] WebGazer begin() resolved.');
  } catch (e) {
    instr.textContent = '❌ Eye tracker failed to start.';
    console.error('[INIT] WebGazer failed:', e);
    return;
  }

  webgazer.showVideoPreview(true);
  webgazer.showPredictionPoints(false);

  // ─── Style video preview ───────────────────────────────────────────
  const CONTAINER_STYLES = {
    position: 'fixed', width: 'min(400px, 50vw)', height: 'min(300px, 38vh)',
    left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
    pointerEvents: 'none', zIndex: '1', overflow: 'hidden', borderRadius: '12px'
  };

  function applyVideoStyles() {
    const container = document.getElementById('webgazerVideoContainer');
    if (container) Object.assign(container.style, CONTAINER_STYLES);
    const video = document.getElementById('webgazerVideoFeed');
    if (video) {
      Object.assign(video.style, {
        position: 'absolute', top: '0', left: '0',
        width: '100%', height: '100%', objectFit: 'cover'
      });
    }
    const canvas =
      document.getElementById('webgazerFaceOverlay') ||
      document.getElementById('webgazerVideoCanvas');
    if (canvas) {
      Object.assign(canvas.style, {
        position: 'absolute', top: '0', left: '0',
        width: '100%', height: '100%', transform: 'scaleX(-1)', zIndex: '2'
      });
    }
    const fb = document.getElementById('webgazerFaceFeedbackBox');
    if (fb) fb.style.display = 'none';
  }

  applyVideoStyles();
  const centerInterval = setInterval(applyVideoStyles, 300);

  // ─── 4. WAIT FOR GAZE READINESS (WITH AWAIT FIX) ───────────────────
  instr.textContent = 'Warming up eye tracker… Look at the camera.';
  const READY_TIMEOUT_MS = 20000;
  const readyStart = Date.now();
  let gazeReady = false;

  while (Date.now() - readyStart < READY_TIMEOUT_MS) {
    // 🔥 CRITICAL FIX: Added 'await' here because getCurrentPrediction returns a Promise
    const p = await webgazer.getCurrentPrediction();
    
    if (
      p &&
      typeof p.x === 'number' && !isNaN(p.x) &&
      typeof p.y === 'number' && !isNaN(p.y)
    ) {
      gazeReady = true;
      console.log('[DEBUG] Gaze is valid!', p);
      break;
    }
    await new Promise(r => setTimeout(r, 200));
  }

  if (!gazeReady) {
    clearInterval(centerInterval);
    instr.innerHTML = 
      '❌ Gaze data is NULL or INVALID.<br>' +
      'Try refreshing or moving closer to the camera.';
    console.error('[DEBUG] Timeout reached. Gaze never became valid.');
    return;
  }

  updateInstruction();

  // ─── Helper: get calibration point label from button ────────────────
  function getLabel(btn) {
    return POINTS.find(p => btn.classList.contains(p));
  }

  // ─── Attach click handlers ─────────────────────────────────────────
  document.querySelectorAll('.div-dot button').forEach(btn => {
    btn.style.pointerEvents = 'auto';
    btn.style.zIndex = '9999';

    btn.addEventListener('click', async () => {
      if (window.speechSynthesis && !window._ttsUnlocked) {
        try {
          const silent = new SpeechSynthesisUtterance('');
          silent.volume = 0;
          window.speechSynthesis.speak(silent);
          window._ttsUnlocked = true;
        } catch (e) {}
      }

      const label = getLabel(btn);
      if (!label) return;

      clicks[label]++;
      const g = Math.min(255, 80 + clicks[label] * 35);
      btn.style.background = `rgb(80, ${g}, 80)`;

      const r = btn.getBoundingClientRect();
      const tx = r.left + r.width / 2;
      const ty = r.top + r.height / 2;

      // ─── Collect samples (WITH AWAIT FIX) ──────────────────────────
      const end = Date.now() + 1500;
      while (Date.now() < end) {
        // 🔥 CRITICAL FIX: Added 'await' here
        const p = await webgazer.getCurrentPrediction();
        
        if (
          p &&
          typeof p.x === 'number' && !isNaN(p.x) &&
          typeof p.y === 'number' && !isNaN(p.y)
        ) {
          collectedSamples.push({
            ts: Date.now(), label,
            x: p.x, y: p.y,
            targetX: tx, targetY: ty
          });
          webgazer.recordScreenPosition(tx, ty, 'cal');
        }
        await new Promise(resolve => setTimeout(resolve, 60));
      }

      if (clicks[label] >= REQUIRED_CLICKS) {
        btn.style.background = 'rgb(30, 160, 30)';
        btn.disabled = true;
        completedCount++;
        updateInstruction();
      }

      if (!POINTS.every(p => clicks[p] >= REQUIRED_CLICKS)) return;

      clearInterval(centerInterval);

      const csvLines = ['sep=,', 'ts,label,x,y,targetX,targetY'];
      collectedSamples.forEach(s => {
        csvLines.push([s.ts, s.label, s.x, s.y, s.targetX, s.targetY].join(','));
      });
      const calCsv = csvLines.join('\r\n') + '\r\n';

      localStorage.setItem(`eye_calibration_${studentId}`, calCsv);
      localStorage.setItem(
        `eye_calibration_samples_${studentId}`,
        JSON.stringify(collectedSamples)
      );
      localStorage.setItem('eye_metadata', JSON.stringify({
        ...JSON.parse(localStorage.getItem('eye_metadata') || '{}'),
        calibrated: true,
        studentId,
        ts: new Date().toISOString()
      }));

      try {
        await fetch('/api/save_calibration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            student_id: studentId,
            calibration_csv: calCsv,
            calibration_samples: collectedSamples
          })
        });
      } catch (e) {
        console.warn('[calibration] Server save failed:', e);
      }

      try { await webgazer.trainRidge(); } catch (_) {}
      try { await webgazer.end(); } catch (_) {}

      await new Promise(r => setTimeout(r, 400));
      window.location.replace('/index');
    });
  });
})();
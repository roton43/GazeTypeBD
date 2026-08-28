document.addEventListener('DOMContentLoaded', function () {
  const form      = document.querySelector('form');
  const submitBtn = document.querySelector('.btn-sumbit');


  form.addEventListener('submit', async function (event) {
    event.preventDefault();   

    const name   = document.querySelector('.input-name').value.trim();
    const id     = document.querySelector('.input-id').value.trim();
    const age    = document.querySelector('.input-age').value.trim();
    const gender = document.querySelector('input[name="gender"]:checked')?.value;
    const glass  = document.querySelector('input[name="glass"]:checked')?.value;
    const vision = document.querySelector('#vision').value.trim();
    const mode   = document.querySelector('select[name="mode"]').value;

    if (!name || !id || !age || !gender || !glass || !vision) {
      alert('Please fill all fields');
      return;
    }

    const prevMeta = JSON.parse(localStorage.getItem('eye_metadata') || '{}');

    const metadata = {
      name,
      studentId: id,
      age,
      gender,
      glass,
      vision,
      mode,
      createdAt: new Date().toISOString(),

      calibrated:               prevMeta.calibrated === true,
      calibration_mean_error_px: prevMeta.calibration_mean_error_px ?? null,
      calibration_thresh_px:    prevMeta.calibration_thresh_px ?? null,
      ts:                       prevMeta.ts ?? null
    };

    localStorage.setItem('eye_metadata', JSON.stringify(metadata));
    localStorage.setItem('eye_studentId', id);
    localStorage.setItem('eye_mode', mode);

    localStorage.removeItem('eye_calibration');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
      const body = new URLSearchParams({ name, id, age, gender, glass, vision, mode });

      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || res.statusText);
      }

      window.location.href = '/calibration';   

    } catch (err) {
      console.error('[start.js] Server save failed:', err);
      alert('⚠️ Could not save to server — check Flask is running.\n' +
            'Your data is saved locally; proceeding to calibration.\n\n' + err.message);
      window.location.href = '/calibration';
    }
  });
});

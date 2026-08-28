#!/usr/bin/env python3
import json
import io
import os
import time
import wave
from threading import Lock

from flask import (
    Flask,
    jsonify,
    redirect,
    render_template,
    request,
    send_file,
    send_from_directory,
    url_for,
)

# Optional dependencies
try:
    from gtts import gTTS
except ImportError:
    gTTS = None

try:
    from piper import PiperVoice, SynthesisConfig
except ImportError:
    PiperVoice = None
    SynthesisConfig = None

app = Flask(__name__)

APP_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_FOLDER = 'data'

# ─── SMART MODEL PATH DETECTION ──────────────────────────────────────
def find_piper_model():
    filenames = ['bn_BD-rashid-medium.onnx', 'bn_BD-google-medium.onnx', 'model.onnx']
    search_dirs = [
        os.environ.get('PIPER_MODEL_DIR', ''),
        os.path.join(APP_DIR, 'models', 'piper'),
        os.path.expanduser('~/piper_tts'),
        APP_DIR,
        '.'
    ]
    
    for d in search_dirs:
        if not d: 
            continue
        for f in filenames:
            path = os.path.join(d, f)
            if os.path.exists(path):
                return path
    return None

PIPER_MODEL_PATH = find_piper_model()
PIPER_CONFIG_PATH = None

if PIPER_MODEL_PATH:
    PIPER_CONFIG_PATH = f'{PIPER_MODEL_PATH}.json'
    print(f"[TTS] Found Piper model at: {PIPER_MODEL_PATH}")
else:
    print("[TTS] WARNING: No Piper model found. TTS will fallback to gTTS or fail.")

# ─────────────────────────────────────────────────────────────────────

_piper_voice = None
_piper_lock = Lock()

def ensure_dir(path):
    os.makedirs(path, exist_ok=True)
    return path

def participant_folder(student_id):
    return ensure_dir(os.path.join(BASE_FOLDER, str(student_id)))

@app.route('/', methods=['GET', 'POST'])
def start():
    if request.method == 'POST':
        if request.is_json:
            form = request.get_json()
        else:
            form = request.form

        name       = (form.get('name')   or '').strip()
        student_id = (form.get('id')     or '').strip()
        age        = (form.get('age')    or '').strip()
        gender     = (form.get('gender') or '').strip()
        glass      = (form.get('glass')  or '').strip()
        vision     = (form.get('vision') or 'Normal').strip()
        mode       = (form.get('mode')   or 'steady').strip()

        if not all([name, student_id, age, gender, glass, vision]):
            return jsonify({'status': 'error', 'message': 'Please fill in all fields'}), 400

        metadata = {
            'name':       name,
            'student_id': student_id,
            'age':        age,
            'gender':     gender,
            'glass':      glass,
            'vision':     vision,
            'mode':       mode,
            'createdAt':  str(int(time.time()))
        }

        p_folder = participant_folder(student_id)
        with open(os.path.join(p_folder, 'meta_data.json'), 'w', encoding='utf-8') as f:
            json.dump(metadata, f, indent=2)

        if not request.is_json and request.content_type != 'application/json':
            return redirect(url_for('calibration'))

        return jsonify({'status': 'ok', 'redirect': '/calibration'})

    return render_template('start.html')

@app.route('/calibration')
def calibration():
    return render_template('calibration.html')

@app.route('/index')
def index():
    return render_template('index.html')

def _get_piper_voice():
    global _piper_voice

    if PiperVoice is None or SynthesisConfig is None:
        raise RuntimeError('piper-tts is not installed in this Python environment')

    if not PIPER_MODEL_PATH or not os.path.exists(PIPER_MODEL_PATH):
        raise FileNotFoundError('Piper model not found. Searched common locations.')

    if not PIPER_CONFIG_PATH or not os.path.exists(PIPER_CONFIG_PATH):
        raise FileNotFoundError(f'Piper config not found: {PIPER_CONFIG_PATH}')

    with _piper_lock:
        if _piper_voice is None:
            print(f"[TTS] Loading Piper voice from {PIPER_MODEL_PATH}...")
            # Load with config path explicitly
            _piper_voice = PiperVoice.load(PIPER_MODEL_PATH, config_path=PIPER_CONFIG_PATH)
        return _piper_voice

def _float_env(name, default):
    try:
        val = os.environ.get(name)
        return float(val) if val is not None else float(default)
    except (ValueError, TypeError):
        return float(default)

def _int_env(name):
    value = os.environ.get(name)
    if value in (None, ''):
        return None
    try:
        return int(value)
    except ValueError:
        return None

def _synthesize_with_piper(text):
    voice = _get_piper_voice()
    
    if SynthesisConfig is None:
        raise RuntimeError("SynthesisConfig is not available")

    syn_config = SynthesisConfig(
        speaker_id=_int_env('PIPER_SPEAKER_ID'),
        length_scale=_float_env('PIPER_LENGTH_SCALE', 1.0), 
        noise_scale=_float_env('PIPER_NOISE_SCALE', 0.667),
        noise_w_scale=_float_env('PIPER_NOISE_W_SCALE', 0.8),
        volume=_float_env('PIPER_VOLUME', 1.0),
    )

    audio_buffer = io.BytesIO()
    wrote_audio = False

    with wave.open(audio_buffer, 'wb') as wav_file:
        with _piper_lock:
            for audio_chunk in voice.synthesize(text, syn_config):
                if not wrote_audio:
                    wav_file.setframerate(audio_chunk.sample_rate)
                    wav_file.setsampwidth(audio_chunk.sample_width)
                    
                    # FIX: Use sample_channels if channels doesn't exist
                    channels = getattr(audio_chunk, 'channels', None)
                    if channels is None:
                        channels = getattr(audio_chunk, 'sample_channels', 1)
                    
                    wav_file.setnchannels(channels)
                    wrote_audio = True

                wav_file.writeframes(audio_chunk.audio_int16_bytes)

    if not wrote_audio:
        raise RuntimeError('Piper did not generate any audio')

    audio_buffer.seek(0)
    return audio_buffer

def _synthesize_with_gtts(text, lang):
    if gTTS is None:
        raise RuntimeError('gTTS is not installed in this Python environment')

    audio_buffer = io.BytesIO()
    tts = gTTS(text=text, lang=lang, slow=False)
    tts.write_to_fp(audio_buffer)
    audio_buffer.seek(0)
    return audio_buffer

@app.route('/api/speak', methods=['POST'])
def speak():
    data = request.get_json(silent=True) or {}
    text = (data.get('text') or '').strip()
    lang = (data.get('lang') or 'bn').strip() or 'bn'
    
    if not text:
        return jsonify({"error": "No text provided"}), 400

    errors = []

    # Try Piper First (Offline, Natural)
    try:
        audio = _synthesize_with_piper(text)
        response = send_file(audio, mimetype='audio/wav', download_name='speech.wav')
        response.headers['X-TTS-Engine'] = 'piper'
        return response
    except Exception as e:
        errors.append(f'Piper: {e}')
        print(f"[TTS] Piper Error: {e}")

    # Fallback to gTTS (Online, Robotic but reliable)
    try:
        audio = _synthesize_with_gtts(text, lang)
        response = send_file(audio, mimetype='audio/mpeg', download_name='speech.mp3')
        response.headers['X-TTS-Engine'] = 'gtts'
        return response
    except Exception as e:
        errors.append(f'gTTS: {e}')
        print(f"[TTS] gTTS Error: {e}")

    return jsonify({"error": "TTS generation failed", "details": errors}), 500

#########################################################################

@app.route('/api/save_calibration', methods=['POST'])
def save_calibration():
    try:
        data = request.get_json(force=True)
        student_id = (data.get('student_id') or 'unknown').strip()
        cal_csv    = data.get('calibration_csv', '')
        cal_samples = data.get('calibration_samples', [])

        p_folder  = participant_folder(student_id)
        cal_folder = ensure_dir(os.path.join(p_folder, 'calibration'))

        if cal_csv:
            with open(os.path.join(cal_folder, 'calibration.csv'), 'w', newline='', encoding='utf-8') as f:
                f.write(cal_csv)

        if cal_samples:
            with open(os.path.join(cal_folder, 'calibration_samples.json'), 'w', encoding='utf-8') as f:
                json.dump(cal_samples, f)

        return jsonify({'status': 'ok'})
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/save_session', methods=['POST'])
def save_session():
    try:
        data = request.get_json(force=True)
        student_id  = (data.get('student_id')  or 'unknown').strip()
        word_label  = (data.get('word_label')   or 'word_unknown').strip()

        p_folder      = participant_folder(student_id)
        session_folder = ensure_dir(os.path.join(p_folder, word_label))

        def _write(filename, content):
            if content:
                with open(os.path.join(session_folder, filename), 'w',
                          newline='', encoding='utf-8') as f:
                    f.write(content)

        _write('gaze_enriched.csv', data.get('gaze_csv', ''))
        _write('events.csv',        data.get('events_csv', ''))
        _write('aligned_samples.csv', data.get('aligned_csv', ''))
        _write('sequence.jsonl',    data.get('sequence_jsonl', ''))
        _write('labels.txt',        data.get('labels_txt', ''))

        return jsonify({'status': 'ok', 'saved_to': session_folder})
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/mediapipe/<path:path>')
def mediapipe_files(path):
    return send_from_directory('static/mediapipe', path)

@app.route('/static/<path:path>')
def static_files(path):
    return send_from_directory('static', path)

if __name__ == '__main__':
    os.makedirs(BASE_FOLDER, exist_ok=True)
    app.run(debug=True)
import os
import cv2
import mediapipe as mp
import numpy as np
import subprocess
from pathlib import Path
from mediapipe.tasks import python
from mediapipe.tasks.python import vision


INPUT_ROOT = Path.cwd()
OUTPUT_ROOT = INPUT_ROOT / 'blurred_videos'
VIDEO_EXTENSIONS = {'.webm', '.mp4', '.avi', '.mkv', '.mov'}

# Path to the downloaded model file
MODEL_PATH = INPUT_ROOT / "face_landmarker.task"


if not MODEL_PATH.exists():
    print("ERROR: face_landmarker.task not found!")
    print(f"Expected at: {MODEL_PATH}")
    print("\nDownload it with:")
    print("wget https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task")
    exit(1)


print("=" * 60)
print("EYE-ONLY BLUR BATCH PROCESSOR (Tasks API)")
print("=" * 60)
print(f"\nInput directory:  {INPUT_ROOT}")
print(f"Output directory: {OUTPUT_ROOT}")
print(f"Model file:       {MODEL_PATH}\n")

base_options = python.BaseOptions(model_asset_path=str(MODEL_PATH))
options = vision.FaceLandmarkerOptions(
    base_options=base_options,
    num_faces=1,
    min_face_detection_confidence=0.5,
    min_face_presence_confidence=0.5
)
detector = vision.FaceLandmarker.create_from_options(options)

# Eye perimeter landmarks (468-point model indices)
left_eye_indices = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
right_eye_indices = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]


def process_single_video(input_path: Path, output_path: Path):
    output_path.parent.mkdir(parents=True, exist_ok=True)

    if output_path.exists() and output_path.stat().st_size > 0:
        print(f"     -> Skipped (already exists)")
        return

    temp_mp4 = output_path.with_name(output_path.stem + '_temp_cfr.mp4')

    # --- Step A: Convert to Constant Frame Rate ---
    convert_command = [
        'ffmpeg', '-y',
        '-i', str(input_path),
        '-c:v', 'libx264',
        '-crf', '0',
        '-preset', 'veryfast',
        '-vsync', 'cfr',
        str(temp_mp4)
    ]
    subprocess.run(convert_command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    if not temp_mp4.exists():
        raise RuntimeError("FFmpeg CFR conversion failed.")

    # --- Step B: Open Video ---
    cap = cv2.VideoCapture(str(temp_mp4))
    if not cap.isOpened():
        temp_mp4.unlink(missing_ok=True)
        raise RuntimeError("OpenCV could not open the converted video.")

    frame_width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    frame_height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if fps <= 0:
        fps = 30.0

    print(f"     -> {frame_width}x{frame_height} @ {fps:.2f} FPS | {total_frames} frames")

    # --- Step C: FFmpeg Output Pipe ---
    write_command = [
        'ffmpeg', '-y',
        '-f', 'rawvideo',
        '-vcodec', 'rawvideo',
        '-s', f'{frame_width}x{frame_height}',
        '-pix_fmt', 'bgr24',
        '-r', str(fps),
        '-i', '-',
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-crf', '0',
        '-preset', 'veryslow',
        str(output_path)
    ]
    process = subprocess.Popen(
        write_command,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )

    # --- Step D: Frame-by-Frame Processing ---
    frame_count = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        frame_count += 1
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

        # NEW API: Create mp.Image and detect
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
        results = detector.detect(mp_image)

        blurred_frame = cv2.GaussianBlur(frame, (99, 99), 30)

        if results.face_landmarks:
            for face_landmarks in results.face_landmarks:
                # face_landmarks is a list of NormalizedLandmark objects
                left_eye_points = np.array([
                    [int(face_landmarks[idx].x * frame_width),
                     int(face_landmarks[idx].y * frame_height)]
                    for idx in left_eye_indices
                ], dtype=np.int32)

                right_eye_points = np.array([
                    [int(face_landmarks[idx].x * frame_width),
                     int(face_landmarks[idx].y * frame_height)]
                    for idx in right_eye_indices
                ], dtype=np.int32)

                mask = np.zeros((frame_height, frame_width), dtype=np.uint8)
                cv2.fillPoly(mask, [left_eye_points, right_eye_points], 255)

                kernel = np.ones((15, 15), np.uint8)
                mask = cv2.dilate(mask, kernel, iterations=1)

                mask_float = cv2.GaussianBlur(mask, (35, 35), 20) / 255.0
                mask_3ch = np.stack([mask_float] * 3, axis=-1)

                frame = (frame * mask_3ch + blurred_frame * (1.0 - mask_3ch)).astype(np.uint8)

        process.stdin.write(frame.tobytes())

    # --- Cleanup ---
    cap.release()
    process.stdin.close()
    process.wait()

    if temp_mp4.exists():
        temp_mp4.unlink()

    if not output_path.exists() or output_path.stat().st_size == 0:
        raise RuntimeError("Output file is empty or missing.")

    print(f"     -> Done! ({frame_count} frames written)")


if __name__ == "__main__":
    all_videos = sorted([
        f for f in INPUT_ROOT.rglob('*')
        if f.is_file() and f.suffix.lower() in VIDEO_EXTENSIONS
    ])
    all_videos = [f for f in all_videos if 'blurred_videos' not in str(f)]

    total_videos = len(all_videos)

    if total_videos == 0:
        print("No video files found! Make sure you are running this script")
        print("inside the directory that contains your video data.")
        exit()

    print(f"Found {total_videos} video files.\n")
    print("-" * 60)

    success_count = 0
    error_count = 0

    for i, video_path in enumerate(all_videos, 1):
        relative_path = video_path.relative_to(INPUT_ROOT)
        output_video_path = OUTPUT_ROOT / relative_path.with_suffix('.mp4')

        print(f"\n[{i}/{total_videos}] {relative_path}")

        try:
            process_single_video(video_path, output_video_path)
            success_count += 1
        except Exception as e:
            error_count += 1
            print(f"     -> ERROR: {e}")
            continue

    print("\n" + "=" * 60)
    print("BATCH PROCESSING COMPLETE")
    print("=" * 60)
    print(f"  Total videos found:    {total_videos}")
    print(f"  Successfully processed: {success_count}")
    print(f"  Errors:                {error_count}")
    print(f"\n  Output saved to: {OUTPUT_ROOT}")
    print("=" * 60)
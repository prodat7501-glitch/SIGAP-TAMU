'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  VideoOff,
} from 'lucide-react';
import type { FaceDetector } from '@mediapipe/tasks-vision';

export interface CapturedSelfie {
  fotoBase64: string;
  skorDeteksiWajah: number;
  sizeKb: number;
}

interface FaceCaptureCameraProps {
  value: CapturedSelfie | null;
  onChange: (capture: CapturedSelfie | null) => void;
}

interface DetectionSnapshot {
  isValid: boolean;
  faceCount: number;
  confidence: number;
  areaRatio: number;
  brightness: number;
  guidance: string;
  severity: 'idle' | 'warning' | 'ready';
}

const MIN_CONFIDENCE = 0.8;
const MIN_AREA_RATIO = 0.12;
const MIN_BRIGHTNESS = 32;
const REQUIRED_STABLE_FRAMES = 3;
const MAX_CAPTURE_WIDTH = 640;
const JPEG_QUALITY = 0.78;

const MODEL_ASSET_URL =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
const WASM_CDN_PRIMARY =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const WASM_CDN_FALLBACK =
  'https://unpkg.com/@mediapipe/tasks-vision@0.10.35/wasm';

export function FaceCaptureCamera({ value, onChange }: FaceCaptureCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brightnessCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<FaceDetector | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const stableFramesRef = useRef<number>(0);

  const [cameraState, setCameraState] = useState<
    'idle' | 'initializing' | 'active' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [detection, setDetection] = useState<DetectionSnapshot>({
    isValid: false,
    faceCount: 0,
    confidence: 0,
    areaRatio: 0,
    brightness: 0,
    guidance: 'Arahkan wajah Anda ke dalam bingkai kamera dengan pencahayaan yang cukup.',
    severity: 'idle',
  });

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    stableFramesRef.current = 0;
    lastVideoTimeRef.current = -1;
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (detectorRef.current) {
        detectorRef.current.close();
        detectorRef.current = null;
      }
    };
  }, [stopCamera]);

  const initDetector = useCallback(async (): Promise<FaceDetector> => {
    if (detectorRef.current) return detectorRef.current;

    const { FilesetResolver, FaceDetector: MediaPipeFaceDetector } = await import(
      '@mediapipe/tasks-vision'
    );

    let vision;
    try {
      vision = await FilesetResolver.forVisionTasks(WASM_CDN_PRIMARY);
    } catch {
      vision = await FilesetResolver.forVisionTasks(WASM_CDN_FALLBACK);
    }

    let created: FaceDetector;
    try {
      created = await MediaPipeFaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_ASSET_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      });
    } catch {
      created = await MediaPipeFaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_ASSET_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      });
    }

    detectorRef.current = created;
    return created;
  }, []);

  const measureFrameBrightness = useCallback((video: HTMLVideoElement): number => {
    let canvas = brightnessCanvasRef.current;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 36;
      brightnessCanvasRef.current = canvas;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 128;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    const count = pixels.length / 4;
    for (let i = 0; i < pixels.length; i += 4) {
      sum += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    }
    return count > 0 ? sum / count : 0;
  }, []);

  const drawOverlay = useCallback(
    (
      video: HTMLVideoElement,
      boxes: Array<{
        originX: number;
        originY: number;
        width: number;
        height: number;
      }>,
      isReady: boolean
    ) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Bingkai panduan tengah halus
      const guideW = canvas.width * 0.48;
      const guideH = canvas.height * 0.68;
      const guideX = (canvas.width - guideW) / 2;
      const guideY = (canvas.height - guideH) / 2;

      ctx.save();
      ctx.strokeStyle = isReady
        ? 'rgba(21, 128, 61, 0.7)'
        : 'rgba(250, 249, 246, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(guideX, guideY, guideW, guideH);
      ctx.restore();

      // Gambar bounding box wajah (dengan penyesuaian mirror horizontal)
      boxes.forEach((box) => {
        const mirroredX = canvas.width - (box.originX + box.width);
        const y = box.originY;
        const w = box.width;
        const h = box.height;
        const corner = Math.max(18, Math.min(w, h) * 0.18);

        ctx.save();
        ctx.strokeStyle = isReady ? '#15803D' : '#D97706';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';

        // Sudut kiri atas
        ctx.beginPath();
        ctx.moveTo(mirroredX, y + corner);
        ctx.lineTo(mirroredX, y);
        ctx.lineTo(mirroredX + corner, y);
        ctx.stroke();

        // Sudut kanan atas
        ctx.beginPath();
        ctx.moveTo(mirroredX + w - corner, y);
        ctx.lineTo(mirroredX + w, y);
        ctx.lineTo(mirroredX + w, y + corner);
        ctx.stroke();

        // Sudut kiri bawah
        ctx.beginPath();
        ctx.moveTo(mirroredX, y + h - corner);
        ctx.lineTo(mirroredX, y + h);
        ctx.lineTo(mirroredX + corner, y + h);
        ctx.stroke();

        // Sudut kanan bawah
        ctx.beginPath();
        ctx.moveTo(mirroredX + w - corner, y + h);
        ctx.lineTo(mirroredX + w, y + h);
        ctx.lineTo(mirroredX + w, y + h - corner);
        ctx.stroke();
        ctx.restore();
      });
    },
    []
  );

  const runDetectionLoop = useCallback(() => {
    const video = videoRef.current;
    const detector = detectorRef.current;

    if (!video || !detector || !streamRef.current) return;

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      if (video.currentTime !== lastVideoTimeRef.current) {
        lastVideoTimeRef.current = video.currentTime;

        const brightness = measureFrameBrightness(video);
        const result = detector.detectForVideo(video, performance.now());
        const detections = result.detections || [];
        const faceCount = detections.length;
        const frameArea = video.videoWidth * video.videoHeight;

        const boxes = detections
          .map((d) => d.boundingBox)
          .filter((b): b is NonNullable<typeof b> => Boolean(b));

        let confidence = 0;
        let areaRatio = 0;
        let passesFrame = false;
        let guidance =
          'Wajah belum terlihat jelas. Mohon posisikan wajah menghadap lurus ke kamera.';
        let severity: DetectionSnapshot['severity'] = 'warning';

        if (brightness < MIN_BRIGHTNESS) {
          stableFramesRef.current = 0;
          guidance =
            'Pencahayaan terlalu gelap atau kamera tertutup. Mohon pastikan pencahayaan cukup.';
        } else if (faceCount === 0) {
          stableFramesRef.current = 0;
          guidance =
            'Wajah belum terlihat jelas. Mohon posisikan wajah menghadap lurus ke kamera.';
        } else if (faceCount > 1) {
          stableFramesRef.current = 0;
          guidance =
            'Terdeteksi lebih dari satu wajah di bingkai kamera. Mohon lakukan pengambilan foto satu per satu untuk tamu utama.';
        } else {
          const primary = detections[0];
          confidence = primary.categories?.[0]?.score ?? 0;
          const bbox = primary.boundingBox;
          areaRatio =
            bbox && frameArea > 0 ? (bbox.width * bbox.height) / frameArea : 0;

          if (confidence < MIN_CONFIDENCE) {
            stableFramesRef.current = 0;
            guidance =
              'Wajah belum terlihat jelas. Mohon posisikan wajah menghadap lurus ke kamera tanpa tertutup masker atau bayangan.';
          } else if (areaRatio < MIN_AREA_RATIO) {
            stableFramesRef.current = 0;
            guidance =
              'Posisi wajah terlalu jauh dari kamera. Mohon mendekat sedikit agar wajah tampak jelas di dalam bingkai.';
          } else {
            stableFramesRef.current += 1;
            if (stableFramesRef.current >= REQUIRED_STABLE_FRAMES) {
              passesFrame = true;
              severity = 'ready';
              guidance =
                'Wajah terdeteksi dengan jelas. Silakan tekan tombol "Ambil Foto".';
            } else {
              guidance = 'Mohon tahan posisi wajah Anda sejenak...';
            }
          }
        }

        drawOverlay(video, boxes, passesFrame);
        setDetection({
          isValid: passesFrame,
          faceCount,
          confidence,
          areaRatio,
          brightness,
          guidance,
          severity,
        });
      }
    }

    rafRef.current = requestAnimationFrame(runDetectionLoop);
  }, [drawOverlay, measureFrameBrightness]);

  const startCamera = useCallback(async () => {
    setErrorMessage('');
    setCameraState('initializing');
    onChange(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('error');
      setErrorMessage(
        'Peramban Anda belum mendukung akses kamera langsung. Mohon gunakan peramban modern melalui koneksi HTTPS.'
      );
      return;
    }

    try {
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        }),
        initDetector(),
      ]);

      streamRef.current = stream;
      setCameraState('active');

      // Tunggu elemen video terpasang di DOM
      requestAnimationFrame(async () => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        try {
          await video.play();
          rafRef.current = requestAnimationFrame(runDetectionLoop);
        } catch {
          setCameraState('error');
          setErrorMessage(
            'Pratinjau kamera gagal diputar otomatis. Mohon tekan tombol "Aktifkan Kamera" kembali.'
          );
          stopCamera();
        }
      });
    } catch (err) {
      stopCamera();
      setCameraState('error');
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMessage(
          'Izin akses kamera ditolak. Mohon izinkan penggunaan kamera pada pengaturan peramban Anda untuk melanjutkan verifikasi swafoto.'
        );
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorMessage(
          'Perangkat kamera depan tidak ditemukan. Pastikan kamera terpasang dan tidak sedang digunakan aplikasi lain.'
        );
      } else {
        setErrorMessage(
          'Kamera atau modul deteksi wajah tidak dapat dimuat. Mohon periksa koneksi internet dan izin kamera, lalu coba kembali.'
        );
      }
    }
  }, [initDetector, onChange, runDetectionLoop, stopCamera]);

  const handleCapturePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video || !detection.isValid || detection.confidence < MIN_CONFIDENCE) {
      return;
    }

    const srcWidth = video.videoWidth;
    const srcHeight = video.videoHeight;
    if (!srcWidth || !srcHeight) return;

    const targetWidth = Math.min(MAX_CAPTURE_WIDTH, srcWidth);
    const scale = targetWidth / srcWidth;
    const targetHeight = Math.round(srcHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Gambar hasil swafoto sesuai orientasi pratinjau (cermin) agar natural
    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

    const fotoBase64 = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    const pureBase64 = fotoBase64.split(',')[1] || '';
    const sizeKb = Math.max(1, Math.round((pureBase64.length * 3) / 4 / 1024));

    onChange({
      fotoBase64,
      skorDeteksiWajah: Number(detection.confidence.toFixed(4)),
      sizeKb,
    });

    stopCamera();
    setCameraState('idle');
  }, [detection.confidence, detection.isValid, onChange, stopCamera]);

  const handleRetake = useCallback(() => {
    onChange(null);
    void startCamera();
  }, [onChange, startCamera]);

  // Mode 1: Foto sudah berhasil diambil & tervalidasi
  if (value) {
    return (
      <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4]/60 p-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="relative w-full sm:w-44 aspect-[4/3] rounded-lg overflow-hidden border border-[#D6D3D1] bg-[#1C1917] shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value.fotoBase64}
              alt="Hasil swafoto verifikasi tamu"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Swafoto Terverifikasi</span>
            </div>
            <p className="text-sm text-[#292524]">
              Foto kunjungan telah siap dilampirkan bersama formulir buku tamu Anda.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
              <span>
                Kejelasan wajah:{' '}
                <strong className="text-[#1C1917]">
                  {Math.round(value.skorDeteksiWajah * 100)}%
                </strong>
              </span>
              <span>
                Ukuran berkas:{' '}
                <strong className="text-[#1C1917]">{value.sizeKb} KB</strong>
              </span>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleRetake}
                className="sigap-btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Ambil Ulang Foto</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#E7E5E4] bg-[#FAF9F6] p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#1C1917]">
            Pengambilan Swafoto Langsung (Wajib)
          </p>
          <p className="text-xs text-[#57534E] mt-0.5">
            Arahkan wajah Anda ke dalam bingkai kamera dengan pencahayaan yang cukup.
            Pengambilan hanya tersedia melalui kamera langsung.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded bg-[#FFFFFF] border border-[#E7E5E4] text-[#57534E] shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-[#7F1D1D]" strokeWidth={1.75} />
          <span>Kamera Langsung</span>
        </span>
      </div>

      {/* Area Kamera */}
      <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] rounded-lg overflow-hidden bg-[#1C1917] border border-[#D6D3D1] flex items-center justify-center">
        {cameraState === 'active' ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            />
            {/* Status Bar di atas pratinjau */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded border ${
                  detection.isValid
                    ? 'bg-[#15803D] text-white border-[#15803D]'
                    : 'bg-[#1C1917]/85 text-[#FAF9F6] border-[#44403C]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    detection.isValid ? 'bg-[#BBF7D0]' : 'bg-[#D97706]'
                  }`}
                />
                {detection.isValid ? 'Wajah Terdeteksi Jelas' : 'Memindai Posisi Wajah'}
              </span>

              {detection.faceCount === 1 && (
                <span className="text-[11px] font-medium px-2 py-1 rounded bg-[#1C1917]/85 text-[#E7E5E4] border border-[#44403C]">
                  Kejelasan {Math.round(detection.confidence * 100)}% • Area{' '}
                  {Math.round(detection.areaRatio * 100)}%
                </span>
              )}
            </div>
          </>
        ) : cameraState === 'initializing' ? (
          <div className="text-center px-6 py-8 text-[#E7E5E4] space-y-2.5">
            <Loader2
              className="w-8 h-8 mx-auto animate-spin text-[#D97706]"
              strokeWidth={1.75}
            />
            <p className="text-sm font-medium">Menyiapkan kamera dan verifikasi wajah...</p>
            <p className="text-xs text-[#A8A29E]">
              Mohon setujui permintaan izin kamera apabila muncul pada layar peramban Anda.
            </p>
          </div>
        ) : cameraState === 'error' ? (
          <div className="text-center px-6 py-8 text-[#FAF9F6] space-y-3 max-w-md">
            <VideoOff
              className="w-8 h-8 mx-auto text-[#FECACA]"
              strokeWidth={1.75}
            />
            <p className="text-sm font-medium text-[#FEF2F2]">
              Kamera Tidak Dapat Diakses
            </p>
            <p className="text-xs text-[#D6D3D1] leading-relaxed">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void startCamera()}
              className="sigap-btn-primary text-xs py-2 px-4"
            >
              <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Coba Aktifkan Lagi</span>
            </button>
          </div>
        ) : (
          <div className="text-center px-6 py-8 text-[#FAF9F6] space-y-3 max-w-md">
            <div className="w-12 h-12 rounded-lg bg-[#292524] border border-[#44403C] mx-auto flex items-center justify-center">
              <Camera className="w-6 h-6 text-[#D97706]" strokeWidth={1.75} />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                Kamera Belum Diaktifkan
              </p>
              <p className="text-xs text-[#D6D3D1]">
                Aktifkan kamera depan untuk mengambil swafoto kunjungan. Tombol ambil foto
                hanya aktif jika wajah terlihat jelas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void startCamera()}
              className="sigap-btn-primary text-sm"
            >
              <Camera className="w-4 h-4" strokeWidth={1.75} />
              <span>Aktifkan Kamera</span>
            </button>
          </div>
        )}
      </div>

      {/* Pesan Panduan & Tombol Aksi saat Kamera Aktif */}
      {cameraState === 'active' && (
        <div className="space-y-3">
          <div
            className={`flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-xs border ${
              detection.isValid
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            {detection.isValid ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]"
                strokeWidth={1.75}
              />
            ) : (
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]"
                strokeWidth={1.75}
              />
            )}
            <span className="leading-relaxed font-medium">{detection.guidance}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setCameraState('idle');
              }}
              className="sigap-btn-secondary text-xs"
            >
              Matikan Kamera
            </button>

            <button
              type="button"
              disabled={!detection.isValid}
              onClick={handleCapturePhoto}
              className="sigap-btn-primary text-sm"
            >
              <Camera className="w-4 h-4" strokeWidth={1.75} />
              <span>Ambil Foto</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

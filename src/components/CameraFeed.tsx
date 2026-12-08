import { useEffect, useRef } from 'react';
import jsQR from 'jsqr';

interface CameraFeedProps {
  active: boolean;
  scanQrActive: boolean;
  onCameraReady: () => void;
  onCameraUnavailable: (reason: string) => void;
  onQrDetected: (code: string) => void;
}

/**
 * Bindet die Smartphone-Rückkamera über getUserMedia (facingMode: "environment") ein
 * und scannt im Hintergrund QR-Checkpoints mittels jsQR, wenn der Scanner geöffnet ist.
 * Bilder verlassen niemals den Browser (100 % lokal).
 */
export function CameraFeed({
  active,
  scanQrActive,
  onCameraReady,
  onCameraUnavailable,
  onQrDetected,
}: CameraFeedProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastScanRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });
  const callbacksRef = useRef({ onCameraReady, onCameraUnavailable, onQrDetected });
  callbacksRef.current = { onCameraReady, onCameraUnavailable, onQrDetected };

  useEffect(() => {
    if (!active) return;

    let stream: MediaStream | null = null;
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        callbacksRef.current.onCameraUnavailable(
          'Keine Kamera-Schnittstelle verfügbar — Demo-Modus aktiv.',
        );
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
          callbacksRef.current.onCameraReady();
        }
      } catch {
        if (!cancelled) {
          callbacksRef.current.onCameraUnavailable(
            'Kamera nicht verfügbar oder nicht freigegeben — Demo-Modus aktiv.',
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [active]);

  // Periodic jsQR decoding when QR scan overlay is open and camera is streaming
  useEffect(() => {
    if (!active || !scanQrActive) return;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || video.videoWidth === 0) return;

      const scanW = Math.min(video.videoWidth, 480);
      const scanH = Math.floor((video.videoHeight / video.videoWidth) * scanW);
      if (canvas.width !== scanW || canvas.height !== scanH) {
        canvas.width = scanW;
        canvas.height = scanH;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, scanW, scanH);
      const imgData = ctx.getImageData(0, 0, scanW, scanH);
      const result = jsQR(imgData.data, scanW, scanH, {
        inversionAttempts: 'dontInvert',
      });

      if (result && result.data) {
        const now = Date.now();
        if (
          result.data !== lastScanRef.current.code ||
          now - lastScanRef.current.ts > 2500
        ) {
          lastScanRef.current = { code: result.data, ts: now };
          callbacksRef.current.onQrDetected(result.data);
        }
      }
    }, 320);

    return () => window.clearInterval(timer);
  }, [active, scanQrActive]);

  if (!active) return null;

  return (
    <>
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="absolute inset-0 h-full w-full object-cover"
      />
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#071510]/65 via-transparent to-[#071510]/75" />
    </>
  );
}

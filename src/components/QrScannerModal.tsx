import { useState } from 'react';
import { CheckCircle2, MapPin, QrCode, X } from 'lucide-react';
import { FLOOR_META, QR_CHECKPOINTS, findNodeByQrCode } from '../data/buildingGraph';
import type { NavNode } from '../types/navigation';

interface QrScannerModalProps {
  open: boolean;
  cameraActive: boolean;
  currentNode: NavNode;
  nextCheckpointNode: NavNode | null;
  onClose: () => void;
  onCheckpointMatched: (node: NavNode) => void;
}

export function QrScannerModal({
  open,
  cameraActive,
  currentNode,
  nextCheckpointNode,
  onClose,
  onCheckpointMatched,
}: QrScannerModalProps) {
  const [manualCode, setManualCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const matched = findNodeByQrCode(manualCode);
    if (!matched) {
      setErrorMsg('Checkpoint-Code nicht erkannt (z. B. SGG-EG-159A oder SGG-OG-258I).');
      return;
    }
    setErrorMsg('');
    setManualCode('');
    onCheckpointMatched(matched);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="QR-Checkpoint scannen oder manuell wählen"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#F3C969]/30 bg-[#0A1E17] text-[#F5F2EA] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-[#F3C969]" />
            <div>
              <h2 className="font-display text-lg font-semibold">QR-Checkpoint Ortung</h2>
              <p className="text-xs text-[#F5F2EA]/65">
                {cameraActive
                  ? 'Kamera scannt automatisch — QR-Schild ins Feld halten'
                  : 'Demo-Modus: Checkpoint direkt auswählen oder Code eingeben'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="QR-Scanner schließen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#122D23] hover:bg-[#1A3D30] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Viewfinder hint when live camera is running */}
          {cameraActive && (
            <div className="relative flex h-36 items-center justify-center rounded-2xl border border-[#F3C969]/40 bg-[#071510]/60">
              <div className="h-24 w-24 rounded-xl border-2 border-[#F3C969]" />
              <span className="absolute bottom-2.5 text-xs font-medium text-[#FDE68A]">
                Live-Scanner aktiv (jsQR · lokal im Browser)
              </span>
            </div>
          )}

          {/* Quick next-checkpoint button */}
          {nextCheckpointNode && nextCheckpointNode.id !== currentNode.id && (
            <button
              type="button"
              onClick={() => {
                onCheckpointMatched(nextCheckpointNode);
                onClose();
              }}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl bg-[#F3C969] px-4 py-3 text-left text-[#071510] hover:bg-[#F7D785] cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold">Bin am nächsten Checkpoint</div>
                <div className="text-xs font-medium opacity-85">
                  {nextCheckpointNode.label} ({nextCheckpointNode.qrCode ?? nextCheckpointNode.id})
                </div>
              </div>
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            </button>
          )}

          {/* Manual QR Code Entry */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label htmlFor="manual-qr-input" className="text-xs font-semibold text-[#F5F2EA]/75">
              QR-Code manuell eingeben
            </label>
            <div className="flex gap-2">
              <input
                id="manual-qr-input"
                type="text"
                value={manualCode}
                onChange={(e) => {
                  setManualCode(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="z. B. SGG-OG-258I"
                className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#081712] px-3.5 font-mono-tabular text-sm text-[#F5F2EA] placeholder:text-[#F5F2EA]/40 focus:border-[#F3C969] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl border border-[#F3C969]/40 bg-[#153328] px-4 text-xs font-semibold text-[#F3C969] hover:bg-[#1E4637] whitespace-nowrap cursor-pointer"
              >
                Orten
              </button>
            </div>
            {errorMsg && <p className="text-xs text-red-300">{errorMsg}</p>}
          </form>

          {/* Direct Checkpoint List */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#F5F2EA]/75">
              Alle Gebäude-Checkpoints ({QR_CHECKPOINTS.length})
            </h3>
            <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0D241C]">
              {QR_CHECKPOINTS.map((cp) => {
                const isHere = cp.id === currentNode.id;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      onCheckpointMatched(cp);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#16362A] cursor-pointer ${
                      isHere ? 'bg-[#193E30]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#F3C969]">
                          {cp.qrCode}
                        </span>
                        <span className="text-[#F5F2EA]/45">·</span>
                        <span className="text-[#F5F2EA]/70">
                          {FLOOR_META[cp.floor].shortName}
                        </span>
                      </div>
                      <div className="truncate text-sm font-medium text-[#F5F2EA]">
                        {cp.label}
                      </div>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[#F3C969]">
                      <MapPin className="h-3.5 w-3.5" />
                      {isHere ? 'Aktuell' : 'Setzen'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

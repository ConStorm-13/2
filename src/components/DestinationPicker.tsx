import { useMemo, useState } from 'react';
import {
  Accessibility,
  MapPin,
  Navigation,
  Search,
  X,
} from 'lucide-react';
import { FLOOR_META, QR_CHECKPOINTS, ROOM_NODES } from '../data/buildingGraph';
import { CATEGORY_META } from '../data/stands';
import type { BazaarStand, StandCategory } from '../types/navigation';

interface DestinationPickerProps {
  open: boolean;
  onClose: () => void;
  stands: BazaarStand[];
  currentStartNodeId: string;
  currentTargetNodeId: string | null;
  barrierefrei: boolean;
  onToggleBarrierefrei: (next: boolean) => void;
  onSelectStartNode: (nodeId: string) => void;
  onSelectTarget: (nodeId: string, stand?: BazaarStand) => void;
}

const CATEGORIES: Array<{ id: 'alle' | StandCategory; label: string }> = [
  { id: 'alle', label: 'Alle Stände' },
  { id: 'essen', label: 'Essen & Trinken' },
  { id: 'basteln', label: 'Basteln & Verkauf' },
  { id: 'buehne', label: 'Bühne & Musik' },
  { id: 'info', label: 'Info & WC' },
];

export function DestinationPicker({
  open,
  onClose,
  stands,
  currentStartNodeId,
  currentTargetNodeId,
  barrierefrei,
  onToggleBarrierefrei,
  onSelectStartNode,
  onSelectTarget,
}: DestinationPickerProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'alle' | StandCategory>('alle');

  const trimmed = query.trim().toLowerCase();

  const filteredStands = useMemo(() => {
    return stands.filter((stand) => {
      if (activeCategory !== 'alle' && stand.category !== activeCategory) {
        return false;
      }
      if (!trimmed) return true;
      return (
        stand.name.toLowerCase().includes(trimmed) ||
        stand.roomNumber.toLowerCase().includes(trimmed) ||
        stand.description.toLowerCase().includes(trimmed) ||
        stand.floor.toLowerCase().includes(trimmed) ||
        (stand.organizer?.toLowerCase().includes(trimmed) ?? false)
      );
    });
  }, [stands, activeCategory, trimmed]);

  const matchingRooms = useMemo(() => {
    if (!trimmed) return [];
    const standNodeIds = new Set(filteredStands.map((s) => s.nodeId));
    return ROOM_NODES.filter((room) => {
      if (standNodeIds.has(room.id)) return false;
      return (
        (room.roomNumber?.toLowerCase().includes(trimmed) ?? false) ||
        room.label.toLowerCase().includes(trimmed) ||
        room.wing.toLowerCase().includes(trimmed) ||
        room.floor.toLowerCase().includes(trimmed)
      );
    }).slice(0, 12);
  }, [trimmed, filteredStands]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ziel und Startpunkt auswählen"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#F3C969]/25 bg-[#0A1E17] text-[#F5F2EA] shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F5F2EA]">
              Ziel &amp; Route wählen
            </h2>
            <p className="text-xs text-[#F5F2EA]/65">
              Suche nach Raumnummer (z. B. 195, 238, 128) oder Weihnachtsbasar-Stand
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zielauswahl schließen"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#122D23] text-[#F5F2EA] hover:bg-[#193D30] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + Start selector + Accessibility toggle */}
        <div className="space-y-3 border-b border-white/10 bg-[#081712] px-5 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F3C969]" />
            <label htmlFor="sgg-dest-search" className="sr-only">
              Raumnummer oder Basar-Stand suchen
            </label>
            <input
              id="sgg-dest-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Raumnummer (195, 238, 128, 300) oder Stand suchen…"
              className="min-h-[46px] w-full rounded-xl border border-[#F3C969]/30 bg-[#0E261D] pl-10 pr-4 text-sm text-[#F5F2EA] placeholder:text-[#F5F2EA]/45 focus:border-[#F3C969] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* Start Point */}
            <div className="flex flex-col gap-1">
              <label
                htmlFor="sgg-start-select"
                className="text-[11px] font-medium text-[#F5F2EA]/65"
              >
                Aktueller Startpunkt
              </label>
              <select
                id="sgg-start-select"
                value={currentStartNodeId}
                onChange={(e) => onSelectStartNode(e.target.value)}
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#0E261D] px-3 text-xs font-medium text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
              >
                <optgroup label="QR-Checkpoints & Eingänge">
                  {QR_CHECKPOINTS.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {FLOOR_META[cp.floor].shortName} · {cp.label} ({cp.qrCode})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Alle Räume">
                  {ROOM_NODES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {FLOOR_META[r.floor].shortName} · {r.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            {/* Barrierefrei Switch */}
            <div className="flex flex-col justify-end">
              <button
                type="button"
                role="switch"
                aria-checked={barrierefrei}
                onClick={() => onToggleBarrierefrei(!barrierefrei)}
                className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  barrierefrei
                    ? 'border-[#F3C969] bg-[#F3C969]/18 text-[#FDE68A]'
                    : 'border-white/15 bg-[#0E261D] text-[#F5F2EA]/80 hover:border-white/30'
                }`}
              >
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <Accessibility className="h-4 w-4 shrink-0" />
                  Barrierefrei (Aufzug bevorzugen)
                </span>
                <span className="font-mono-tabular text-[11px]">
                  {barrierefrei ? 'AN' : 'AUS'}
                </span>
              </button>
            </div>
          </div>

          {/* Category filter tabs */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Stand-Kategorie filtern"
          >
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F3C969] text-[#071510]'
                      : 'bg-[#112B21] text-[#F5F2EA]/75 hover:bg-[#193B2E] hover:text-[#F5F2EA]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable results list */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {filteredStands.length === 0 && matchingRooms.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#F5F2EA]/65">
              Kein passender Stand oder Raum für „{query}“ gefunden.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredStands.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-[#F3C969]">
                    Weihnachtsbasar-Stände ({filteredStands.length})
                  </h3>
                  <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0D241C]">
                    {filteredStands.map((stand) => {
                      const isSelected = currentTargetNodeId === stand.nodeId;
                      return (
                        <button
                          key={stand.id}
                          type="button"
                          onClick={() => {
                            onSelectTarget(stand.nodeId, stand);
                            onClose();
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#16362A] cursor-pointer ${
                            isSelected ? 'bg-[#193E30]' : ''
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-xs text-[#F5F2EA]/65">
                              <span
                                className="font-semibold"
                                style={{ color: CATEGORY_META[stand.category].accent }}
                              >
                                {CATEGORY_META[stand.category].label}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {FLOOR_META[stand.floor].shortName} · Raum {stand.roomNumber}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-sm font-semibold text-[#F5F2EA]">
                              {stand.name}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-xs text-[#F5F2EA]/65">
                              {stand.description}
                              {stand.schedule ? ` · ${stand.schedule}` : ''}
                            </p>
                          </div>
                          <span className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#F3C969]/15 px-3 text-xs font-semibold text-[#F3C969]">
                            <Navigation className="h-3.5 w-3.5" />
                            Route
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {matchingRooms.length > 0 && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold text-[#F5F2EA]/75">
                    Weitere Schulräume ({matchingRooms.length})
                  </h3>
                  <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0D241C]">
                    {matchingRooms.map((room) => (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() => {
                          onSelectTarget(room.id);
                          onClose();
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#16362A] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-[#F5F2EA]/60">
                            <span className="font-mono-tabular text-[#F3C969]">
                              {FLOOR_META[room.floor].shortName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{room.wing}</span>
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-[#F5F2EA]">
                            {room.label}
                          </div>
                        </div>
                        <span className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-[#F5F2EA]">
                          <MapPin className="h-3.5 w-3.5 text-[#F3C969]" />
                          Hinnavigieren
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

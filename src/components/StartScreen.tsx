import { useMemo, useState } from 'react';
import {
  Accessibility,
  Compass,
  Map as MapIcon,
  Megaphone,
  Navigation,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { FLOOR_META, NODE_MAP, QR_CHECKPOINTS, ROOM_NODES } from '../data/buildingGraph';
import { CATEGORY_META } from '../data/stands';
import type { BazaarMeta } from '../services/bazaarValidation';
import type { BazaarStand, StandCategory } from '../types/navigation';

interface StartScreenProps {
  stands: BazaarStand[];
  bazaarMeta?: BazaarMeta | null;
  startNodeId: string;
  barrierefrei: boolean;
  onSelectStartNode: (nodeId: string) => void;
  onToggleBarrierefrei: (next: boolean) => void;
  onStartNavigation: (targetNodeId: string, stand?: BazaarStand) => void;
  onOpenAdmin: () => void;
  onOpenQrStart: () => void;
  onOpenMap: () => void;
}

const CATEGORIES: Array<{ id: 'alle' | StandCategory; label: string }> = [
  { id: 'alle', label: 'Highlights' },
  { id: 'essen', label: 'Essen & Trinken' },
  { id: 'basteln', label: 'Basteln & Verkauf' },
  { id: 'buehne', label: 'Bühne & Musik' },
  { id: 'info', label: 'Info & WC' },
];

export function StartScreen({
  stands,
  bazaarMeta = null,
  startNodeId,
  barrierefrei,
  onSelectStartNode,
  onToggleBarrierefrei,
  onStartNavigation,
  onOpenAdmin,
  onOpenQrStart,
  onOpenMap,
}: StartScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'alle' | StandCategory>('alle');

  const trimmed = searchQuery.trim().toLowerCase();

  const visibleStands = useMemo(() => {
    return stands.filter((stand) => {
      if (trimmed) {
        return (
          stand.name.toLowerCase().includes(trimmed) ||
          stand.roomNumber.toLowerCase().includes(trimmed) ||
          stand.description.toLowerCase().includes(trimmed)
        );
      }
      if (selectedCategory === 'alle') return true;
      return stand.category === selectedCategory;
    });
  }, [stands, selectedCategory, trimmed]);

  const matchedRooms = useMemo(() => {
    if (!trimmed) return [];
    const standNodeSet = new Set(visibleStands.map((s) => s.nodeId));
    return ROOM_NODES.filter(
      (r) =>
        !standNodeSet.has(r.id) &&
        ((r.roomNumber?.toLowerCase().includes(trimmed) ?? false) ||
          r.label.toLowerCase().includes(trimmed) ||
          r.wing.toLowerCase().includes(trimmed)),
    ).slice(0, 6);
  }, [trimmed, visibleStands]);

  const defaultFeaturedStand = stands.find((s) => s.nodeId === 'OG-238') ?? stands[0];

  return (
    <div className="min-h-screen w-full bg-[#071510] text-[#F5F2EA]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#F3C969]/15 bg-[#071510]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="font-display text-lg font-semibold tracking-tight text-[#F5F2EA] whitespace-nowrap shrink-0">
            SGG Weihnachtsbasar
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenMap}
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#F3C969]/30 bg-[#0E241C] px-3.5 text-xs font-semibold text-[#F5F2EA] hover:border-[#F3C969] hover:text-[#F3C969] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapIcon className="h-4 w-4 text-[#F3C969]" />
              <span>Gebäudeplan</span>
            </button>

            <button
              type="button"
              onClick={onOpenQrStart}
              aria-label="QR-Startpunkt scannen oder wählen"
              className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#F3C969]/25 bg-[#0E241C] px-3 text-xs font-semibold text-[#F3C969] hover:bg-[#153429] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">QR-Startpunkt</span>
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Basar-Admin und QR-Druckmodus öffnen"
              className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#0E241C] text-[#F5F2EA]/85 hover:border-[#F3C969]/40 hover:text-[#F3C969] cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Grid: Full responsive 1440px layout + clean single-column mobile */}
      <main className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 lg:pt-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Hero & Setup Column */}
          <section className="space-y-6 lg:col-span-5">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#F3C969]">
                St.-Gotthard-Gymnasium Niederalteich · Indoor 3D-AR-Navigation
                {bazaarMeta?.published && bazaarMeta.openingHours
                  ? ` · ${bazaarMeta.openingHours}`
                  : ''}
              </p>
              <h1
                className="font-display text-3xl font-semibold leading-tight text-[#F5F2EA] sm:text-4xl"
                style={{ textWrap: 'balance' }}
              >
                {bazaarMeta?.published && bazaarMeta.eventTitle
                  ? bazaarMeta.eventTitle
                  : 'Sicher ans Ziel durch den Weihnachtsbasar.'}
              </h1>
              <p className="text-sm leading-relaxed text-[#F5F2EA]/75">
                Finde Waffelstand, Bastelwerkstatt, Schulchor und alle Klassenräume im
                Erdgeschoss, 1. Obergeschoss und Dachgeschoss — mit schwebendem 3D-Pfeil,
                QR-Checkpoints und interaktiver Gebäudekarte.
              </p>
            </div>

            {bazaarMeta?.published && bazaarMeta.announcement && (
              <div
                className="flex items-start gap-3 rounded-2xl border border-[#F3C969]/40 bg-[#132E24] px-4 py-3 text-xs leading-relaxed text-[#FDE68A]"
                data-testid="live-bazaar-announcement"
              >
                <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-[#F3C969]" />
                <p>{bazaarMeta.announcement}</p>
              </div>
            )}

            {/* Start point & Barrierefrei setup card */}
            <div className="space-y-4 rounded-2xl border border-[#F3C969]/20 bg-[#0D221B] p-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="start-checkpoint-select"
                  className="text-xs font-semibold text-[#F5F2EA]/80"
                >
                  Wo startest du gerade?
                </label>
                <select
                  id="start-checkpoint-select"
                  value={startNodeId}
                  onChange={(e) => onSelectStartNode(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#081712] px-3.5 text-sm font-medium text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                >
                  {!QR_CHECKPOINTS.some((cp) => cp.id === startNodeId) &&
                    NODE_MAP.has(startNodeId) && (
                      <option value={startNodeId}>
                        {FLOOR_META[NODE_MAP.get(startNodeId)!.floor].shortName} ·{' '}
                        {NODE_MAP.get(startNodeId)!.label}
                      </option>
                    )}
                  {QR_CHECKPOINTS.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {FLOOR_META[cp.floor].shortName} · {cp.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={barrierefrei}
                onClick={() => onToggleBarrierefrei(!barrierefrei)}
                className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-xs font-semibold transition-colors cursor-pointer ${
                  barrierefrei
                    ? 'border-[#F3C969] bg-[#F3C969]/15 text-[#FDE68A]'
                    : 'border-white/12 bg-[#081712] text-[#F5F2EA]/80 hover:border-white/25'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Accessibility className="h-4 w-4 shrink-0 text-[#F3C969]" />
                  <span>Barrierefrei (Aufzug bevorzugen)</span>
                </span>
                <span className="font-mono-tabular">{barrierefrei ? 'AN' : 'AUS'}</span>
              </button>

              {defaultFeaturedStand && (
                <button
                  type="button"
                  onClick={() =>
                    onStartNavigation(defaultFeaturedStand.nodeId, defaultFeaturedStand)
                  }
                  className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#F3C969] px-5 text-sm font-bold text-[#071510] shadow-lg transition-colors hover:bg-[#F7D785] active:scale-[0.99] cursor-pointer"
                >
                  <Compass className="h-4 w-4" />
                  <span>AR-Navigation starten</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenMap}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#F3C969]/30 bg-[#122D23] px-4 text-xs font-semibold text-[#F5F2EA] transition-colors hover:border-[#F3C969] hover:text-[#FDE68A] cursor-pointer"
              >
                <MapIcon className="h-4 w-4 text-[#F3C969]" />
                <span>Zimmer direkt im Gebäudeplan auswählen</span>
              </button>
            </div>

            {/* Privacy Notice (Required by user brief) */}
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-400/20 bg-[#0B1E17] px-4 py-3.5 text-xs leading-relaxed text-[#F5F2EA]/80">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#6EE7B7]" />
              <p>
                <strong className="font-semibold text-[#F5F2EA]">Datenschutz-Hinweis:</strong>{' '}
                Die Kamera wird nur lokal im Browser zur Navigation genutzt – es werden keine
                Bilder gespeichert oder übertragen.
              </p>
            </div>
          </section>

          {/* Right Catalog & Search Column */}
          <section className="space-y-4 lg:col-span-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-display text-xl font-semibold text-[#F5F2EA]">
                Basar-Katalog &amp; Raumsuche
              </h2>
              <span className="font-mono-tabular text-xs text-[#F5F2EA]/60">
                EG · 1. OG · DG · {stands.length} Stände
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F3C969]" />
              <label htmlFor="start-catalog-search" className="sr-only">
                Raumnummer oder Stand suchen
              </label>
              <input
                id="start-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Raumnummer (z. B. 195, 238, 128) oder Stand eingeben…"
                className="min-h-[48px] w-full rounded-xl border border-[#F3C969]/25 bg-[#0D221B] pl-10 pr-4 text-sm text-[#F5F2EA] placeholder:text-[#F5F2EA]/45 focus:border-[#F3C969] focus:outline-none"
              />
            </div>

            {/* Category Filter Controls */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Kategorien"
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id && !trimmed;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory(cat.id);
                    }}
                    className={`min-h-[40px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#F3C969] text-[#071510]'
                        : 'bg-[#0D221B] text-[#F5F2EA]/75 hover:bg-[#153328] hover:text-[#F5F2EA]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Stands Grid */}
            {visibleStands.length === 0 && matchedRooms.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0D221B] px-5 py-10 text-center text-sm text-[#F5F2EA]/65">
                Keine Ergebnisse für „{searchQuery}“. Probiere eine Raumnummer wie 195, 238 oder 128.
              </div>
            ) : (
              <div className="space-y-4">
                {visibleStands.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {visibleStands.map((stand) => (
                      <button
                        key={stand.id}
                        type="button"
                        onClick={() => onStartNavigation(stand.nodeId, stand)}
                        className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#0D221B] p-4 text-left transition-colors hover:border-[#F3C969]/45 hover:bg-[#132E24] cursor-pointer"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className="font-semibold"
                              style={{ color: CATEGORY_META[stand.category].accent }}
                            >
                              {CATEGORY_META[stand.category].label}
                            </span>
                            <span className="font-mono-tabular text-[#F5F2EA]/70">
                              {FLOOR_META[stand.floor].shortName} · {stand.roomNumber}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-[#F5F2EA] group-hover:text-[#FDE68A]">
                            {stand.name}
                          </h3>
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#F5F2EA]/65">
                            {stand.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-white/8 pt-2.5 text-xs">
                          <span className="truncate text-[#F5F2EA]/55">
                            {stand.schedule ?? stand.organizer ?? 'Weihnachtsbasar'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#F3C969] whitespace-nowrap shrink-0">
                            <Navigation className="h-3.5 w-3.5" />
                            Los
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {matchedRooms.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#F5F2EA]/70">
                      Direkte Raumtreffer
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {matchedRooms.map((room) => (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => onStartNavigation(room.id)}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D221B] px-4 py-3 text-left hover:border-[#F3C969]/45 cursor-pointer"
                        >
                          <div>
                            <div className="text-sm font-semibold text-[#F5F2EA]">
                              {room.label}
                            </div>
                            <div className="text-xs text-[#F5F2EA]/60">
                              {FLOOR_META[room.floor].fullName} · {room.wing}
                            </div>
                          </div>
                          <Navigation className="h-4 w-4 text-[#F3C969]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

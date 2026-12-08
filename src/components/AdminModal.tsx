import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Plus,
  Printer,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useFirebaseAuth } from '../context/FirebaseAuthContext';
import {
  FLOOR_META,
  NODE_MAP,
  QR_CHECKPOINTS,
  ROOM_NODES,
} from '../data/buildingGraph';
import { CATEGORY_META } from '../data/stands';
import { parseImportedStandsJson } from '../navigation/pathfinder';
import {
  addAdminToFirestore,
  DEFAULT_BAZAAR_META,
  deleteStandFromFirestore,
  listAdminsFromFirestore,
  removeAdminFromFirestore,
  saveBazaarMetaToFirestore,
  saveStandToFirestore,
  seedInitialStandsToFirestore,
  syncStandsBatchToFirestore,
} from '../services/bazaarFirestore';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  type AdminAccount,
  type BazaarMeta,
} from '../services/bazaarValidation';
import type { BazaarStand, StandCategory } from '../types/navigation';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  stands: BazaarStand[];
  hasCloudStands: boolean;
  bazaarMeta: BazaarMeta | null;
}

type AdminTab = 'stands' | 'info' | 'admins' | 'qr';

function extractReadableError(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('Quota exceeded')) {
        return 'Firestore-Tageskontingent erreicht. Bitte morgen erneut versuchen.';
      }
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Fehlende Berechtigung in Firestore. Bitte als verifizierter Admin anmelden.';
      }
      return parsed.error;
    }
  } catch {
    // Plain message
  }
  return err.message || fallback;
}

export function AdminModal({
  open,
  onClose,
  stands,
  hasCloudStands,
  bazaarMeta,
}: AdminModalProps) {
  const {
    authReady,
    user,
    isAdmin,
    checkingRole,
    authError,
    signInWithGoogle,
    logout,
    refreshAdminStatus,
  } = useFirebaseAuth();

  const [tab, setTab] = useState<AdminTab>('stands');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);

  // Stand form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nodeId, setNodeId] = useState('EG-195');
  const [category, setCategory] = useState<StandCategory>('essen');
  const [description, setDescription] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [schedule, setSchedule] = useState('');
  const [published, setPublished] = useState(true);
  const [importText, setImportText] = useState('');
  const [showImportBox, setShowImportBox] = useState(false);

  // Live Bazaar Meta form state
  const [metaTitle, setMetaTitle] = useState(DEFAULT_BAZAAR_META.eventTitle);
  const [metaHours, setMetaHours] = useState(DEFAULT_BAZAAR_META.openingHours);
  const [metaAnnouncement, setMetaAnnouncement] = useState('');
  const [metaPublished, setMetaPublished] = useState(false);

  // Admin accounts management state
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  // QR data URLs
  const [qrImages, setQrImages] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!bazaarMeta) return;
    setMetaTitle(bazaarMeta.eventTitle);
    setMetaHours(bazaarMeta.openingHours);
    setMetaAnnouncement(bazaarMeta.announcement);
    setMetaPublished(bazaarMeta.published);
  }, [bazaarMeta]);

  const loadAdmins = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdmins(true);
    try {
      const list = await listAdminsFromFirestore();
      setAdmins(list);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Admin-Liste konnte nicht geladen werden.'),
      });
    } finally {
      setLoadingAdmins(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (open && tab === 'admins' && isAdmin) {
      void loadAdmins();
    }
  }, [open, tab, isAdmin, loadAdmins]);

  useEffect(() => {
    if (!open || tab !== 'qr') return;
    let active = true;

    async function generateAllQrs() {
      const entries: Record<string, string> = {};
      for (const cp of QR_CHECKPOINTS) {
        if (!cp.qrCode) continue;
        try {
          entries[cp.qrCode] = await QRCode.toDataURL(cp.qrCode, {
            width: 240,
            margin: 1,
            color: { dark: '#071510', light: '#FFFFFF' },
          });
        } catch {
          // Skip failed QR
        }
      }
      if (active) setQrImages(entries);
    }

    void generateAllQrs();
    return () => {
      active = false;
    };
  }, [open, tab]);

  if (!open) return null;

  function resetStandForm() {
    setEditingId(null);
    setName('');
    setNodeId('EG-195');
    setCategory('essen');
    setDescription('');
    setOrganizer('');
    setSchedule('');
    setPublished(true);
  }

  function startEditStand(stand: BazaarStand) {
    setEditingId(stand.id);
    setName(stand.name);
    setNodeId(stand.nodeId);
    setCategory(stand.category);
    setDescription(stand.description);
    setOrganizer(stand.organizer ?? '');
    setSchedule(stand.schedule ?? '');
    setPublished(stand.published ?? true);
    setFeedback(null);
  }

  async function handleSaveStand(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await saveStandToFirestore(
        {
          id: editingId ?? undefined,
          name,
          nodeId,
          category,
          description,
          organizer,
          schedule,
          published,
        },
        user.uid,
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({
          type: 'ok',
          text: editingId
            ? `Stand „${name.trim()}“ in Firebase aktualisiert.`
            : `Stand „${name.trim()}“ in Firebase gespeichert.`,
        });
        resetStandForm();
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Stand konnte nicht gespeichert werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublished(stand: BazaarStand) {
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      const nextPublished = !(stand.published ?? true);
      const res = await saveStandToFirestore(
        {
          id: stand.id,
          name: stand.name,
          nodeId: stand.nodeId,
          category: stand.category,
          description: stand.description,
          organizer: stand.organizer,
          schedule: stand.schedule,
          highlight: stand.highlight,
          published: nextPublished,
        },
        user.uid,
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({
          type: 'ok',
          text: nextPublished
            ? `„${stand.name}“ ist jetzt live für Besucher sichtbar.`
            : `„${stand.name}“ wurde als Entwurf verborgen.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Sichtbarkeit konnte nicht geändert werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteStand(stand: BazaarStand) {
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      await deleteStandFromFirestore(stand.id);
      if (editingId === stand.id) resetStandForm();
      setFeedback({ type: 'ok', text: `Stand „${stand.name}“ aus Firebase entfernt.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Stand konnte nicht gelöscht werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSeedDefaultsToCloud() {
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      const count = await seedInitialStandsToFirestore(user.uid);
      setFeedback({
        type: 'ok',
        text: `${count} Standard-Stände in Firebase Firestore veröffentlicht.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Standard-Stände konnten nicht gespeichert werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(stands, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sgg-weihnachtsbasar-staende.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: 'JSON-Konfiguration heruntergeladen.' });
  }

  async function handleImportJsonText(rawJson: string) {
    if (!user || !isAdmin) return;
    const res = parseImportedStandsJson(rawJson);
    if (res.error || !res.stands) {
      setFeedback({ type: 'err', text: res.error ?? 'Import fehlgeschlagen.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const count = await syncStandsBatchToFirestore(res.stands, user.uid);
      setImportText('');
      setShowImportBox(false);
      setFeedback({
        type: 'ok',
        text: `${count} Stände validiert und live in Firebase gespeichert.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Cloud-Import fehlgeschlagen.'),
      });
    } finally {
      setBusy(false);
    }
  }

  function handleFileImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      void handleImportJsonText(String(reader.result ?? ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleSaveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await saveBazaarMetaToFirestore(
        {
          eventTitle: metaTitle,
          announcement: metaAnnouncement,
          openingHours: metaHours,
          published: metaPublished,
        },
        user.uid,
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setFeedback({
          type: 'ok',
          text: 'Live-Hinweis & Öffnungszeiten in Firebase gespeichert.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Hinweis konnte nicht gespeichert werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await addAdminToFirestore(
        {
          uid: newAdminUid,
          displayName: newAdminName,
          email: newAdminEmail,
        },
        user.uid,
      );
      if (res.error) {
        setFeedback({ type: 'err', text: res.error });
      } else {
        setNewAdminUid('');
        setNewAdminName('');
        setNewAdminEmail('');
        setFeedback({ type: 'ok', text: 'Neuer Administrator in Firebase freigeschaltet.' });
        await loadAdmins();
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Administrator konnte nicht hinzugefügt werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveAdmin(target: AdminAccount) {
    if (!user || !isAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      await removeAdminFromFirestore(target.uid);
      setFeedback({ type: 'ok', text: `Admin-Rechte für „${target.displayName}“ entfernt.` });
      await loadAdmins();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractReadableError(err, 'Admin konnte nicht entfernt werden.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyUid() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard blocked in sandbox
    }
  }

  const requiresAdminTab = tab !== 'qr';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Basar-Admin und QR-Druckmodus"
      data-testid="admin-modal"
    >
      <div className="print-only-container flex h-full max-h-screen w-full max-w-4xl flex-col overflow-hidden border border-[#F3C969]/25 bg-[#0A1E17] text-[#F5F2EA] shadow-2xl sm:h-auto sm:max-h-[90vh] sm:rounded-3xl">
        {/* Header */}
        <div className="no-print flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold">
              Basar-Admin &amp; Firebase Cloud
            </h2>
            <p className="text-xs text-[#F5F2EA]/65">
              Live-Verwaltung für Stände, Durchsagen, Admins und druckbare QR-Schilder
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Aus Firebase abmelden"
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#122D23] px-3 text-xs font-medium text-[#F5F2EA]/85 hover:border-[#F3C969]/40 hover:text-[#F3C969] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Abmelden</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Basar-Admin schließen"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#122D23] hover:bg-[#193D30] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#081712] px-4 py-3 sm:px-5">
          <div
            className="inline-flex flex-wrap rounded-xl border border-white/10 bg-[#0D221B] p-1"
            role="tablist"
            aria-label="Admin-Bereiche"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stands'}
              onClick={() => {
                setTab('stands');
                setFeedback(null);
              }}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'stands'
                  ? 'bg-[#F3C969] text-[#071510]'
                  : 'text-[#F5F2EA]/75 hover:text-[#F5F2EA]'
              }`}
            >
              Stände ({stands.length})
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'info'}
              onClick={() => {
                setTab('info');
                setFeedback(null);
              }}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'info'
                  ? 'bg-[#F3C969] text-[#071510]'
                  : 'text-[#F5F2EA]/75 hover:text-[#F5F2EA]'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Live-Info</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admins'}
              onClick={() => {
                setTab('admins');
                setFeedback(null);
              }}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'admins'
                  ? 'bg-[#F3C969] text-[#071510]'
                  : 'text-[#F5F2EA]/75 hover:text-[#F5F2EA]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Admins</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'qr'}
              onClick={() => {
                setTab('qr');
                setFeedback(null);
              }}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'qr'
                  ? 'bg-[#F3C969] text-[#071510]'
                  : 'text-[#F5F2EA]/75 hover:text-[#F5F2EA]'
              }`}
            >
              QR-Druck ({QR_CHECKPOINTS.length})
            </button>
          </div>

          {tab === 'qr' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F3C969] px-3.5 text-xs font-bold text-[#071510] hover:bg-[#F7D785] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Drucken</span>
            </button>
          )}
        </div>

        {/* Auth Gate for Admin-protected tabs (Stände, Live-Info, Admins) */}
        {requiresAdminTab && (!authReady || checkingRole) && (
          <div className="no-print flex flex-1 flex-col items-center justify-center gap-3 p-10 text-center">
            <RefreshCw className="h-6 w-6 animate-spin text-[#F3C969]" />
            <p className="text-sm text-[#F5F2EA]/75">Prüfe Firebase-Anmeldung &amp; Admin-Rechte…</p>
          </div>
        )}

        {requiresAdminTab && authReady && !checkingRole && !user && (
          <div
            className="no-print flex flex-1 flex-col items-center justify-center p-6 sm:p-10"
            data-testid="admin-login-gate"
          >
            <div className="w-full max-w-md space-y-5 rounded-2xl border border-[#F3C969]/25 bg-[#0D241C] p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3C969]/15 text-[#F3C969]">
                <Lock className="h-6 w-6" />
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-[#F5F2EA]">
                  Admin-Anmeldung mit Google
                </h3>
                <p className="text-xs leading-relaxed text-[#F5F2EA]/75">
                  Änderungen an Weihnachtsbasar-Ständen, Live-Durchsagen und Admin-Berechtigungen
                  werden zentral in Firebase Firestore gespeichert und sofort an alle Besucher
                  synchronisiert.
                </p>
              </div>

              {authError && (
                <div className="rounded-xl border border-red-400/30 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#F3C969] px-5 text-sm font-bold text-[#071510] transition-colors hover:bg-[#F7D785] cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>Mit Google anmelden</span>
              </button>

              <p className="text-[11px] text-[#F5F2EA]/55">
                Tipp: Der Reiter <strong>QR-Druck</strong> ist auch ohne Anmeldung direkt verfügbar.
              </p>
            </div>
          </div>
        )}

        {requiresAdminTab && authReady && !checkingRole && user && !isAdmin && (
          <div
            className="no-print flex flex-1 flex-col items-center justify-center p-6 sm:p-10"
            data-testid="admin-unauthorized-gate"
          >
            <div className="w-full max-w-md space-y-4 rounded-2xl border border-amber-400/30 bg-[#0D241C] p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-semibold text-[#F5F2EA]">
                  Kein Admin-Zugriff freigeschaltet
                </h3>
                <p className="text-xs leading-relaxed text-[#F5F2EA]/75">
                  Angemeldet als <strong>{user.email}</strong>. Bitte teile deine Benutzer-ID mit
                  dem Hauptadministrator, damit dein Konto im Reiter „Admins“ freigeschaltet wird.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#081712] p-3 text-left">
                <div className="text-[11px] text-[#F5F2EA]/55">Deine Firebase-UID</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="truncate font-mono-tabular text-xs text-[#F3C969]">
                    {user.uid}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-[#122D23] px-2.5 text-[11px] font-medium text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer shrink-0"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        <span>Kopiert</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Kopieren</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void refreshAdminStatus()}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F3C969]/35 bg-[#122D23] px-4 text-xs font-semibold text-[#F3C969] hover:bg-[#193D30] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Status erneut prüfen</span>
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#081712] px-4 text-xs font-medium text-[#F5F2EA]/80 hover:text-[#F5F2EA] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Konto wechseln</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Authenticated Admin Status Bar + Feedback */}
        {requiresAdminTab && authReady && !checkingRole && user && isAdmin && (
          <div className="no-print flex-1 space-y-5 overflow-y-auto p-5">
            {/* Signed-in Admin Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-[#0D241C] px-4 py-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Shield className="h-4 w-4 shrink-0 text-emerald-300" />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#F5F2EA]">
                    {user.displayName || 'Basar-Administrator'}{' '}
                    <span className="font-normal text-[#F5F2EA]/65">({user.email})</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
                    <Cloud className="h-3 w-3 shrink-0" />
                    <span>
                      {hasCloudStands
                        ? `Firebase Live-Sync aktiv (${stands.length} Stände in Firestore)`
                        : 'Firestore verbunden · noch keine Cloud-Stände veröffentlicht'}
                    </span>
                  </div>
                </div>
              </div>

              {!hasCloudStands && tab === 'stands' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSeedDefaultsToCloud()}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F3C969] px-3.5 text-xs font-bold text-[#071510] hover:bg-[#F7D785] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <CloudUpload className="h-4 w-4" />
                  <span>Standard-Stände in Cloud laden</span>
                </button>
              )}
            </div>

            {feedback && (
              <div
                role="status"
                className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'border-emerald-400/30 bg-emerald-950/50 text-emerald-200'
                    : 'border-red-400/30 bg-red-950/50 text-red-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 1: STÄNDE-EDITOR (FIREBASE FIRESTORE) */}
            {/* ============================================================== */}
            {tab === 'stands' && (
              <>
                <form
                  onSubmit={(e) => void handleSaveStand(e)}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#0D241C] p-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#F3C969]">
                      {editingId ? 'Stand bearbeiten' : 'Neuen Basar-Stand in Firebase anlegen'}
                    </h3>
                    {editingId && (
                      <button
                        type="button"
                        onClick={resetStandForm}
                        className="text-xs text-[#F5F2EA]/65 underline hover:text-[#F5F2EA] cursor-pointer"
                      >
                        Abbrechen
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="admin-stand-name"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Standname *
                      </label>
                      <input
                        id="admin-stand-name"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.STAND_NAME_MAX}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="z. B. Crêpes & Heiße Schokolade"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-stand-room"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Raum *
                      </label>
                      <select
                        id="admin-stand-room"
                        value={nodeId}
                        onChange={(e) => setNodeId(e.target.value)}
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      >
                        {ROOM_NODES.map((r) => (
                          <option key={r.id} value={r.id}>
                            {FLOOR_META[r.floor].shortName} · {r.roomNumber ?? r.label} ({r.wing})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-stand-cat"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Kategorie
                      </label>
                      <select
                        id="admin-stand-cat"
                        value={category}
                        onChange={(e) => setCategory(e.target.value as StandCategory)}
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      >
                        {(Object.keys(CATEGORY_META) as StandCategory[]).map((k) => (
                          <option key={k} value={k}>
                            {CATEGORY_META[k].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="admin-stand-org"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Klasse / Gruppe
                      </label>
                      <input
                        id="admin-stand-org"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.ORGANIZER_MAX}
                        value={organizer}
                        onChange={(e) => setOrganizer(e.target.value)}
                        placeholder="z. B. Klasse 9b"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-stand-time"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Uhrzeit / Hinweis
                      </label>
                      <input
                        id="admin-stand-time"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.SCHEDULE_MAX}
                        value={schedule}
                        onChange={(e) => setSchedule(e.target.value)}
                        placeholder="z. B. 14:00 – 18:00 Uhr"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor="admin-stand-desc"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Kurzbeschreibung
                      </label>
                      <input
                        id="admin-stand-desc"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Kurze Info zum Angebot am Stand…"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 pt-1 text-xs text-[#F5F2EA]/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={published}
                      onChange={(e) => setPublished(e.target.checked)}
                      className="h-4 w-4 accent-[#F3C969]"
                    />
                    <span>Sofort für alle Besucher veröffentlichen (Live in der App sichtbar)</span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F3C969] px-4 text-xs font-bold text-[#071510] hover:bg-[#F7D785] disabled:opacity-50 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{editingId ? 'In Firebase aktualisieren' : 'In Firebase speichern'}</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#081712] px-3 text-xs font-medium text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-[#F3C969]" />
                        <span>JSON Export</span>
                      </button>

                      <label className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-[#081712] px-3 text-xs font-medium text-[#F5F2EA] hover:border-[#F3C969]/40">
                        <Upload className="h-3.5 w-3.5 text-[#F3C969]" />
                        <span>JSON Datei</span>
                        <input
                          type="file"
                          accept="application/json,.json"
                          onChange={handleFileImport}
                          className="sr-only"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setShowImportBox((v) => !v)}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#081712] px-3 text-xs font-medium text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer"
                      >
                        JSON einfügen
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSeedDefaultsToCloud()}
                        className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#081712] px-3 text-xs font-medium text-[#F5F2EA]/75 hover:text-[#F5F2EA] disabled:opacity-50 cursor-pointer"
                      >
                        <CloudUpload className="h-3.5 w-3.5" />
                        <span>Standard-Stände sync</span>
                      </button>
                    </div>
                  </div>
                </form>

                {showImportBox && (
                  <div className="space-y-2 rounded-2xl border border-[#F3C969]/25 bg-[#081712] p-4">
                    <label
                      htmlFor="admin-json-textarea"
                      className="text-xs font-semibold text-[#F3C969]"
                    >
                      JSON-Array einfügen und in Firebase übernehmen
                    </label>
                    <textarea
                      id="admin-json-textarea"
                      rows={4}
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder='[{"name": "Glühweinstand", "nodeId": "EG-195", "category": "essen", "description": "..."}]'
                      className="w-full rounded-xl border border-white/15 bg-[#0D221B] p-3 font-mono-tabular text-xs text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleImportJsonText(importText)}
                      className="min-h-[40px] rounded-xl bg-[#F3C969] px-4 text-xs font-bold text-[#071510] disabled:opacity-50 cursor-pointer"
                    >
                      JSON validieren &amp; in Cloud importieren
                    </button>
                  </div>
                )}

                {/* Existing Stands List */}
                <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0D241C]">
                  {stands.map((s) => {
                    const isLive = s.published !== false;
                    return (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5F2EA]/65">
                            <span
                              className="font-semibold"
                              style={{ color: CATEGORY_META[s.category].accent }}
                            >
                              {CATEGORY_META[s.category].shortLabel}
                            </span>
                            <span>·</span>
                            <span className="font-mono-tabular">
                              {FLOOR_META[s.floor].shortName} · Raum {s.roomNumber}
                            </span>
                            {!isLive && (
                              <>
                                <span>·</span>
                                <span className="font-semibold text-amber-300">Entwurf</span>
                              </>
                            )}
                          </div>
                          <div className="truncate text-sm font-semibold text-[#F5F2EA]">
                            {s.name}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {hasCloudStands && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleTogglePublished(s)}
                              aria-label={
                                isLive
                                  ? `Stand '${s.name}' verbergen`
                                  : `Stand '${s.name}' veröffentlichen`
                              }
                              className={`flex min-h-[38px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer ${
                                isLive
                                  ? 'border-emerald-400/30 text-emerald-200 hover:bg-emerald-950/40'
                                  : 'border-amber-400/35 text-amber-200 hover:bg-amber-950/40'
                              }`}
                            >
                              {isLive ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Live</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Entwurf</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEditStand(s)}
                            className="min-h-[38px] rounded-lg border border-white/15 px-3 text-xs font-medium text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer"
                          >
                            Bearbeiten
                          </button>
                          {hasCloudStands && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeleteStand(s)}
                              aria-label={`Stand '${s.name}' löschen`}
                              className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-red-400/25 text-red-300 hover:bg-red-950/50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* ============================================================== */}
            {/* TAB 2: LIVE-DURCHSAGE & ÖFFNUNGSZEITEN (/bazaarMeta/config) */}
            {/* ============================================================== */}
            {tab === 'info' && (
              <form
                onSubmit={(e) => void handleSaveMeta(e)}
                className="space-y-4 rounded-2xl border border-white/10 bg-[#0D241C] p-5"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#F3C969]">
                    Live-Hinweisbanner &amp; Basar-Infos
                  </h3>
                  <p className="mt-0.5 text-xs text-[#F5F2EA]/65">
                    Veröffentlichte Hinweise erscheinen in Echtzeit oben auf der Startseite aller
                    Besucher-Smartphones (z. B. Chor-Beginn, Tombola-Ausgabe, Wetterhinweis).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="meta-event-title"
                      className="mb-1 block text-xs text-[#F5F2EA]/75"
                    >
                      Veranstaltungstitel *
                    </label>
                    <input
                      id="meta-event-title"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.META_TITLE_MAX}
                      value={metaTitle}
                      onChange={(e) => setMetaTitle(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="meta-hours"
                      className="mb-1 block text-xs text-[#F5F2EA]/75"
                    >
                      Öffnungszeiten
                    </label>
                    <input
                      id="meta-hours"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.META_HOURS_MAX}
                      value={metaHours}
                      onChange={(e) => setMetaHours(e.target.value)}
                      placeholder="z. B. Samstag, 14:00 – 18:00 Uhr"
                      className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="meta-announcement"
                      className="mb-1 block text-xs text-[#F5F2EA]/75"
                    >
                      Aktuelle Live-Durchsage (max. {BLUEPRINT_LIMITS.META_ANNOUNCEMENT_MAX} Zeichen)
                    </label>
                    <textarea
                      id="meta-announcement"
                      rows={3}
                      maxLength={BLUEPRINT_LIMITS.META_ANNOUNCEMENT_MAX}
                      value={metaAnnouncement}
                      onChange={(e) => setMetaAnnouncement(e.target.value)}
                      placeholder="z. B. Um 15:45 Uhr singt der Unterstufenchor in der zentralen Halle 159a!"
                      className="w-full rounded-xl border border-white/15 bg-[#081712] p-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-[#F5F2EA]/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={metaPublished}
                    onChange={(e) => setMetaPublished(e.target.checked)}
                    className="h-4 w-4 accent-[#F3C969]"
                  />
                  <span>Live-Banner für alle Besucher einblenden</span>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F3C969] px-5 text-xs font-bold text-[#071510] hover:bg-[#F7D785] disabled:opacity-50 cursor-pointer"
                >
                  <Megaphone className="h-4 w-4" />
                  <span>Live-Info in Firebase speichern</span>
                </button>
              </form>
            )}

            {/* ============================================================== */}
            {/* TAB 3: ADMIN-VERWALTUNG (RBAC /admins/{uid}) */}
            {/* ============================================================== */}
            {tab === 'admins' && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => void handleAddAdmin(e)}
                  className="space-y-3 rounded-2xl border border-white/10 bg-[#0D241C] p-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[#F3C969]">
                      Weiteren Administrator freischalten
                    </h3>
                    <p className="mt-0.5 text-xs text-[#F5F2EA]/65">
                      Lass neue Helfer sich einmal mit Google anmelden und ihre angezeigte
                      Firebase-UID hier eintragen.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="new-admin-uid"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Firebase-UID *
                      </label>
                      <input
                        id="new-admin-uid"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.ADMIN_UID_MAX}
                        value={newAdminUid}
                        onChange={(e) => setNewAdminUid(e.target.value)}
                        placeholder="z. B. k8X2mP9..."
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 font-mono-tabular text-xs text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-admin-name"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Name *
                      </label>
                      <input
                        id="new-admin-name"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.ADMIN_NAME_MAX}
                        value={newAdminName}
                        onChange={(e) => setNewAdminName(e.target.value)}
                        placeholder="z. B. Frau Müller (SMV)"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-admin-email"
                        className="mb-1 block text-xs text-[#F5F2EA]/75"
                      >
                        Google E-Mail *
                      </label>
                      <input
                        id="new-admin-email"
                        type="email"
                        maxLength={BLUEPRINT_LIMITS.ADMIN_EMAIL_MAX}
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="name@schule.de"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#081712] px-3 text-sm text-[#F5F2EA] focus:border-[#F3C969] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F3C969] px-4 text-xs font-bold text-[#071510] hover:bg-[#F7D785] disabled:opacity-50 cursor-pointer"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Admin-Zugriff erteilen</span>
                  </button>
                </form>

                {/* Registered Admins List */}
                <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#0D241C]">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div>
                      <div className="text-sm font-semibold text-[#F5F2EA]">
                        Hauptadministrator (System-Standard)
                      </div>
                      <div className="font-mono-tabular text-xs text-[#F5F2EA]/65">
                        {BOOTSTRAPPED_ADMIN_EMAIL}
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[#F3C969]">
                      Geschützt
                    </span>
                  </div>

                  {loadingAdmins ? (
                    <div className="px-4 py-5 text-center text-xs text-[#F5F2EA]/60">
                      Lade weitere Administratoren…
                    </div>
                  ) : admins.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-[#F5F2EA]/60">
                      Noch keine zusätzlichen Administratoren eingetragen.
                    </div>
                  ) : (
                    admins.map((adm) => (
                      <div
                        key={adm.uid}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-[#F5F2EA]">
                            {adm.displayName}
                          </div>
                          <div className="truncate font-mono-tabular text-xs text-[#F5F2EA]/65">
                            {adm.email} · UID: {adm.uid}
                          </div>
                        </div>
                        {adm.uid !== user.uid && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemoveAdmin(adm)}
                            aria-label={`Admin '${adm.displayName}' entfernen`}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-400/25 px-3 text-xs font-medium text-red-300 hover:bg-red-950/50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Entziehen</span>
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: QR-SCHILDER-DRUCKMODUS (immer direkt erreichbar) */}
        {/* ================================================================ */}
        {tab === 'qr' && (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  Druckvorlage: QR-Navigationsschilder
                </h3>
                <p className="text-xs text-[#F5F2EA]/70 print:text-slate-600">
                  St.-Gotthard-Gymnasium Niederalteich · Weihnachtsbasar Indoor-Navigation (auf
                  Augenhöhe anbringen)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {QR_CHECKPOINTS.map((cp) => (
                <article
                  key={cp.id}
                  className="qr-print-card flex items-center gap-4 rounded-2xl border border-[#F3C969]/30 bg-white p-4 text-[#071510]"
                >
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5">
                    {cp.qrCode && qrImages[cp.qrCode] ? (
                      <img
                        src={qrImages[cp.qrCode]}
                        alt={`QR-Code für ${cp.qrCode}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="font-mono-tabular text-[10px] text-slate-500">
                        Lädt QR…
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-bold tracking-wide text-[#153328]">
                      SGG WEIHNACHTSBASAR · {FLOOR_META[cp.floor].shortName}
                    </div>
                    <h4 className="font-display text-base font-bold leading-snug text-[#071510]">
                      {cp.label}
                    </h4>
                    <div className="font-mono-tabular text-sm font-bold text-[#9A3412]">
                      {cp.qrCode}
                    </div>
                    <p className="text-[11px] leading-snug text-slate-600">
                      <strong>Montage-Info:</strong>{' '}
                      {cp.qrOrientationHint ??
                        `${cp.wing} · Blickrichtung ${cp.defaultFacingDeg ?? 0}°`}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

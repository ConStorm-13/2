import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Footprints,
  Home,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  QrCode,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  VideoOff,
  X,
} from 'lucide-react';
import { AdminModal } from './components/AdminModal';
import { ArArrowCanvas } from './components/ArArrowCanvas';
import { CameraFeed } from './components/CameraFeed';
import { DestinationPicker } from './components/DestinationPicker';
import { MinimapSvg } from './components/MinimapSvg';
import { QrScannerModal } from './components/QrScannerModal';
import { SimulatedCorridorBg } from './components/SimulatedCorridorBg';
import { StartScreen } from './components/StartScreen';
import { useFirebaseAuth } from './context/FirebaseAuthContext';
import {
  FLOOR_META,
  NAV_NODES,
  NODE_MAP,
  findNodeByQrCode,
} from './data/buildingGraph';
import { CATEGORY_META, INITIAL_STANDS } from './data/stands';
import { computeArrowOrientation, findRoute } from './navigation/pathfinder';
import { subscribeBazaarMeta, subscribeStands } from './services/bazaarFirestore';
import type { BazaarMeta } from './services/bazaarValidation';
import type { BazaarStand, FloorId, NavNode, RouteStep } from './types/navigation';

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

function renderTurnIcon(action: RouteStep['turnAction']) {
  const cls = 'h-6 w-6 shrink-0 text-[#071510]';
  switch (action) {
    case 'left':
      return <CornerUpLeft className={cls} />;
    case 'right':
      return <CornerUpRight className={cls} />;
    case 'stairs-up':
    case 'elevator-up':
      return <ArrowUp className={cls} />;
    case 'stairs-down':
    case 'elevator-down':
      return <ArrowDown className={cls} />;
    case 'uturn':
      return <RotateCcw className={cls} />;
    case 'arrive':
      return <Flag className={cls} />;
    default:
      return <ArrowUp className={cls} />;
  }
}

export default function App() {
  const { authReady, isAdmin } = useFirebaseAuth();

  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [cloudStands, setCloudStands] = useState<BazaarStand[]>([]);
  const [hasCloudStands, setHasCloudStands] = useState<boolean>(false);
  const [bazaarMeta, setBazaarMeta] = useState<BazaarMeta | null>(null);
  const [screen, setScreen] = useState<'start' | 'navigate'>(autostart ? 'navigate' : 'start');

  // Navigation graph state
  const [currentNodeId, setCurrentNodeId] = useState<string>('EG-159a');
  const [targetNodeId, setTargetNodeId] = useState<string>(autostart ? 'OG-238' : 'OG-238');
  const [barrierefrei, setBarrierefrei] = useState<boolean>(false);

  // Camera & Sensor state
  const [cameraMode, setCameraMode] = useState<'demo' | 'live'>('demo');
  const [cameraStatusMsg, setCameraStatusMsg] = useState<string | null>(null);
  const [sensorHeadingDeg, setSensorHeadingDeg] = useState<number | null>(null);
  const [manualHeadingDeg, setManualHeadingDeg] = useState<number>(180);
  const [compassOffsetDeg, setCompassOffsetDeg] = useState<number>(0);
  const [iosNeedsCompassPermission, setIosNeedsCompassPermission] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isAppleTouch = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const DevOrient = window.DeviceOrientationEvent as DeviceOrientationEventWithPermission | undefined;
    return Boolean(isAppleTouch && DevOrient && typeof DevOrient.requestPermission === 'function');
  });
  const [compassActive, setCompassActive] = useState<boolean>(false);

  // UI Overlays & Docks
  const [mapFloor, setMapFloor] = useState<FloorId>('EG');
  const [minimapCollapsed, setMinimapCollapsed] = useState<boolean>(false);
  const [minimapExpanded, setMinimapExpanded] = useState<boolean>(false);
  const [inspectedRoomNodeId, setInspectedRoomNodeId] = useState<string | null>(null);
  const [showCalibration, setShowCalibration] = useState<boolean>(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false);
  const [adminOpen, setAdminOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Live Firestore subscription for bazaar stands (public published docs, or all docs for verified admins)
  useEffect(() => {
    if (!authReady) return;
    const unsubscribe = subscribeStands(
      isAdmin,
      (nextStands, hasDocs) => {
        setCloudStands(nextStands);
        setHasCloudStands(hasDocs);
      },
      (err) => {
        console.warn('Firestore stands listener fallback to built-in catalog:', err.message);
      },
    );
    return unsubscribe;
  }, [authReady, isAdmin]);

  // Live Firestore subscription for global bazaar banner & opening hours
  useEffect(() => {
    if (!authReady) return;
    const unsubscribe = subscribeBazaarMeta(
      (meta) => {
        setBazaarMeta(meta);
      },
      (err) => {
        console.warn('Firestore meta listener warning:', err.message);
      },
    );
    return unsubscribe;
  }, [authReady]);

  // Use live Firestore catalog once seeded; fall back seamlessly to built-in INITIAL_STANDS before first cloud seed
  const stands = useMemo(
    () => (hasCloudStands ? cloudStands : INITIAL_STANDS),
    [hasCloudStands, cloudStands],
  );

  // Visitors only see published stands in catalog/map; admins see all stands inside AdminModal
  const visitorStands = useMemo(
    () => stands.filter((s) => s.published !== false),
    [stands],
  );

  const currentNode: NavNode = NODE_MAP.get(currentNodeId) ?? NAV_NODES[0];
  const targetNode: NavNode = NODE_MAP.get(targetNodeId) ?? NAV_NODES[0];

  const activeStand = useMemo(
    () => visitorStands.find((s) => s.nodeId === targetNodeId) ?? null,
    [visitorStands, targetNodeId],
  );

  // Sync minimap floor automatically when user moves onto another floor
  useEffect(() => {
    setMapFloor(currentNode.floor);
  }, [currentNode.floor]);

  // Compute A* multi-floor route
  const route = useMemo(
    () => findRoute(currentNodeId, targetNodeId, { barrierefrei }),
    [currentNodeId, targetNodeId, barrierefrei],
  );

  const arrived = currentNodeId === targetNodeId;
  const activeStep: RouteStep | null = route && route.steps.length > 0 ? route.steps[0] : null;

  // Unique key for the currently active turn instruction — triggers short arrow & HUD fade-in
  const arrowTransitionKey = useMemo(() => {
    if (arrived) return `arrived:${targetNodeId}`;
    if (activeStep) {
      return `${activeStep.fromNode.id}->${activeStep.toNode.id}:${activeStep.turnAction}:${activeStep.instruction}`;
    }
    return `idle:${currentNodeId}:${targetNodeId}`;
  }, [arrived, targetNodeId, activeStep, currentNodeId]);

  const inspectedRoomNode = useMemo(
    () => (inspectedRoomNodeId ? NODE_MAP.get(inspectedRoomNodeId) ?? null : null),
    [inspectedRoomNodeId],
  );

  const inspectedRoomStand = useMemo(
    () => (inspectedRoomNodeId ? visitorStands.find((s) => s.nodeId === inspectedRoomNodeId) ?? null : null),
    [inspectedRoomNodeId, visitorStands],
  );

  const inspectedRoomRoute = useMemo(() => {
    if (!inspectedRoomNodeId || inspectedRoomNodeId === currentNodeId) return null;
    return findRoute(currentNodeId, inspectedRoomNodeId, { barrierefrei });
  }, [inspectedRoomNodeId, currentNodeId, barrierefrei]);

  // Next QR checkpoint along the current route (for "Bin am nächsten Checkpoint" button)
  const nextCheckpointNode = useMemo(() => {
    if (!route) return null;
    for (let i = 1; i < route.nodes.length; i++) {
      if (route.nodes[i].qrCode) return route.nodes[i];
    }
    return route.nodes.length > 1 ? route.nodes[1] : null;
  }, [route]);

  // Effective heading in degrees (0 = North, 90 = East, 180 = South, 270 = West)
  const effectiveHeadingDeg = useMemo(() => {
    const base =
      compassActive && sensorHeadingDeg !== null
        ? sensorHeadingDeg + compassOffsetDeg
        : manualHeadingDeg;
    return ((base % 360) + 360) % 360;
  }, [compassActive, sensorHeadingDeg, compassOffsetDeg, manualHeadingDeg]);

  // 3D AR Arrow yaw & vertical pitch
  const arrowOrientation = useMemo(() => {
    if (!activeStep || arrived) {
      return { relativeYawDeg: 0, pitchDeg: 0 };
    }
    return computeArrowOrientation({
      userHeadingDeg: effectiveHeadingDeg,
      targetBearingDeg: activeStep.bearingDeg,
      floorDelta: activeStep.floorDelta,
    });
  }, [activeStep, arrived, effectiveHeadingDeg]);

  // Listen to DeviceOrientationEvent when compass is active
  useEffect(() => {
    if (!compassActive) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        setSensorHeadingDeg(webkitHeading);
      } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        setSensorHeadingDeg((360 - e.alpha) % 360);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener);
    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [compassActive]);

  const handleRequestCompass = useCallback(async () => {
    const DevOrient = window.DeviceOrientationEvent as
      | DeviceOrientationEventWithPermission
      | undefined;

    if (DevOrient && typeof DevOrient.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        if (res === 'granted') {
          setIosNeedsCompassPermission(false);
          setCompassActive(true);
          showToast('Smartphone-Kompass aktiviert.');
        } else {
          showToast('Kompass-Freigabe abgelehnt — nutze den manuellen Regler.');
        }
      } catch {
        showToast('Kompass nicht verfügbar — nutze den manuellen Regler.');
      }
    } else {
      setCompassActive((prev) => {
        const next = !prev;
        showToast(next ? 'Kompass-Sensor aktiviert.' : 'Manuelle Kompass-Steuerung aktiv.');
        return next;
      });
    }
  }, [showToast]);

  const alignDemoHeadingForRoute = useCallback(
    (startId: string, destId: string, accessible: boolean) => {
      if (compassActive) return;
      const previewRoute = findRoute(startId, destId, { barrierefrei: accessible });
      if (previewRoute) {
        const firstFlatStep = previewRoute.steps.find(
          (s) => s.floorDelta === 0 && s.turnAction !== 'arrive',
        ) ?? previewRoute.steps.find((s) => s.floorDelta === 0);
        if (firstFlatStep) {
          setManualHeadingDeg(Math.round(firstFlatStep.bearingDeg));
          return;
        }
      }
      const startNode = NODE_MAP.get(startId);
      if (typeof startNode?.defaultFacingDeg === 'number') {
        setManualHeadingDeg(startNode.defaultFacingDeg);
      }
    },
    [compassActive],
  );

  const handleStepForward = useCallback(() => {
    if (!route || route.nodes.length < 2) return;
    const nextNode = route.nodes[1];
    const nextStep = route.steps[0];
    const upcomingStep = route.steps[1] ?? null;

    setCurrentNodeId(nextNode.id);
    // Keep 2D map synchronized immediately when crossing floors (EG <-> OG <-> DG)
    setMapFloor(nextNode.floor);

    if (!compassActive) {
      if (nextStep && nextStep.floorDelta !== 0) {
        // After climbing stairs or riding elevator, orient toward the next corridor on the new floor
        if (upcomingStep && upcomingStep.floorDelta === 0) {
          setManualHeadingDeg(Math.round(upcomingStep.bearingDeg));
        } else if (typeof nextNode.defaultFacingDeg === 'number') {
          setManualHeadingDeg(nextNode.defaultFacingDeg);
        }
      } else if (nextStep && nextStep.floorDelta === 0) {
        setManualHeadingDeg(Math.round(nextStep.bearingDeg));
      }
    }

    if (nextNode.id === targetNodeId) {
      showToast(`Ziel erreicht: ${activeStand ? activeStand.name : nextNode.label}`);
    } else if (nextStep && nextStep.floorDelta !== 0) {
      showToast(`Stockwerk gewechselt: ${FLOOR_META[nextNode.floor].fullName}`);
    }
  }, [route, compassActive, targetNodeId, activeStand, showToast]);

  // Keyboard shortcuts for desktop testing & accessibility (ArrowLeft/Right rotate, ArrowUp step)
  useEffect(() => {
    if (screen !== 'navigate' || pickerOpen || qrModalOpen || adminOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        if (compassActive) {
          setCompassOffsetDeg((v) => v - 15);
        } else {
          setManualHeadingDeg((v) => (v - 15 + 360) % 360);
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        if (compassActive) {
          setCompassOffsetDeg((v) => v + 15);
        } else {
          setManualHeadingDeg((v) => (v + 15) % 360);
        }
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        handleStepForward();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, pickerOpen, qrModalOpen, adminOpen, compassActive, handleStepForward]);

  const handleStartNavigation = useCallback(
    (destNodeId: string) => {
      setTargetNodeId(destNodeId);
      setScreen('navigate');
      const startNode = NODE_MAP.get(currentNodeId);
      if (startNode) {
        setMapFloor(startNode.floor);
      }
      alignDemoHeadingForRoute(currentNodeId, destNodeId, barrierefrei);
    },
    [currentNodeId, barrierefrei, alignDemoHeadingForRoute],
  );

  const handleChangeStartNode = useCallback(
    (nextStartId: string, notifyToast = false) => {
      const node = NODE_MAP.get(nextStartId);
      if (!node) return;
      setCurrentNodeId(node.id);
      setMapFloor(node.floor);
      alignDemoHeadingForRoute(node.id, targetNodeId, barrierefrei);
      if (notifyToast) {
        showToast(`Startpunkt geändert: ${node.label}`);
      }
    },
    [targetNodeId, barrierefrei, alignDemoHeadingForRoute, showToast],
  );

  const handleChangeTargetNode = useCallback(
    (nextTargetId: string, toastPrefix = 'Neues Ziel gesetzt') => {
      const node = NODE_MAP.get(nextTargetId);
      if (!node) return;
      setTargetNodeId(node.id);
      setMapFloor(currentNode.floor);
      alignDemoHeadingForRoute(currentNodeId, node.id, barrierefrei);
      const stand = visitorStands.find((st) => st.nodeId === node.id);
      showToast(
        `${toastPrefix}: ${stand ? `${stand.name} (${node.roomNumber})` : node.label}`,
      );
    },
    [currentNode.floor, currentNodeId, barrierefrei, visitorStands, alignDemoHeadingForRoute, showToast],
  );

  const handleCheckpointSnap = useCallback(
    (node: NavNode) => {
      setCurrentNodeId(node.id);
      setMapFloor(node.floor);
      if (typeof node.defaultFacingDeg === 'number' && !compassActive) {
        setManualHeadingDeg(node.defaultFacingDeg);
      } else {
        alignDemoHeadingForRoute(node.id, targetNodeId, barrierefrei);
      }
      showToast(`Standort aktualisiert: ${node.label} (${node.qrCode ?? node.id})`);
    },
    [compassActive, targetNodeId, barrierefrei, alignDemoHeadingForRoute, showToast],
  );

  const handleCameraQrDetected = useCallback(
    (rawCode: string) => {
      const matched = findNodeByQrCode(rawCode);
      if (matched) {
        handleCheckpointSnap(matched);
        setQrModalOpen(false);
      }
    },
    [handleCheckpointSnap],
  );

  const closeFullscreenMap = useCallback(() => {
    setMinimapExpanded(false);
    setInspectedRoomNodeId(null);
  }, []);

  const fullscreenMapModal = minimapExpanded ? (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#071510] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Vollbild Gebäudekarte"
      data-testid="fullscreen-map-modal"
    >
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-lg font-semibold text-[#F5F2EA]">
            Basar-Plan · {FLOOR_META[mapFloor].fullName}
          </h2>
          <p className="truncate text-xs text-[#F5F2EA]/70">
            Filtere nach Essen, Basteln oder WC und tippe auf ein Ziel für den Weg dorthin
          </p>
        </div>
        <button
          type="button"
          onClick={closeFullscreenMap}
          aria-label="Vollbildkarte schließen"
          className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F3C969]/35 bg-[#122D23] px-3 text-xs font-semibold text-[#F3C969] hover:bg-[#1A3D30] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Minimize2 className="h-4 w-4 shrink-0" />
          <span>{screen === 'navigate' ? 'AR-Ansicht' : 'Schließen'}</span>
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <MinimapSvg
          activeFloor={mapFloor}
          onFloorChange={(fl) => {
            setMapFloor(fl);
            setInspectedRoomNodeId(null);
          }}
          currentNode={currentNode}
          targetNode={screen === 'navigate' ? targetNode : null}
          route={screen === 'navigate' ? route : null}
          headingDeg={effectiveHeadingDeg}
          stands={visitorStands}
          expanded={true}
          selectedNodeId={inspectedRoomNodeId}
          onSelectRoom={(nodeId) => {
            setInspectedRoomNodeId(nodeId);
          }}
        />

        {/* Floating Selected Room Action Bar — plain-language preview with walking time for parents & kids */}
        {inspectedRoomNode && (
          <div
            className="instruction-fade-in absolute bottom-3 left-3 right-3 z-20 mx-auto max-w-xl rounded-2xl border border-[#F3C969]/45 bg-[#0A1E17]/96 p-3.5 shadow-2xl"
            data-testid="map-room-action-bar"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-mono-tabular font-bold text-[#F3C969]">
                    {FLOOR_META[inspectedRoomNode.floor].fullName} ·{' '}
                    {inspectedRoomNode.roomNumber
                      ? `Raum ${inspectedRoomNode.roomNumber}`
                      : inspectedRoomNode.label}
                  </span>
                  {inspectedRoomStand && (
                    <>
                      <span className="text-[#F5F2EA]/40">·</span>
                      <span
                        className="font-semibold"
                        style={{ color: CATEGORY_META[inspectedRoomStand.category].accent }}
                      >
                        {CATEGORY_META[inspectedRoomStand.category].label}
                      </span>
                    </>
                  )}
                  {inspectedRoomRoute && (
                    <>
                      <span className="text-[#F5F2EA]/40">·</span>
                      <span className="font-mono-tabular text-[#F5F2EA]/85">
                        ca. {inspectedRoomRoute.estimatedMinutes} Min. ({inspectedRoomRoute.totalDistanceMeters} m)
                        {inspectedRoomRoute.floorChanges > 0
                          ? ` · ${inspectedRoomRoute.floorChanges} Etage${inspectedRoomRoute.floorChanges > 1 ? 'n' : ''}`
                          : ''}
                      </span>
                    </>
                  )}
                </div>
                <div className="mt-1 truncate text-sm font-bold text-[#F5F2EA]">
                  {inspectedRoomStand ? inspectedRoomStand.name : inspectedRoomNode.label}
                </div>
                {(inspectedRoomStand?.description || inspectedRoomStand?.schedule) && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-[#F5F2EA]/75">
                    {inspectedRoomStand.description}
                    {inspectedRoomStand.schedule ? ` · ${inspectedRoomStand.schedule}` : ''}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInspectedRoomNodeId(null)}
                aria-label="Zimmerauswahl aufheben"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-white/15 bg-[#081712] text-[#F5F2EA]/75 hover:text-[#F5F2EA] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const chosen = inspectedRoomNode;
                  const chosenStand = inspectedRoomStand;
                  handleStartNavigation(chosen.id);
                  closeFullscreenMap();
                  showToast(
                    `Neues Ziel gesetzt: ${chosenStand ? `${chosenStand.name} (${chosen.roomNumber})` : chosen.label}`,
                  );
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F3C969] px-4 text-xs font-bold text-[#071510] hover:bg-[#F7D785] whitespace-nowrap cursor-pointer"
              >
                <Navigation className="h-4 w-4 shrink-0" />
                <span>Weg dorthin zeigen</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleChangeStartNode(inspectedRoomNode.id, true);
                  setInspectedRoomNodeId(null);
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#F3C969]/35 bg-[#122D23] px-3.5 text-xs font-semibold text-[#F5F2EA] hover:border-[#F3C969] hover:text-[#FDE68A] whitespace-nowrap cursor-pointer"
              >
                <MapPin className="h-4 w-4 shrink-0 text-[#F3C969]" />
                <span>Ich bin hier</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  ) : null;

  // ============================================================================
  // VIEW 1: START SCREEN
  // ============================================================================
  if (screen === 'start') {
    return (
      <>
        <StartScreen
          stands={visitorStands}
          bazaarMeta={bazaarMeta}
          startNodeId={currentNodeId}
          barrierefrei={barrierefrei}
          onSelectStartNode={(id) => handleChangeStartNode(id, false)}
          onToggleBarrierefrei={setBarrierefrei}
          onStartNavigation={(destId) => handleStartNavigation(destId)}
          onOpenAdmin={() => setAdminOpen(true)}
          onOpenQrStart={() => setQrModalOpen(true)}
          onOpenMap={() => {
            setMapFloor(currentNode.floor);
            setInspectedRoomNodeId(null);
            setMinimapExpanded(true);
          }}
        />

        {fullscreenMapModal}

        <QrScannerModal
          open={qrModalOpen}
          cameraActive={false}
          currentNode={currentNode}
          nextCheckpointNode={null}
          onClose={() => setQrModalOpen(false)}
          onCheckpointMatched={(node) => {
            handleCheckpointSnap(node);
          }}
        />

        <AdminModal
          open={adminOpen}
          onClose={() => setAdminOpen(false)}
          stands={stands}
          hasCloudStands={hasCloudStands}
          bazaarMeta={bazaarMeta}
        />
      </>
    );
  }

  // ============================================================================
  // VIEW 2: FULLSCREEN 3D AR NAVIGATION HUD
  // ============================================================================
  const floorBadgeText =
    activeStep && activeStep.floorDelta > 0
      ? `${activeStep.floorDelta} Stockwerk hoch (${FLOOR_META[activeStep.toNode.floor].shortName})`
      : activeStep && activeStep.floorDelta < 0
        ? `${Math.abs(activeStep.floorDelta)} Stockwerk runter (${FLOOR_META[activeStep.toNode.floor].shortName})`
        : null;

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#071510] text-[#F5F2EA] select-none"
      data-testid="ar-navigation-view"
      data-floor={currentNode.floor}
      data-current-node={currentNodeId}
      data-target-node={targetNodeId}
      data-arrived={arrived ? 'true' : 'false'}
    >
      {/* Layer 0: Camera Stream OR Simulated School Hallway */}
      {cameraMode === 'live' ? (
        <CameraFeed
          active={cameraMode === 'live'}
          scanQrActive={qrModalOpen}
          onCameraReady={() => setCameraStatusMsg(null)}
          onCameraUnavailable={(reason) => {
            setCameraMode('demo');
            setCameraStatusMsg(reason);
            showToast(reason);
          }}
          onQrDetected={handleCameraQrDetected}
        />
      ) : (
        <SimulatedCorridorBg
          currentNode={currentNode}
          headingDeg={effectiveHeadingDeg}
          floorDelta={activeStep?.floorDelta ?? 0}
        />
      )}

      {/* Layer 1: Transparent Three.js 3D AR Floating Arrow */}
      <ArArrowCanvas
        relativeYawDeg={arrowOrientation.relativeYawDeg}
        pitchDeg={arrowOrientation.pitchDeg}
        arrived={arrived}
        distanceMeters={activeStep?.distanceMeters ?? 0}
        transitionKey={arrowTransitionKey}
      />

      {/* Layer 2: Floor Change Callout Badge floating cleanly beneath arrow */}
      {floorBadgeText && !arrived && (
        <div
          className="pointer-events-none absolute left-1/2 top-[60%] z-20 -translate-x-1/2 rounded-xl border border-[#F3C969] bg-[#0A1E17]/95 px-4 py-2 text-center shadow-xl"
          data-testid="floor-change-badge"
        >
          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap text-xs font-bold text-[#F3C969]">
            {activeStep && activeStep.floorDelta > 0 ? (
              <ArrowUp className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ArrowDown className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{floorBadgeText}</span>
          </div>
          <div className="mt-0.5 whitespace-nowrap text-[11px] text-[#F5F2EA]/80">
            {activeStep?.turnAction.startsWith('elevator')
              ? 'Barrierefreier Aufzug'
              : activeStep?.fromNode.label}
          </div>
        </div>
      )}

      {/* Layer 3: Arrival Banner when at destination */}
      {arrived && (
        <div
          className="absolute left-1/2 top-[56%] z-20 w-[min(92vw,380px)] -translate-x-1/2 rounded-2xl border border-[#F3C969]/60 bg-[#0A1E17]/95 p-4 text-center shadow-2xl"
          data-testid="arrived-banner"
        >
          <div className="font-display text-lg font-bold text-[#F3C969]">
            Ziel erreicht
          </div>
          <p className="mt-1 text-sm font-semibold text-[#F5F2EA]">
            {activeStand ? activeStand.name : targetNode.label}
          </p>
          <p className="mt-0.5 text-xs text-[#F5F2EA]/70">
            {FLOOR_META[targetNode.floor].fullName} · Raum {targetNode.roomNumber ?? targetNode.id}
          </p>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-3 min-h-[42px] w-full rounded-xl bg-[#F3C969] px-4 text-xs font-bold text-[#071510] hover:bg-[#F7D785] cursor-pointer"
          >
            Nächstes Ziel wählen
          </button>
        </div>
      )}

      {/* Layer 4: Top Turn-by-Turn Navigation HUD (opaque dark pine glass — no backdrop-blur over WebGL) */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto max-w-2xl space-y-2">
          {/* Primary Turn-by-Turn Card: generous room for full German instruction */}
          <div className="rounded-2xl border border-[#F3C969]/30 bg-[#091C15]/95 p-3 shadow-2xl">
            <div key={arrowTransitionKey} className="instruction-fade-in flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3C969]">
                {activeStep ? renderTurnIcon(activeStep.turnAction) : <Flag className="h-5 w-5 text-[#071510]" />}
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className="line-clamp-2 text-sm font-bold leading-snug text-[#F5F2EA] sm:text-base"
                  data-testid="active-instruction"
                >
                  {arrived
                    ? `Angekommen bei ${activeStand?.name ?? targetNode.label}`
                    : activeStep?.instruction ?? 'Route wird berechnet…'}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#F5F2EA]/75">
                  <span className="font-mono-tabular font-semibold text-[#F3C969]">
                    {route ? `${route.totalDistanceMeters} m` : '–'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {route ? `~${route.estimatedMinutes} Min.` : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {activeStand ? `${activeStand.name} (${activeStand.roomNumber})` : targetNode.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Compact Single-Line Utility Strip inside Top Card */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div className="min-w-0 truncate text-[11px] text-[#F5F2EA]/80">
                <span className="font-mono-tabular font-semibold text-[#F3C969]">
                  {FLOOR_META[currentNode.floor].shortName}
                </span>
                <span className="mx-1.5 text-[#F5F2EA]/40">·</span>
                <span>{currentNode.label}</span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setBarrierefrei((b) => !b)}
                  aria-pressed={barrierefrei}
                  aria-label="Barrierefrei (Aufzug bevorzugen)"
                  className={`flex min-h-[34px] items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    barrierefrei
                      ? 'border-[#F3C969] bg-[#F3C969]/20 text-[#FDE68A]'
                      : 'border-white/15 bg-[#122D23] text-[#F5F2EA]/80 hover:text-[#F5F2EA]'
                  }`}
                >
                  <Accessibility className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{barrierefrei ? 'Aufzug aktiv' : 'Barrierefrei'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  aria-label="Ziel suchen oder ändern"
                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#F3C969]/35 bg-[#122D23] text-[#F3C969] hover:bg-[#193D30] cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAdminOpen(true)}
                  aria-label="Basar-Admin und QR-Druckmodus öffnen"
                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/15 bg-[#122D23] text-[#F5F2EA]/85 hover:border-[#F3C969]/40 hover:text-[#F3C969] cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setScreen('start')}
                  aria-label="Zur Startseite"
                  className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/15 bg-[#122D23] text-[#F5F2EA]/85 hover:bg-[#193D30] cursor-pointer"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Subtle Toast feedback */}
      {toastMessage && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-[132px] z-40 max-w-[90vw] -translate-x-1/2 rounded-xl border border-[#F3C969]/40 bg-[#0A1E17]/95 px-4 py-2 text-center text-xs font-medium text-[#FDE68A] shadow-xl"
        >
          {toastMessage}
        </div>
      )}

      {/* Layer 5: Unified Collapsible Bottom Control Dock + 2D SVG Minimap */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto max-w-2xl rounded-2xl border border-[#F3C969]/25 bg-[#091C15]/95 p-2.5 shadow-2xl sm:p-3">
          {/* Single-Row Primary Action Strip (never wraps on 390px mobile) */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex min-w-0 items-center gap-1.5">
              {/* Step forward / Demo walk button */}
              <button
                type="button"
                onClick={handleStepForward}
                disabled={arrived || !route || route.nodes.length < 2}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F3C969] px-3 text-xs font-bold text-[#071510] transition-colors hover:bg-[#F7D785] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Footprints className="h-4 w-4 shrink-0" />
                <span>Weiter</span>
                <span className="hidden sm:inline">gehen</span>
              </button>

              {/* QR Checkpoint Scan / Manual fallback */}
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                aria-label="QR-Checkpoint scannen oder wählen"
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F3C969]/35 bg-[#122D23] px-2.5 text-xs font-semibold text-[#F3C969] hover:bg-[#193D30] whitespace-nowrap shrink-0 cursor-pointer sm:px-3"
              >
                <QrCode className="h-4 w-4 shrink-0" />
                <span>QR</span>
                <span className="hidden sm:inline">-Ortung</span>
              </button>

              {/* Camera / Demo Mode Switch */}
              <button
                type="button"
                aria-label={cameraMode === 'live' ? 'In Demo-Modus wechseln' : 'Live-Kamera aktivieren'}
                onClick={() => {
                  if (cameraMode === 'demo') {
                    setCameraMode('live');
                    setCameraStatusMsg(null);
                  } else {
                    setCameraMode('demo');
                    showToast('Demo-Simulationsmodus aktiv.');
                  }
                }}
                className={`flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraMode === 'live'
                    ? 'border-emerald-400/45 bg-emerald-950/60 text-emerald-200'
                    : 'border-white/15 bg-[#122D23] text-[#F5F2EA]/85 hover:bg-[#193D30]'
                }`}
              >
                {cameraMode === 'live' ? (
                  <>
                    <Camera className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Kamera</span>
                  </>
                ) : (
                  <>
                    <VideoOff className="h-4 w-4 shrink-0" />
                    <span className="hidden sm:inline">Demo</span>
                  </>
                )}
              </button>

              {/* Compass & Calibration Drawer Toggle */}
              <button
                type="button"
                onClick={() => setShowCalibration((v) => !v)}
                aria-expanded={showCalibration}
                aria-label="Kompass und Ausrichtungs-Korrektur"
                className={`flex min-h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showCalibration
                    ? 'border-[#F3C969] bg-[#F3C969]/18 text-[#FDE68A]'
                    : 'border-white/15 bg-[#122D23] text-[#F5F2EA]/85 hover:bg-[#193D30]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Kompass</span>
              </button>
            </div>

            {/* Minimap Expand & Collapse Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMapFloor(currentNode.floor);
                  setInspectedRoomNodeId(null);
                  setMinimapExpanded(true);
                }}
                aria-label="2D-Karte auf Vollbild vergrößern"
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#122D23] text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMinimapCollapsed((c) => !c)}
                aria-expanded={!minimapCollapsed}
                aria-label={minimapCollapsed ? 'Minimap ausklappen' : 'Minimap einklappen'}
                className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-white/15 bg-[#122D23] text-[#F5F2EA] hover:border-[#F3C969]/40 cursor-pointer"
              >
                {minimapCollapsed ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Inline Compass & Manual Calibration Controls (collapsible) */}
          {showCalibration && (
            <div
              className="mt-2.5 space-y-2 rounded-xl border border-white/10 bg-[#071510] p-3"
              data-testid="compass-calibration-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#F3C969]">
                  {compassActive
                    ? `Kompass-Korrektur (Offset: ${compassOffsetDeg >= 0 ? '+' : ''}${compassOffsetDeg}°)`
                    : `Virtueller Kompass (${Math.round(effectiveHeadingDeg)}°)`}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRequestCompass}
                    className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#F3C969]/35 bg-[#122D23] px-2.5 text-[11px] font-medium text-[#F5F2EA] hover:border-[#F3C969] cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5 text-[#F3C969]" />
                    <span>
                      {iosNeedsCompassPermission
                        ? 'iOS-Kompass freigeben'
                        : compassActive
                          ? 'Sensor aktiv'
                          : 'Kompass-Sensor'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="15 Grad nach links drehen"
                  onClick={() =>
                    compassActive
                      ? setCompassOffsetDeg((v) => v - 15)
                      : setManualHeadingDeg((v) => (v - 15 + 360) % 360)
                  }
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#122D23] text-[#F5F2EA] hover:bg-[#1A3D30] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>

                <label htmlFor="compass-range-slider" className="sr-only">
                  Blickrichtung oder Kompass-Korrektur anpassen
                </label>
                <input
                  id="compass-range-slider"
                  type="range"
                  min={compassActive ? -180 : 0}
                  max={compassActive ? 180 : 359}
                  value={compassActive ? compassOffsetDeg : Math.round(manualHeadingDeg)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (compassActive) setCompassOffsetDeg(val);
                    else setManualHeadingDeg(val);
                  }}
                  className="sgg-slider flex-1"
                />

                <button
                  type="button"
                  aria-label="15 Grad nach rechts drehen"
                  onClick={() =>
                    compassActive
                      ? setCompassOffsetDeg((v) => v + 15)
                      : setManualHeadingDeg((v) => (v + 15) % 360)
                  }
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#122D23] text-[#F5F2EA] hover:bg-[#1A3D30] cursor-pointer"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              {cameraStatusMsg && (
                <p className="text-[11px] text-[#F5F2EA]/60">{cameraStatusMsg}</p>
              )}
            </div>
          )}

          {/* Collapsible Compact 2D SVG Minimap — rooms are directly clickable */}
          {!minimapCollapsed && (
            <div className="mt-2 h-[126px] sm:h-[156px]">
              <MinimapSvg
                activeFloor={mapFloor}
                onFloorChange={setMapFloor}
                currentNode={currentNode}
                targetNode={targetNode}
                route={route}
                headingDeg={effectiveHeadingDeg}
                stands={visitorStands}
                expanded={false}
                onSelectRoom={(nodeId) => handleChangeTargetNode(nodeId, 'Neues Ziel gesetzt')}
              />
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Interactive 2D Map Modal */}
      {fullscreenMapModal}

      {/* Destination & Start Picker Modal */}
      <DestinationPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        stands={visitorStands}
        currentStartNodeId={currentNodeId}
        currentTargetNodeId={targetNodeId}
        barrierefrei={barrierefrei}
        onToggleBarrierefrei={setBarrierefrei}
        onSelectStartNode={(id) => handleChangeStartNode(id, true)}
        onSelectTarget={(nodeId) => handleChangeTargetNode(nodeId, 'Route berechnet zu')}
      />

      {/* QR Scanner & Checkpoint Fallback Modal */}
      <QrScannerModal
        open={qrModalOpen}
        cameraActive={cameraMode === 'live'}
        currentNode={currentNode}
        nextCheckpointNode={nextCheckpointNode}
        onClose={() => setQrModalOpen(false)}
        onCheckpointMatched={handleCheckpointSnap}
      />

      {/* Basar-Admin & Printable QR Generator Modal */}
      <AdminModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        stands={stands}
        hasCloudStands={hasCloudStands}
        bazaarMeta={bazaarMeta}
      />
    </div>
  );
}

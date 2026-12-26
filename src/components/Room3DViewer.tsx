import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { RenderSettings } from '../types';

interface Room3DViewerProps {
  wallTileSrc: string;
  floorTileSrc: string;
  leftWallTileSrc?: string;
  rightWallTileSrc?: string;
  settings: RenderSettings;
  /** Currently selected room template id from the Visualizer page (syncs 3D room shape & fixtures). */
  selectedRoomId?: string;
  /** Called when the user switches the room shape inside 3D View so the page stays in sync. */
  onSelectRoomId?: (roomId: string) => void;
}

type RoomPresetKey =
  | 'room-bathroom-modern'
  | 'room-bathroom-compact'
  | 'room-kitchen'
  | 'room-bedroom';

const ROOM_PRESETS: Record<
  RoomPresetKey,
  { label: string; w: number; h: number; d: number; wMeters: number; hMeters: number; dMeters: number }
> = {
  'room-bathroom-modern': {
    label: 'Modern Bathroom',
    w: 440,
    h: 300,
    d: 400,
    wMeters: 3.4,
    hMeters: 2.5,
    dMeters: 3.2,
  },
  'room-bathroom-compact': {
    label: 'Shower Bathroom',
    w: 360,
    h: 290,
    d: 360,
    wMeters: 2.6,
    hMeters: 2.4,
    dMeters: 2.6,
  },
  'room-kitchen': {
    label: 'Kitchen',
    w: 480,
    h: 300,
    d: 420,
    wMeters: 4.0,
    hMeters: 2.6,
    dMeters: 3.6,
  },
  'room-bedroom': {
    label: 'Bedroom',
    w: 480,
    h: 300,
    d: 440,
    wMeters: 4.2,
    hMeters: 2.6,
    dMeters: 3.8,
  },
};

function toPresetKey(roomId?: string): RoomPresetKey {
  if (roomId && roomId in ROOM_PRESETS) return roomId as RoomPresetKey;
  return 'room-bathroom-modern';
}

const CAMERA_PRESETS = [
  { id: 'front', label: 'Front', yaw: 0, pitch: -4, zoom: 1.0 },
  { id: 'left', label: 'Left Wall', yaw: 28, pitch: -4, zoom: 1.05 },
  { id: 'right', label: 'Right Wall', yaw: -28, pitch: -4, zoom: 1.05 },
  { id: 'floor', label: 'Floor View', yaw: 0, pitch: -28, zoom: 1.12 },
  { id: 'top', label: 'Wide Angle', yaw: -16, pitch: -22, zoom: 0.85 },
];

/**
 * Generates a crisp, true-scale seamless tile-sheet data URL from the customer's exact tile image,
 * preserving tile shape, pattern (grid / brick / vertical / herringbone), and grout lines.
 */
async function buildTileSheetUrl(
  tileSrc: string,
  planeWidthM: number,
  planeHeightM: number,
  settings: RenderSettings,
): Promise<string> {
  const res = await fetch(tileSrc);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);

  try {
    const canvasW = 512;
    const canvasH = Math.max(256, Math.round((planeHeightM / Math.max(0.5, planeWidthM)) * 512));

    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return tileSrc;

    // Grout background
    ctx.fillStyle = settings.groutColor;
    ctx.fillRect(0, 0, canvasW, canvasH);

    const rawW = Number.isFinite(settings.tileWidthCm) ? settings.tileWidthCm : 60;
    const rawH = Number.isFinite(settings.tileHeightCm) ? settings.tileHeightCm : 60;
    const rawGrout = Number.isFinite(settings.groutWidthMm) ? settings.groutWidthMm : 2;
    let twM = Math.max(0.12, rawW / 100);
    let thM = Math.max(0.12, rawH / 100);
    if (settings.pattern === 'vertical') {
      const a = Math.min(twM, thM);
      const b = Math.max(twM, thM);
      twM = a;
      thM = b;
    }

    const pxPerMX = canvasW / planeWidthM;
    const pxPerMY = canvasH / planeHeightM;
    const tw = Math.max(18, twM * pxPerMX);
    const th = Math.max(18, thM * pxPerMY);
    const groutPx = Math.max(0, (rawGrout / 1000) * Math.min(pxPerMX, pxPerMY) * 1.4);

    const cols = Math.ceil(canvasW / tw) + 2;
    const rows = Math.ceil(canvasH / th) + 2;

    for (let r = -1; r < rows; r++) {
      const shiftX = settings.pattern === 'brick' && Math.abs(r % 2) === 1 ? tw * 0.5 : 0;
      for (let c = -1; c < cols; c++) {
        const x = c * tw + shiftX + groutPx * 0.5;
        const y = r * th + groutPx * 0.5;
        const drawW = Math.max(4, tw - groutPx);
        const drawH = Math.max(4, th - groutPx);

        ctx.save();
        if (settings.pattern === 'herringbone' && Math.abs(r + c) % 2 === 1) {
          ctx.translate(x + drawW / 2, y + drawH / 2);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(bmp, -drawH / 2, -drawW / 2, drawH, drawW);
        } else {
          ctx.drawImage(bmp, x, y, drawW, drawH);
        }
        ctx.restore();
      }
    }

    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    bmp.close();
  }
}

/**
 * Interactive 3D Bathroom / Room Viewer built with GPU-accelerated CSS 3D transforms.
 * Zero heavy 3D engine dependencies — smooth 60 FPS on phones, tablets, laptops & desktops.
 * Customers can drag to look around, zoom in/out, and inspect exact tile placement & fixtures.
 */
export function Room3DViewer({
  wallTileSrc,
  floorTileSrc,
  leftWallTileSrc,
  rightWallTileSrc,
  settings,
  selectedRoomId,
  onSelectRoomId,
}: Room3DViewerProps) {
  const [roomKey, setRoomKey] = useState<RoomPresetKey>(() => toPresetKey(selectedRoomId));
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(-6);
  const [zoom, setZoom] = useState(1);
  const [showFixtures, setShowFixtures] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    if (!isFullScreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullScreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullScreen]);

  useEffect(() => {
    if (selectedRoomId && selectedRoomId in ROOM_PRESETS) {
      setRoomKey(selectedRoomId as RoomPresetKey);
    }
  }, [selectedRoomId]);

  const handleSelectRoom = (key: RoomPresetKey) => {
    setRoomKey(key);
    onSelectRoomId?.(key);
  };

  const [backWallTex, setBackWallTex] = useState(wallTileSrc);
  const [leftWallTex, setLeftWallTex] = useState(leftWallTileSrc || wallTileSrc);
  const [rightWallTex, setRightWallTex] = useState(rightWallTileSrc || wallTileSrc);
  const [floorTex, setFloorTex] = useState(floorTileSrc);

  const dragRef = useRef<{ active: boolean; x: number; y: number; yaw: number; pitch: number }>({
    active: false,
    x: 0,
    y: 0,
    yaw: 0,
    pitch: -6,
  });

  const room = ROOM_PRESETS[roomKey];

  useEffect(() => {
    let active = true;
    const lwSrc = leftWallTileSrc || wallTileSrc;
    const rwSrc = rightWallTileSrc || wallTileSrc;
    Promise.all([
      buildTileSheetUrl(wallTileSrc, room.wMeters, room.hMeters, settings),
      buildTileSheetUrl(lwSrc, room.dMeters, room.hMeters, settings),
      buildTileSheetUrl(rwSrc, room.dMeters, room.hMeters, settings),
      buildTileSheetUrl(floorTileSrc, room.wMeters, room.dMeters, settings),
    ])
      .then(([bw, lw, rw, fl]) => {
        if (!active) return;
        setBackWallTex(bw);
        setLeftWallTex(lw);
        setRightWallTex(rw);
        setFloorTex(fl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    wallTileSrc,
    leftWallTileSrc,
    rightWallTileSrc,
    floorTileSrc,
    room.wMeters,
    room.hMeters,
    room.dMeters,
    settings.pattern,
    settings.tileWidthCm,
    settings.tileHeightCm,
    settings.groutWidthMm,
    settings.groutColor,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyWalls = settings.surfaceMode === 'walls' || settings.surfaceMode === 'both';
  const applyFloor = settings.surfaceMode === 'floor' || settings.surfaceMode === 'both';

  const shineOverlay = useMemo(() => {
    if (settings.finish === 'glossy') {
      return 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 45%, rgba(0,0,0,0.06) 100%)';
    }
    if (settings.finish === 'satin') {
      return 'linear-gradient(135deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0) 55%, rgba(0,0,0,0.07) 100%)';
    }
    return 'linear-gradient(180deg, rgba(255,255,255,0.04) 0%, rgba(0,0,0,0.08) 100%)';
  }, [settings.finish]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, yaw, pitch };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setYaw(Math.max(-68, Math.min(68, dragRef.current.yaw - dx * 0.35)));
    setPitch(Math.max(-42, Math.min(20, dragRef.current.pitch + dy * 0.25)));
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.65, Math.min(2.4, Number((z - e.deltaY * 0.001).toFixed(2)))));
  };

  const resetView = () => {
    setYaw(0);
    setPitch(-6);
    setZoom(1);
  };

  const halfW = room.w / 2;
  const halfH = room.h / 2;
  const halfD = room.d / 2;

  return (
    <div className={`room3d-wrap${isFullScreen ? ' is-fullscreen' : ''}`}>
      {isFullScreen && (
        <div className="room3d-fs-header">
          <button
            type="button"
            className="fs-back-btn"
            onClick={() => setIsFullScreen(false)}
            aria-label="Exit full screen 3D view"
          >
            <ArrowLeft size={18} />
            <span>Back</span>
          </button>
          <span className="room3d-fs-title">3D View — {room.label}</span>
          <span style={{ width: 68 }} aria-hidden="true" />
        </div>
      )}

      {/* 3D Interactive Viewport */}
      <div
        className="room3d-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        role="application"
        aria-label="Interactive 3D room view. Drag to look around."
      >
        <div
          className="room3d-camera"
          style={{
            transform: `translateZ(${(zoom - 1) * 260}px) rotateX(${pitch}deg) rotateY(${yaw}deg)`,
          }}
        >
          <div
            className="room3d-box"
            style={{ width: room.w, height: room.h }}
          >
            {/* Back Wall */}
            <div
              className="room3d-face"
              style={{
                width: room.w,
                height: room.h,
                transform: `translateZ(${-halfD}px)`,
                backgroundImage: applyWalls ? `${shineOverlay}, url("${backWallTex}")` : undefined,
                backgroundColor: applyWalls ? '#ede8e0' : '#ece8e1',
                backgroundSize: 'cover',
                boxShadow: 'inset 0 0 60px rgba(0,0,0,0.14)',
              }}
            >
              {/* Room-specific architectural fixtures kept completely untiled */}
              {showFixtures && roomKey === 'room-bathroom-modern' && (
                <>
                  <div className="fix-mirror" />
                  <div className="fix-vanity">
                    <div className="fix-basin" />
                    <div className="fix-faucet" />
                    <div className="fix-drawer" />
                    <div className="fix-drawer" />
                  </div>
                </>
              )}
              {showFixtures && roomKey === 'room-bathroom-compact' && (
                <>
                  <div className="fix-showerhead" />
                  <div className="fix-niche" />
                  <div className="fix-mixer" />
                </>
              )}
              {showFixtures && roomKey === 'room-kitchen' && (
                <>
                  <div className="fix-shelf" />
                  <div className="fix-counter" />
                </>
              )}
              {showFixtures && roomKey === 'room-bedroom' && (
                <>
                  <div className="fix-headboard" />
                  <div className="fix-bed-pillows">
                    <span />
                    <span />
                  </div>
                  <div className="fix-bed-frame" />
                  <div className="fix-nightstand left" />
                  <div className="fix-nightstand right" />
                </>
              )}
            </div>

            {/* Left Wall */}
            <div
              className="room3d-face"
              style={{
                width: room.d,
                height: room.h,
                left: (room.w - room.d) / 2,
                transform: `rotateY(90deg) translateZ(${-halfW}px)`,
                backgroundImage: applyWalls ? `${shineOverlay}, url("${leftWallTex}")` : undefined,
                backgroundColor: applyWalls ? '#e6e0d6' : '#e4dfd7',
                backgroundSize: 'cover',
                boxShadow: 'inset 0 0 70px rgba(0,0,0,0.18)',
              }}
            >
              {showFixtures && roomKey === 'room-bathroom-modern' && <div className="fix-window" />}
              {showFixtures && roomKey === 'room-bedroom' && <div className="fix-curtain" />}
            </div>

            {/* Right Wall */}
            <div
              className="room3d-face"
              style={{
                width: room.d,
                height: room.h,
                left: (room.w - room.d) / 2,
                transform: `rotateY(-90deg) translateZ(${-halfW}px)`,
                backgroundImage: applyWalls ? `${shineOverlay}, url("${rightWallTex}")` : undefined,
                backgroundColor: applyWalls ? '#e6e0d6' : '#e4dfd7',
                backgroundSize: 'cover',
                boxShadow: 'inset 0 0 70px rgba(0,0,0,0.18)',
              }}
            >
              {showFixtures &&
                (roomKey === 'room-bathroom-modern' || roomKey === 'room-bathroom-compact') && (
                  <div className="fix-glass-panel" />
                )}
            </div>

            {/* Floor */}
            <div
              className="room3d-face"
              style={{
                width: room.w,
                height: room.d,
                top: (room.h - room.d) / 2,
                transform: `rotateX(90deg) translateZ(${-halfH}px)`,
                backgroundImage: applyFloor ? `${shineOverlay}, url("${floorTex}")` : undefined,
                backgroundColor: applyFloor ? '#d9d3c8' : '#d8d2c9',
                backgroundSize: 'cover',
                boxShadow: 'inset 0 0 80px rgba(0,0,0,0.22)',
              }}
            />

            {/* Ceiling (always kept plain white, NEVER tiled!) */}
            <div
              className="room3d-face"
              style={{
                width: room.w,
                height: room.d,
                top: (room.h - room.d) / 2,
                transform: `rotateX(-90deg) translateZ(${-halfH}px)`,
                background: 'radial-gradient(circle at 50% 45%, #faf8f4 0%, #e5e0d7 100%)',
                boxShadow: 'inset 0 0 50px rgba(0,0,0,0.08)',
              }}
            />
          </div>
        </div>

        <div className="room3d-hint">
          <Move size={13} /> Drag to look around
        </div>

        {!isFullScreen && (
          <button
            type="button"
            className="stage-fs-btn"
            aria-label="Open 3D view in full screen"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setIsFullScreen(true)}
          >
            <Maximize2 size={15} />
            <span>Full Screen</span>
          </button>
        )}

        <div
          className="stage-zoom-controls"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="zoom-icon-btn"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.2).toFixed(2))))}
          >
            <ZoomOut size={16} />
          </button>
          <span className="zoom-pct">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="zoom-icon-btn"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
          >
            <ZoomIn size={16} />
          </button>
          <button
            type="button"
            className="zoom-icon-btn"
            aria-label="Reset 3D view"
            onClick={resetView}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {/* Simple Angle & Room Controls */}
      <div className="room3d-toolbar">
        <div className="room3d-chips" role="group" aria-label="Camera angles">
          {CAMERA_PRESETS.map((cam) => (
            <button
              key={cam.id}
              type="button"
              className="chip-btn"
              onClick={() => {
                setYaw(cam.yaw);
                setPitch(cam.pitch);
                setZoom(cam.zoom);
              }}
            >
              {cam.label}
            </button>
          ))}
        </div>

        <div className="room3d-row">
          <div className="room3d-chips" role="group" aria-label="Room shape">
            {(Object.keys(ROOM_PRESETS) as RoomPresetKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`chip-btn${roomKey === key ? ' active' : ''}`}
                onClick={() => handleSelectRoom(key)}
              >
                {ROOM_PRESETS[key].label}
              </button>
            ))}
          </div>

          <label className="fixture-toggle">
            <input
              type="checkbox"
              className="switch-input"
              checked={showFixtures}
              onChange={(e) => setShowFixtures(e.target.checked)}
            />
            Show fixtures
          </label>
        </div>
      </div>
    </div>
  );
}

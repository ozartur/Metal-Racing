import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Copy,
  Crosshair,
  Eraser,
  Move3d,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { setColorGradingEnabled, useColorGradingEnabled } from '../game/colorGrading';
import {
  buildChatBriefMarkdown,
  DEV_ACTION_TAGS,
  DEV_MARKER_COLORS,
  DevActionTag,
  DevMarkerPin,
  DevMarkerPoint,
  DevTargetInfo,
  DevTransformDelta,
  getCategoryLabel,
  loadDevPins,
  saveDevPins,
  ZERO_TRANSFORM_DELTA,
} from '../game/devInspector';
import type { RockRacingEngine } from '../game/engine';
import { getAvailable3dAssets } from '../game/glbLoader';
import { Language, PLANETS, PlanetId } from '../game/types';

type DevTool = 'fly' | 'pick' | 'marker';

interface DevInspectorOverlayProps {
  engineRef: React.MutableRefObject<RockRacingEngine | null>;
  initialPlanetId: PlanetId;
  language: Language;
  onExit: () => void;
}

interface ProjectedBadge {
  pin: DevMarkerPin;
  x: number;
  y: number;
}

export const DevInspectorOverlay: React.FC<DevInspectorOverlayProps> = ({
  engineRef,
  initialPlanetId,
  language,
  onExit,
}) => {
  const isUk = language === 'uk';
  const colorGradingEnabled = useColorGradingEnabled();
  const [planetId, setPlanetId] = useState<PlanetId>(initialPlanetId);
  const [tool, setTool] = useState<DevTool>('fly');
  const [flySpeed, setFlySpeed] = useState(110);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{ info: DevTargetInfo; x: number; y: number } | null>(
    null,
  );
  const [selected, setSelected] = useState<DevTargetInfo | null>(null);
  const [lastStroke, setLastStroke] = useState<DevMarkerPoint[]>([]);
  const [markerColor, setMarkerColor] = useState<string>(DEV_MARKER_COLORS[0]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [actionTag, setActionTag] = useState<DevActionTag>('replace_model');
  const [targetGlb, setTargetGlb] = useState('');
  const [swapLoading, setSwapLoading] = useState(false);
  const [transformDelta, setTransformDelta] = useState<DevTransformDelta>({
    ...ZERO_TRANSFORM_DELTA,
  });
  const [note, setNote] = useState('');
  const [pins, setPins] = useState<DevMarkerPin[]>(() => loadDevPins());
  const [copiedId, setCopiedId] = useState<'all' | string | null>(null);
  const [statusFlash, setStatusFlash] = useState<string | null>(null);
  const [badges, setBadges] = useState<ProjectedBadge[]>([]);
  const [hasMoved, setHasMoved] = useState(false);

  const markerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef(new Set<string>());
  const lookDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const strokeRef = useRef<DevMarkerPoint[]>([]);
  const flySpeedRef = useRef(flySpeed);
  flySpeedRef.current = flySpeed;
  const markerColorRef = useRef(markerColor);
  markerColorRef.current = markerColor;
  const pendingHoverRef = useRef<{ x: number; y: number } | null>(null);
  const hoverRafRef = useRef<number>(0);

  const glbOptions = useMemo(() => {
    return getAvailable3dAssets().filter((p) => /\.(glb|gltf)$/i.test(p));
  }, []);

  const planetsByWorld = useMemo(() => {
    const groups: Array<{ label: string; items: typeof PLANETS }> = [
      { label: 'Terra Prime', items: PLANETS.filter((p) => p.biomeTheme === 'terra' && p.worldId !== 'glacius_vii') },
      { label: 'Glacius-VII', items: PLANETS.filter((p) => p.worldId === 'glacius_vii') },
      { label: 'Luna-IX', items: PLANETS.filter((p) => p.worldId === 'luna_ix') },
      { label: 'Ares IV', items: PLANETS.filter((p) => p.biomeTheme === 'mars') },
      { label: 'Kronos-V', items: PLANETS.filter((p) => p.biomeTheme === 'kronos') },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, []);

  const currentPlanet = useMemo(
    () => PLANETS.find((p) => p.id === planetId) ?? PLANETS[0],
    [planetId],
  );

  const planetPins = useMemo(
    () => pins.filter((p) => p.planetId === planetId),
    [pins, planetId],
  );

  const flash = useCallback((msg: string) => {
    setStatusFlash(msg);
    window.setTimeout(() => {
      setStatusFlash((prev) => (prev === msg ? null : prev));
    }, 1900);
  }, []);

  useEffect(() => {
    saveDevPins(pins);
  }, [pins]);

  const redrawMarkerCanvas = useCallback((pts: DevMarkerPoint[], color: string) => {
    const canvas = markerCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (pts.length < 2) return;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const px = pt.x * w;
      const py = pt.y * h;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }, []);

  useEffect(() => {
    redrawMarkerCanvas(lastStroke, markerColor);
    const onResize = () =>
      redrawMarkerCanvas(
        strokeRef.current.length > 0 ? strokeRef.current : lastStroke,
        markerColorRef.current,
      );
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [lastStroke, markerColor, redrawMarkerCanvas]);

  // Free-fly loop + 3D pin badge projection
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code === 'Escape') {
        if (drawerOpen) {
          setDrawerOpen(false);
        } else if (selected) {
          setSelected(null);
          setLastStroke([]);
          engineRef.current?.highlightDevTarget(null);
        }
        return;
      }
      if (e.code === 'Digit1') {
        setTool('fly');
        setHoverInfo(null);
        return;
      }
      if (e.code === 'Digit2') {
        setTool('pick');
        return;
      }
      if (e.code === 'Digit3') {
        setTool('marker');
        setHoverInfo(null);
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keysRef.current.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      lookDragRef.current.active = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    let rafId = 0;
    let last = performance.now();
    let badgeTick = 0;

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const engine = engineRef.current;
      if (engine) {
        const keys = keysRef.current;
        const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.0 : 1.0;
        const speed = flySpeedRef.current * sprint * dt;
        const fwd =
          (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const right =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
        const up =
          (keys.has('KeyE') || keys.has('Space') ? 1 : 0) -
          (keys.has('KeyQ') || keys.has('KeyC') ? 1 : 0);
        if (fwd !== 0 || right !== 0 || up !== 0) {
          engine.moveDevCamera(fwd * speed, right * speed, up * speed);
          setHasMoved(true);
        }

        if (planetPins.length > 0) {
          badgeTick += dt;
          if (badgeTick >= 0.05) {
            badgeTick = 0;
            const nextBadges: ProjectedBadge[] = [];
            for (const pin of planetPins) {
              const p = engine.projectWorldToNormalizedScreen(pin.target.worldPos);
              if (p.visible) {
                nextBadges.push({ pin, x: p.x * window.innerWidth, y: p.y * window.innerHeight });
              }
            }
            setBadges(nextBadges);
          }
        } else if (badges.length > 0) {
          setBadges([]);
        }
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      if (hoverRafRef.current) cancelAnimationFrame(hoverRafRef.current);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engineRef, planetPins, badges.length, drawerOpen, selected]);

  const applySelection = useCallback(
    (info: DevTargetInfo | null) => {
      setSelected(info);
      setTransformDelta(info?.transformDelta ?? { ...ZERO_TRANSFORM_DELTA });
      setTargetGlb(info?.swapPreviewGlb ?? '');
      engineRef.current?.highlightDevTarget(info, true);
    },
    [engineRef],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (e.button === 2 || e.button === 1 || (e.button === 0 && tool === 'fly')) {
      e.currentTarget.setPointerCapture(e.pointerId);
      lookDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      setHoverInfo(null);
      setHasMoved(true);
      return;
    }

    if (e.button === 0 && tool === 'marker') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
      strokeRef.current = [pt];
      setIsDrawing(true);
      setLastStroke([pt]);
      redrawMarkerCanvas([pt], markerColorRef.current);
      return;
    }

    if (e.button === 0 && tool === 'pick') {
      const nx = e.clientX / window.innerWidth;
      const ny = e.clientY / window.innerHeight;
      const info = engine.inspectAtNormalizedScreenPoint(nx, ny);
      if (info) {
        setLastStroke([]);
        applySelection(info);
      } else {
        applySelection(null);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    if (lookDragRef.current.active) {
      const dx = e.clientX - lookDragRef.current.lastX;
      const dy = e.clientY - lookDragRef.current.lastY;
      lookDragRef.current.lastX = e.clientX;
      lookDragRef.current.lastY = e.clientY;
      engine.rotateDevCamera(-dx * 0.0042, -dy * 0.0038);
      return;
    }

    if (isDrawing && tool === 'marker') {
      const pt = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
      const prev = strokeRef.current[strokeRef.current.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.004) {
        strokeRef.current.push(pt);
        redrawMarkerCanvas(strokeRef.current, markerColorRef.current);
      }
      return;
    }

    if (tool === 'pick') {
      pendingHoverRef.current = { x: e.clientX, y: e.clientY };
      if (!hoverRafRef.current) {
        hoverRafRef.current = requestAnimationFrame(() => {
          hoverRafRef.current = 0;
          const pt = pendingHoverRef.current;
          pendingHoverRef.current = null;
          if (!pt || !engineRef.current) return;
          const info = engineRef.current.inspectAtNormalizedScreenPoint(
            pt.x / window.innerWidth,
            pt.y / window.innerHeight,
          );
          if (info) {
            setHoverInfo({ info, x: pt.x, y: pt.y });
            if (!selected) engineRef.current.highlightDevTarget(info, false);
          } else {
            setHoverInfo(null);
            if (!selected) engineRef.current.highlightDevTarget(null);
          }
        });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookDragRef.current.active) {
      lookDragRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (isDrawing && tool === 'marker') {
      setIsDrawing(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const pts = [...strokeRef.current];
      setLastStroke(pts);
      strokeRef.current = [];
      const engine = engineRef.current;
      if (engine && pts.length >= 2) {
        const info = engine.inspectInsideNormalizedPolygon(pts);
        if (info) {
          applySelection(info);
        } else {
          flash(isUk ? 'Об’єкт не знайдено' : 'No object found');
        }
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    setHasMoved(true);
    if (e.shiftKey) {
      const next = Math.round(
        Math.min(360, Math.max(20, flySpeed * (e.deltaY < 0 ? 1.2 : 0.84))),
      );
      setFlySpeed(next);
      flash(`${isUk ? 'Швидкість' : 'Speed'}: ${next}`);
    } else {
      engine.moveDevCamera(e.deltaY < 0 ? 32 : -32, 0, 0);
    }
  };

  const handleChangePlanet = (nextId: PlanetId) => {
    setPlanetId(nextId);
    setSelected(null);
    setHoverInfo(null);
    setLastStroke([]);
    setTransformDelta({ ...ZERO_TRANSFORM_DELTA });
    engineRef.current?.setDevPlanet(nextId);
  };

  const handleAscend = () => {
    if (!selected || !engineRef.current) return;
    const parentInfo = engineRef.current.ascendDevSelection(selected);
    if (parentInfo) applySelection(parentInfo);
  };

  const handleDescend = () => {
    if (!selected || !engineRef.current) return;
    const childInfo = engineRef.current.descendDevSelection(selected);
    if (childInfo) applySelection(childInfo);
  };

  const handlePreviewSwapGlb = async () => {
    if (!selected || !targetGlb || !engineRef.current) return;
    setSwapLoading(true);
    try {
      const updated = await engineRef.current.previewSwapDevTargetGlb(selected, targetGlb);
      if (updated) {
        setSelected(updated);
        setTransformDelta({ ...ZERO_TRANSFORM_DELTA });
        flash(isUk ? 'Превʼю заміни застосовано' : 'Swap preview active');
      } else {
        flash(isUk ? 'Помилка завантаження GLB' : 'Failed to load GLB');
      }
    } finally {
      setSwapLoading(false);
    }
  };

  const handleRevertSwapGlb = () => {
    if (!selected || !engineRef.current) return;
    engineRef.current.revertDevSwapPreview(selected);
    setSelected({ ...selected, swapPreviewGlb: undefined });
    setTransformDelta({ ...ZERO_TRANSFORM_DELTA });
  };

  const updateTransform = (patch: Partial<DevTransformDelta>) => {
    if (!selected || !engineRef.current) return;
    const next = { ...transformDelta, ...patch };
    setTransformDelta(next);
    engineRef.current.applyDevTransformDelta(selected, next);
    setSelected({ ...selected, transformDelta: next });
  };

  const handleResetTransform = () => {
    if (!selected || !engineRef.current) return;
    engineRef.current.resetDevTransformDelta(selected);
    const zero = { ...ZERO_TRANSFORM_DELTA };
    setTransformDelta(zero);
    setSelected({ ...selected, transformDelta: zero });
  };

  const handleAddPin = () => {
    if (!selected) return;
    const nextIdx = pins.length > 0 ? Math.max(...pins.map((p) => p.index)) + 1 : 1;
    const newPin: DevMarkerPin = {
      id: `pin_${Date.now()}_${nextIdx}`,
      index: nextIdx,
      createdAt: new Date().toISOString(),
      planetId,
      planetName: currentPlanet.name,
      actionTag,
      targetGlb: targetGlb || selected.swapPreviewGlb || '',
      note,
      target: { ...selected, transformDelta: { ...transformDelta } },
      markerPointsNorm: lastStroke,
      markerColor,
    };
    setPins((prev) => [...prev, newPin]);
    setNote('');
    setLastStroke([]);
    flash(`#${nextIdx}`);
  };

  const handleCopyBrief = async (subset: DevMarkerPin[], key: 'all' | string) => {
    if (subset.length === 0) return;
    const md = buildChatBriefMarkdown(subset, currentPlanet.id, currentPlanet.name, language);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = md;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(key);
    flash(isUk ? 'Скопійовано! Встав у чат (Ctrl+V)' : 'Copied! Paste in chat (Ctrl+V)');
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleCopySelectedQuick = async () => {
    if (!selected) return;
    const tempPin: DevMarkerPin = {
      id: 'temp',
      index: planetPins.length + 1,
      createdAt: new Date().toISOString(),
      planetId,
      planetName: currentPlanet.name,
      actionTag,
      targetGlb: targetGlb || selected.swapPreviewGlb || '',
      note,
      target: { ...selected, transformDelta: { ...transformDelta } },
      markerPointsNorm: lastStroke,
      markerColor,
    };
    await handleCopyBrief([tempPin], 'selected');
  };

  const handleSaveScreenshot = () => {
    const label = selected ? `${selected.semanticLabel}` : undefined;
    const dataUrl = engineRef.current?.captureDevScreenshotPng(lastStroke, label, markerColor);
    if (!dataUrl) {
      flash(isUk ? 'Не вдалося зробити знімок' : 'Screenshot failed');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `metal-racing-${planetId}-${Date.now()}.png`;
    a.click();
    flash(isUk ? 'PNG збережено' : 'PNG saved');
  };

  const cursorClass =
    tool === 'fly'
      ? 'cursor-grab active:cursor-grabbing'
      : tool === 'marker'
        ? 'cursor-crosshair'
        : 'cursor-cell';

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden font-sans">
      {/* Full-viewport free-fly & picking canvas overlay */}
      <div
        className={`absolute inset-0 pointer-events-auto ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => setHoverInfo(null)}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Marker Drawing Canvas */}
      <canvas
        ref={markerCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* 3D Projected Pin Badges */}
      {badges.map(({ pin, x, y }) => {
        const tagDef = DEV_ACTION_TAGS.find((t) => t.id === pin.actionTag);
        return (
          <button
            key={pin.id}
            type="button"
            data-dev-pin={pin.index}
            data-dev-planet={pin.planetId}
            data-dev-source-file={pin.target.sourceFileHint}
            data-dev-object={pin.target.objectName}
            onClick={(e) => {
              e.stopPropagation();
              applySelection(pin.target);
              setLastStroke(pin.markerPointsNorm);
              if (pin.markerColor) setMarkerColor(pin.markerColor);
              engineRef.current?.focusDevCameraOnTarget(pin.target);
            }}
            style={{
              transform: `translate(${Math.round(x - 14)}px, ${Math.round(y - 14)}px)`,
              borderColor: tagDef?.color ?? '#ff9d00',
            }}
            className="absolute top-0 left-0 pointer-events-auto w-7 h-7 flex items-center justify-center bg-slate-950/90 border-2 text-white font-mono-tabular text-[11px] font-bold shadow-md hover:scale-110 transition-transform cursor-pointer"
          >
            {pin.index}
          </button>
        );
      })}

      {/* Minimal Hover Tooltip in Pick Mode */}
      {tool === 'pick' && hoverInfo && !lookDragRef.current.active && (
        <div
          style={{
            transform: `translate(${Math.min(window.innerWidth - 240, hoverInfo.x + 14)}px, ${Math.min(window.innerHeight - 60, hoverInfo.y + 14)}px)`,
          }}
          className="absolute top-0 left-0 pointer-events-none px-2 py-1 bg-slate-950/90 border border-cyan-400/60 text-[10px] shadow-lg max-w-[230px]"
        >
          <div className="font-display font-bold text-cyan-200 truncate">
            {hoverInfo.info.semanticLabel}
          </div>
          <div className="font-mono-tabular text-[9px] text-slate-400 truncate">
            {hoverInfo.info.sourceFileHint}
          </div>
        </div>
      )}

      {/* Ultra-Minimal Floating Top Bar */}
      <div className="absolute top-3 left-3 flex items-center gap-1 bg-slate-950/75 backdrop-blur-sm border border-white/15 px-1.5 py-1 shadow-xl pointer-events-auto">
        <button
          type="button"
          onClick={onExit}
          title={isUk ? 'Вихід' : 'Exit'}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-rose-500/30 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <select
          aria-label={isUk ? 'Карта' : 'Map'}
          value={planetId}
          onChange={(e) => handleChangePlanet(e.target.value as PlanetId)}
          className="bg-transparent text-white text-xs font-mono-tabular px-1.5 py-1 max-w-[175px] cursor-pointer focus:outline-none hover:bg-white/5"
        >
          {planetsByWorld.map((grp) => (
            <optgroup key={grp.label} label={grp.label} className="bg-slate-950">
              {grp.items.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-950">
                  {p.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        <div className="h-4 w-px bg-white/15 mx-0.5" />

        {(
          [
            { id: 'fly' as DevTool, title: isUk ? 'Політ (1)' : 'Fly (1)', Icon: Move3d },
            { id: 'pick' as DevTool, title: isUk ? 'Пікер (2)' : 'Pick (2)', Icon: Crosshair },
            { id: 'marker' as DevTool, title: isUk ? 'Маркер (3)' : 'Marker (3)', Icon: PenTool },
          ]
        ).map(({ id, title, Icon }) => (
          <button
            key={id}
            type="button"
            title={title}
            onClick={() => {
              setTool(id);
              if (id !== 'pick') setHoverInfo(null);
            }}
            className={`p-1.5 cursor-pointer transition-colors ${
              tool === id
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}

        {tool === 'marker' && (
          <div className="flex items-center gap-1 pl-1">
            {DEV_MARKER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setMarkerColor(c)}
                style={{ backgroundColor: c }}
                className={`w-3.5 h-3.5 cursor-pointer border ${
                  markerColor === c ? 'border-white scale-110' : 'border-slate-900 opacity-70'
                }`}
              />
            ))}
            {lastStroke.length > 0 && (
              <button
                type="button"
                onClick={() => setLastStroke([])}
                title={isUk ? 'Стерти' : 'Erase'}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tiny Top-Right Optional Tools Trigger */}
      <div className="absolute top-3 right-3 flex items-center gap-1 pointer-events-auto">
        <button
          type="button"
          onClick={() => setColorGradingEnabled(!colorGradingEnabled)}
          title={
            isUk
              ? `Кольорокорекція (${colorGradingEnabled ? 'УВІМК' : 'ВИМК'})`
              : `Color Grading (${colorGradingEnabled ? 'ON' : 'OFF'})`
          }
          className={`flex items-center gap-1 px-2 py-1.5 backdrop-blur-sm border cursor-pointer shadow-lg text-[10px] font-mono-tabular uppercase ${
            colorGradingEnabled
              ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50 hover:bg-cyan-500/35'
              : 'bg-slate-950/75 text-slate-300 border-white/15 hover:bg-white/10'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>{colorGradingEnabled ? 'LUT ON' : 'RAW'}</span>
        </button>
        <button
          type="button"
          onClick={handleSaveScreenshot}
          title={isUk ? 'Зберегти PNG' : 'Save PNG'}
          className="p-2 bg-slate-950/75 backdrop-blur-sm border border-white/15 text-slate-200 hover:text-white hover:bg-white/10 cursor-pointer shadow-lg"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          title={isUk ? 'Інспектор / заміна GLB' : 'Inspector / GLB swap'}
          className={`flex items-center gap-1 px-2 py-1.5 backdrop-blur-sm border cursor-pointer shadow-lg text-xs font-mono-tabular ${
            drawerOpen
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : 'bg-slate-950/75 text-slate-200 border-white/15 hover:bg-white/10'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          {planetPins.length > 0 && <span>{planetPins.length}</span>}
        </button>
      </div>

      {/* Subtle Flash Toast */}
      {statusFlash && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-950/90 border border-amber-400/70 text-amber-200 text-xs font-mono-tabular pointer-events-none shadow-lg">
          {statusFlash}
        </div>
      )}

      {/* Subtle fading flight hint (disappears once you move) */}
      {!hasMoved && !selected && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-950/65 backdrop-blur-sm border border-white/10 text-[11px] font-mono-tabular text-slate-300 pointer-events-none">
          {isUk
            ? 'WASD — політ · E/Q — вгору/вниз · Миша — огляд · Shift — ×3'
            : 'WASD — fly · E/Q — up/down · Drag — look · Shift — ×3'}
        </div>
      )}

      {/* Compact Floating Selection Pill (only shown when something is picked/circled) */}
      {selected && !drawerOpen && (
        <div
          data-dev-selected={selected.objectName}
          data-dev-planet={planetId}
          data-dev-source-file={selected.sourceFileHint}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 max-w-[calc(100vw-24px)] flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-950/90 backdrop-blur-sm border border-cyan-400/50 shadow-2xl pointer-events-auto text-xs"
        >
          <span className="font-display font-bold text-white truncate max-w-[180px]">
            {selected.semanticLabel}
          </span>
          <span className="hidden sm:inline font-mono-tabular text-[10px] text-emerald-300 truncate max-w-[150px]">
            {selected.sourceFileHint}
          </span>
          {selected.canAscend && (
            <button
              type="button"
              onClick={handleAscend}
              title="Parent"
              className="p-1 text-amber-300 hover:bg-white/10 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          )}
          {selected.canDescend && (
            <button
              type="button"
              onClick={handleDescend}
              title="Child"
              className="p-1 text-cyan-300 hover:bg-white/10 cursor-pointer"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySelectedQuick}
            className="flex items-center gap-1 px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[10px] uppercase cursor-pointer"
          >
            {copiedId === 'selected' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            <span>{isUk ? 'ТЗ' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            title={isUk ? 'Деталі / заміна GLB' : 'Details / GLB swap'}
            className="p-1 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setLastStroke([]);
              engineRef.current?.highlightDevTarget(null);
            }}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Optional On-Demand Inspector Drawer (CLOSED by default) */}
      {drawerOpen && (
        <aside className="absolute top-14 right-3 bottom-3 w-[310px] max-w-[calc(100vw-24px)] flex flex-col bg-slate-950/92 backdrop-blur-md border border-white/15 shadow-2xl pointer-events-auto overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
            <span className="font-display font-bold text-xs uppercase text-amber-300">
              {isUk ? 'Інспектор' : 'Inspector'}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-[11px]">
            {selected ? (
              <>
                <div className="p-2 bg-slate-900/90 border border-cyan-400/35 space-y-1">
                  <div className="font-display font-bold text-white text-xs break-all">
                    {selected.semanticLabel}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-emerald-300 truncate">
                    {selected.sourceFileHint}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-slate-400">
                    {getCategoryLabel(selected.category, language)} · ({selected.worldPos.x},{' '}
                    {selected.worldPos.y}, {selected.worldPos.z})
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {DEV_ACTION_TAGS.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setActionTag(tag.id)}
                      style={{
                        borderColor: actionTag === tag.id ? tag.color : undefined,
                        color: actionTag === tag.id ? tag.color : undefined,
                      }}
                      className="px-1.5 py-0.5 text-[9px] font-display font-bold uppercase border border-white/10 bg-slate-900 text-slate-400 cursor-pointer"
                    >
                      {isUk ? tag.labelUk : tag.labelEn}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <select
                    value={targetGlb}
                    onChange={(e) => setTargetGlb(e.target.value)}
                    className="w-full bg-slate-900 border border-white/15 text-slate-100 text-[10px] font-mono-tabular px-2 py-1 focus:outline-none"
                  >
                    <option value="">{isUk ? '— GLB для заміни —' : '— Target GLB —'}</option>
                    {glbOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  {!selected.isInstanced && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={!targetGlb || swapLoading}
                        onClick={handlePreviewSwapGlb}
                        className="flex-1 py-1 bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-display font-bold text-[10px] uppercase flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${swapLoading ? 'animate-spin' : ''}`} />
                        <span>{isUk ? 'Превʼю' : 'Preview'}</span>
                      </button>
                      {selected.swapPreviewGlb && (
                        <button
                          type="button"
                          onClick={handleRevertSwapGlb}
                          className="px-2 py-1 bg-rose-500/20 border border-rose-400/50 text-rose-200 font-display font-bold text-[10px] uppercase cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {!selected.isInstanced && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[9px] font-mono-tabular text-slate-400">
                      <span>X / Y / Z / Rot / Scl</span>
                      <button
                        type="button"
                        onClick={handleResetTransform}
                        className="text-amber-300 cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          { k: 'offsetX', label: 'X', step: 1 },
                          { k: 'offsetY', label: 'Y', step: 1 },
                          { k: 'offsetZ', label: 'Z', step: 1 },
                          { k: 'rotYDeg', label: 'Rot', step: 15 },
                          { k: 'scaleMult', label: 'Scl', step: 0.1 },
                        ] as const
                      ).map((f) => (
                        <input
                          key={f.k}
                          type="number"
                          title={f.label}
                          step={f.step}
                          value={transformDelta[f.k]}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (!Number.isFinite(v)) return;
                            updateTransform({
                              [f.k]: f.k === 'scaleMult' ? Math.max(0.1, v) : v,
                            });
                          }}
                          className="w-full bg-slate-900 border border-white/15 px-1 py-0.5 text-white text-[10px] font-mono-tabular focus:outline-none"
                        />
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={isUk ? 'Що змінити...' : 'Note...'}
                  className="w-full bg-slate-900 border border-white/15 text-white text-[11px] p-1.5 resize-none focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddPin}
                    className="py-1.5 bg-amber-500 text-slate-950 font-display font-bold text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isUk ? 'Пін' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySelectedQuick}
                    className="py-1.5 bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-display font-bold text-[10px] uppercase flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{isUk ? 'ТЗ у чат' : 'Copy'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="text-slate-400 text-[11px]">
                {isUk
                  ? 'Обери Пікер (2) або Маркер (3), щоб виділити елемент.'
                  : 'Switch to Pick (2) or Marker (3) to select an object.'}
              </div>
            )}

            {planetPins.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="flex justify-between text-[10px] font-mono-tabular text-slate-400">
                  <span>{isUk ? `Піни (${planetPins.length})` : `Pins (${planetPins.length})`}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyBrief(planetPins, 'all')}
                    className="text-amber-300 cursor-pointer"
                  >
                    {isUk ? 'Копіювати всі' : 'Copy all'}
                  </button>
                </div>
                {planetPins.map((pin) => (
                  <div
                    key={pin.id}
                    className="flex items-center justify-between gap-1 p-1.5 bg-slate-900 border border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        applySelection(pin.target);
                        engineRef.current?.focusDevCameraOnTarget(pin.target);
                      }}
                      className="text-left text-[10px] text-white truncate flex-1 cursor-pointer"
                    >
                      #{pin.index} {pin.target.semanticLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPins((prev) => prev.filter((p) => p.id !== pin.id))}
                      className="p-0.5 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};

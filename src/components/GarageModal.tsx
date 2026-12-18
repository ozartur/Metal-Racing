import React, { useState } from 'react';
import { Car, Check, Crosshair, Globe, Lock, Palette, Wrench, X } from 'lucide-react';
import { getPlanetTrackPreview } from '../game/track';
import { CarShowcase3D } from './CarShowcase3D';
import {
  CAR_CATALOG,
  CarId,
  FRONT_WEAPONS,
  FrontWeaponId,
  PAINT_OPTIONS,
  PaintId,
  PLANETS,
  PlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  SaveState,
  UPGRADE_CONFIGS,
  UpgradeLevels,
} from '../game/types';

interface GarageModalProps {
  saveState: SaveState;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectOrBuyCar: (carId: CarId) => void;
  onSelectOrBuyFrontWeapon: (weaponId: FrontWeaponId) => void;
  onSelectOrBuyRearWeapon: (weaponId: RearWeaponId) => void;
  onSelectOrBuyPaint: (paintId: PaintId) => void;
  onSelectOrBuyPlanet: (planetId: PlanetId) => void;
  onClose: () => void;
}

type ShopTab = 'cars' | 'weapons' | 'upgrades' | 'planets';

export const GarageModal: React.FC<GarageModalProps> = ({
  saveState,
  onBuyUpgrade,
  onSelectOrBuyCar,
  onSelectOrBuyFrontWeapon,
  onSelectOrBuyRearWeapon,
  onSelectOrBuyPaint,
  onSelectOrBuyPlanet,
  onClose,
}) => {
  const [tab, setTab] = useState<ShopTab>('cars');
  const [inspectCarId, setInspectCarId] = useState<CarId>(saveState.selectedCar);
  const inspectedCar = CAR_CATALOG.find((c) => c.id === inspectCarId) ?? CAR_CATALOG[0];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/82">
      <div className="w-full max-w-3xl bg-slate-900 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-slate-950/60">
          <div>
            <h2 className="font-display text-2xl font-bold text-white leading-tight">
              Pit Stop Dealership &amp; Armory
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose combat vehicles, rockets, rear traps, performance tuning, and racing planets
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-slate-400">Banked Cash</div>
              <div className="font-mono-tabular text-xl font-bold text-amber-300">
                ${saveState.cash.toLocaleString()}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-6 pt-4">
          <button
            type="button"
            onClick={() => setTab('cars')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'cars' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Car className="w-4 h-4" />
            <span>Vehicles (5)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('weapons')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'weapons' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            <span>Rockets &amp; Traps</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'upgrades' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>Tuning &amp; Paint</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('planets')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'planets' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Planets (3)</span>
          </button>
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto space-y-5">
          {tab === 'cars' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/12 bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
                  <div>
                    <span className="font-display font-bold text-white text-base">{inspectedCar.name}</span>
                    <span className="text-xs text-slate-400 ml-2.5 hidden sm:inline">Drag to inspect 360°</span>
                  </div>
                  <span className="text-xs font-mono-tabular text-amber-300">
                    {saveState.unlockedCars.includes(inspectedCar.id)
                      ? saveState.selectedCar === inspectedCar.id
                        ? 'Equipped'
                        : 'Owned'
                      : `$${inspectedCar.price.toLocaleString()}`}
                  </span>
                </div>
                <div className="h-52 w-full">
                  <CarShowcase3D carId={inspectedCar.id} paintId={saveState.selectedPaint} demoActive />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {CAR_CATALOG.map((car) => {
                  const owned = saveState.unlockedCars.includes(car.id);
                  const selected = saveState.selectedCar === car.id;
                  const inspecting = inspectCarId === car.id;
                  const canAfford = saveState.cash >= car.price;
                  return (
                    <div
                      key={car.id}
                      onClick={() => setInspectCarId(car.id)}
                      className={`p-4 rounded-xl border flex flex-col justify-between gap-3 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-slate-800/85 border-amber-400'
                          : inspecting
                          ? 'bg-slate-900 border-sky-400/60'
                          : 'bg-slate-950/75 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-white text-lg">{car.name}</h3>
                          {selected ? (
                            <span className="text-xs font-bold text-amber-300">Equipped</span>
                          ) : inspecting ? (
                            <span className="text-xs font-bold text-sky-300">Inspecting</span>
                          ) : null}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5 mb-2">{car.tagline}</p>
                        <div className="text-[11px] font-semibold text-sky-300 mb-2.5">
                          Gun: {FRONT_WEAPONS.find((w) => w.id === car.defaultFrontWeapon)?.name ?? car.defaultFrontWeapon}
                        </div>

                        <div className="space-y-1.5 text-[11px] text-slate-300">
                          {[
                            { label: 'Speed', val: car.baseSpeed, color: 'bg-sky-400' },
                            { label: 'Accel', val: car.baseAccel, color: 'bg-amber-400' },
                            { label: 'Grip', val: car.baseHandling, color: 'bg-emerald-400' },
                            { label: 'Armor', val: car.baseArmor, color: 'bg-rose-400' },
                          ].map((st) => (
                            <div key={st.label} className="flex items-center gap-2">
                              <span className="w-11 text-slate-400">{st.label}</span>
                              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                <div className={`h-full ${st.color}`} style={{ width: `${st.val * 10}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectCarId(car.id);
                          }}
                          className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Inspect 3D
                        </button>
                        <button
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectCarId(car.id);
                            onSelectOrBuyCar(car.id);
                          }}
                          className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                              : owned
                              ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                              : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {selected ? 'Active Ride' : owned ? 'Select Ride' : `Buy Ride · $${car.price}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'weapons' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-base font-bold text-white mb-2.5">
                  Front Cannon / Rocket System [E]
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {FRONT_WEAPONS.map((fw) => {
                    const owned = saveState.unlockedFrontWeapons.includes(fw.id);
                    const selected = saveState.selectedFrontWeapon === fw.id;
                    const canAfford = saveState.cash >= fw.price;
                    return (
                      <div
                        key={fw.id}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                          selected ? 'bg-slate-800/90 border-amber-400' : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div>
                          <div className="font-display font-bold text-white text-sm">{fw.name}</div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-snug">{fw.description}</p>
                          <div className="text-[11px] font-mono-tabular text-orange-300 mt-2">
                            DMG {fw.damage} · AMMO {fw.baseAmmo}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={() => onSelectOrBuyFrontWeapon(fw.id)}
                          className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                            selected
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                              : owned
                              ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                              : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {selected ? 'Equipped' : owned ? 'Equip' : `Buy · $${fw.price}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-white/10">
                <h3 className="font-display text-base font-bold text-white mb-2.5">
                  Rear Trap / Mine Dropper [Q]
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {REAR_WEAPONS.map((rw) => {
                    const owned = saveState.unlockedRearWeapons.includes(rw.id);
                    const selected = saveState.selectedRearWeapon === rw.id;
                    const canAfford = saveState.cash >= rw.price;
                    return (
                      <div
                        key={rw.id}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                          selected ? 'bg-slate-800/90 border-amber-400' : 'bg-slate-950/75 border-white/10'
                        }`}
                      >
                        <div>
                          <div className="font-display font-bold text-white text-sm">{rw.name}</div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-snug">{rw.description}</p>
                          <div className="text-[11px] font-mono-tabular text-rose-300 mt-2">
                            DMG {rw.damage} · AMMO {rw.baseAmmo}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={() => onSelectOrBuyRearWeapon(rw.id)}
                          className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                            selected
                              ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                              : owned
                              ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                              : canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {selected ? 'Equipped' : owned ? 'Equip' : `Buy · $${rw.price}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {UPGRADE_CONFIGS.map((cfg) => {
                  const level = saveState.upgrades[cfg.key];
                  const isMax = level >= cfg.maxLevel;
                  const nextCost = isMax ? 0 : cfg.costs[level];
                  const canAfford = !isMax && saveState.cash >= nextCost;
                  return (
                    <div
                      key={cfg.key}
                      className="p-4 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display font-bold text-white text-base">{cfg.name}</h3>
                          <span className="font-mono-tabular text-xs font-bold text-sky-300">
                            Lvl {level}/{cfg.maxLevel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{cfg.statLabel}</p>
                        <div className="flex gap-1.5 mt-3">
                          {Array.from({ length: cfg.maxLevel }).map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-2 flex-1 rounded-sm ${
                                idx < level ? 'bg-amber-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => onBuyUpgrade(cfg.key)}
                        className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isMax
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'Maxed Out' : `Upgrade · $${nextCost}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/10">
                <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
                  <Palette className="w-4 h-4 text-sky-400" />
                  <span>Chassis Paint Livery</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {PAINT_OPTIONS.map((opt) => {
                    const owned = saveState.unlockedPaints.includes(opt.id);
                    const selected = saveState.selectedPaint === opt.id;
                    const canAfford = saveState.cash >= opt.price;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onSelectOrBuyPaint(opt.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-slate-800'
                            : owned || canAfford
                            ? 'border-white/10 bg-slate-950/70 hover:border-white/30'
                            : 'border-white/5 bg-slate-950/40 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1">
                            <span
                              className="w-4 h-4 rounded-full border border-white/25"
                              style={{ backgroundColor: opt.primary }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-white/25"
                              style={{ backgroundColor: opt.accent }}
                            />
                          </div>
                          {selected && <Check className="w-3.5 h-3.5 text-amber-400" />}
                        </div>
                        <div className="text-xs font-semibold text-white truncate">{opt.name}</div>
                        <div className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                          {selected ? 'Equipped' : owned ? 'Owned' : `$${opt.price}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {tab === 'planets' && (
            <div className="grid grid-cols-1 gap-3">
              {PLANETS.map((pl) => {
                const unlocked = saveState.unlockedPlanets.includes(pl.id);
                const selected = saveState.selectedPlanet === pl.id;
                const canAfford = saveState.cash >= pl.unlockPrice;
                const preview = getPlanetTrackPreview(pl.id);
                const strokeHex = `#${pl.accentHex.toString(16).padStart(6, '0')}`;
                return (
                  <div
                    key={pl.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      selected ? 'bg-slate-800/85 border-amber-400' : 'bg-slate-950/75 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-24 h-16 shrink-0 rounded-lg bg-slate-900/90 border border-white/10 p-1.5">
                        <svg viewBox="0 0 100 64" className="w-full h-full">
                          <path
                            d={preview.path}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="6.5"
                            strokeLinejoin="round"
                          />
                          <path
                            d={preview.path}
                            fill="none"
                            stroke={strokeHex}
                            strokeWidth="2.6"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-lg font-bold text-white">{pl.name}</h3>
                          {!unlocked && <Lock className="w-4 h-4 text-amber-400" />}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{pl.subtitle}</p>
                        <div className="text-xs font-mono-tabular text-amber-300 mt-1.5">
                          Elevation: {preview.minAlt}m..+{preview.maxAlt}m · {preview.ramps} Ramps · 1st ${pl.prizeTable[0]}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!unlocked && !canAfford}
                      onClick={() => onSelectOrBuyPlanet(pl.id)}
                      className={`px-5 py-2.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                          : unlocked
                          ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {selected ? 'Selected Track' : unlocked ? 'Race Here' : `Unlock · $${pl.unlockPrice}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-950/70 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

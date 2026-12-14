"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Play, Pause, Volume2, VolumeX, Trophy, Skull, Users, User, Crosshair, Zap, Bomb, Flame,
  Target, Rocket, Shield, Heart, Swords, Crown, RotateCcw, Home, Sparkles, Timer, Medal,
  RefreshCw, Keyboard, X, ChevronRight, Ghost, Bomb as BombIcon, Radiation, Eye
} from "lucide-react";

/* ============================== CONSTANTES ============================== */
const W = 1000;
const H = 620;

type WeaponId = "pistola" | "revolver" | "subfusil" | "escopeta" | "rifle" | "ballesta" | "doble" | "bengala" | "ametralladora" | "riel" | "llamas" | "clavos" | "nova" | "vendaval" | "cazador" | "infierno" | "granadas" | "laser" | "plasma";
type Rarity = "comun" | "rara" | "epica" | "legendaria";
const RARITY_COLORS: Record<Rarity, string> = { comun: "#d1d5db", rara: "#60a5fa", epica: "#c084fc", legendaria: "#fde047" };
const RARITY_LABEL: Record<Rarity, string> = { comun: "Común", rara: "Rara", epica: "Épica", legendaria: "Legendaria" };
const rarityOf = (w: WeaponDef): Rarity => w.rarity ?? (w.legendary ? "legendaria" : "comun");
const weaponLife = (w: WeaponDef) => w.life ?? 70;
interface WeaponDef {
  id: WeaponId; name: string; desc: string; dmg: number; rate: number; speed: number;
  count: number; spread: number; piercing: boolean; explosive: number; color: string; bulletR: number;
  legendary: boolean; // true = solo se consigue con bosses
  rarity?: Rarity;
  tag?: string;
  life?: number; // alcance del proyectil (frames)
}
const BASIC_WEAPON: WeaponDef = { id: "pistola", name: "Pistola de servicio", desc: "Tu arma inicial. Munición infinita ∞", dmg: 34, rate: 230, speed: 15, count: 1, spread: 0.02, piercing: false, explosive: 0, color: "#fde68a", bulletR: 4, legendary: false };
/* Armas comunes: en cada ronda se reparte una al azar a cada jugador, con características aleatorias */
const ROUND_WEAPONS: WeaponDef[] = [
  { id: "pistola", name: "Pistola", desc: "Equilibrada y fiable", dmg: 34, rate: 230, speed: 15, count: 1, spread: 0.02, piercing: false, explosive: 0, color: "#fde68a", bulletR: 4, legendary: false },
  { id: "revolver", name: "Revólver pesado", desc: "Pega fuerte pero tarda en disparar", dmg: 78, rate: 540, speed: 17, count: 1, spread: 0.015, piercing: false, explosive: 0, color: "#fcd34d", bulletR: 5, legendary: false },
  { id: "subfusil", name: "Subfusil", desc: "Ráfagas muy rápidas y algo imprecisas", dmg: 19, rate: 92, speed: 16, count: 1, spread: 0.1, piercing: false, explosive: 0, color: "#bef264", bulletR: 3.5, legendary: false },
  { id: "escopeta", name: "Escopeta corta", desc: "Abanico de perdigones a corta distancia", dmg: 17, rate: 500, speed: 13, count: 5, spread: 0.3, piercing: false, explosive: 0, color: "#fdba74", bulletR: 4, legendary: false },
  { id: "rifle", name: "Fusil de asalto", desc: "Buen alcance y cadencia constante", dmg: 31, rate: 165, speed: 19, count: 1, spread: 0.04, piercing: false, explosive: 0, color: "#93c5fd", bulletR: 4, legendary: false },
  { id: "ballesta", name: "Ballesta", desc: "Virotes que atraviesan varios zombis", dmg: 92, rate: 640, speed: 22, count: 1, spread: 0.005, piercing: true, explosive: 0, color: "#d9f99d", bulletR: 5, legendary: false },
  { id: "doble", name: "Doble cañón", desc: "Dos proyectiles por disparo", dmg: 27, rate: 430, speed: 14, count: 2, spread: 0.13, piercing: false, explosive: 0, color: "#fda4af", bulletR: 4, legendary: false },
  { id: "bengala", name: "Lanzabengalas", desc: "Proyectil explosivo pequeño", dmg: 46, rate: 400, speed: 12, count: 1, spread: 0.03, piercing: false, explosive: 55, color: "#fb923c", bulletR: 6, legendary: false },
  { id: "ametralladora", name: "Ametralladora M60", desc: "Muro de balas con mucha cadencia", dmg: 14, rate: 58, speed: 16, count: 1, spread: 0.13, piercing: false, explosive: 0, color: "#86efac", bulletR: 3.5, legendary: false },
  { id: "riel", name: "Rifle de riel", desc: "Un rayo que atraviesa toda la fila", dmg: 185, rate: 980, speed: 34, count: 1, spread: 0, piercing: true, explosive: 0, color: "#7dd3fc", bulletR: 5, legendary: false },
  { id: "llamas", name: "Lanzallamas", desc: "Cono corto de fuego: deshace hordas", dmg: 13, rate: 78, speed: 9, count: 5, spread: 0.44, piercing: false, explosive: 0, color: "#fb923c", bulletR: 5, legendary: false, life: 26 },
  { id: "clavos", name: "Cañón de clavos", desc: "Tres clavos y una pequeña explosión", dmg: 33, rate: 380, speed: 13, count: 3, spread: 0.17, piercing: false, explosive: 28, color: "#fca5a5", bulletR: 5, legendary: false },
];

/* Arma aleatoria de ronda: base al azar + modificadores al azar (nombre, daño, cadencia, dispersión) */
function rollRoundWeapon(wave: number): WeaponDef {
  const base = ROUND_WEAPONS[Math.floor(Math.random() * ROUND_WEAPONS.length)];
  // Escalado con la ronda para poder seguir el ritmo de la horda
  const waveScale = 1 + Math.min(1.4, Math.max(0, wave - 1) * 0.075);
  // Rarezas: mejoran con la ronda
  const epicChance = Math.min(0.3, 0.06 + wave * 0.012);
  const rareChance = Math.min(0.48, 0.24 + wave * 0.018);
  const r = Math.random();
  const rarity: Rarity = r < epicChance ? "epica" : r < epicChance + rareChance ? "rara" : "comun";
  const rarityMul = rarity === "epica" ? 1.55 : rarity === "rara" ? 1.25 : 1;
  const dmgMul = rand(0.85, 1.3) * rarityMul * waveScale;
  const rateMul = rand(0.75, 1.2) * (rarity === "comun" ? 1 : 0.94);
  const spreadMul = rand(0.6, 1.4) * (rarity === "epica" ? 0.78 : rarity === "rara" ? 0.9 : 1);
  const extra = base.explosive === 0 && base.count <= 2 && Math.random() < 0.18 + (rarity === "epica" ? 0.2 : rarity === "rara" ? 0.1 : 0) ? 1 : 0;
  let tag = "Estándar";
  if (extra) tag = "Doble";
  else if (rateMul < 0.85) tag = "Veloz";
  else if (dmgMul > 1.18 * rarityMul * waveScale) tag = "Devastadora";
  else if (spreadMul < 0.8) tag = "Precisa";
  else if (spreadMul > 1.2) tag = "Inestable";
  else if (rateMul > 1.1) tag = "Lenta";
  else if (dmgMul < 0.95 * rarityMul * waveScale) tag = "Gastada";
  return {
    ...base,
    name: tag === "Estándar" ? base.name : `${base.name} ${tag}`,
    dmg: Math.max(6, Math.round(base.dmg * dmgMul)),
    rate: Math.max(50, Math.round(base.rate * rateMul)),
    spread: base.spread * spreadMul * (extra ? 1.25 : 1),
    count: base.count + extra,
    rarity,
    tag,
    life: Math.round((base.life ?? 70) * rand(0.9, 1.1)),
  };
}

const LEGENDARY_WEAPONS: WeaponDef[] = [
  { id: "nova", name: "Escopeta Nova", desc: "6 perdigones devastadores a corta distancia", dmg: 24, rate: 620, speed: 14, count: 6, spread: 0.34, piercing: false, explosive: 0, color: "#fb923c", bulletR: 4 , legendary: true },
  { id: "vendaval", name: "Rifle Vendaval", desc: "Cadencia rapidísima y muy preciso", dmg: 27, rate: 115, speed: 17, count: 1, spread: 0.055, piercing: false, explosive: 0, color: "#7dd3fc", bulletR: 4 , legendary: true },
  { id: "cazador", name: "Cazador del Abismo", desc: "Francotirador: un tiro, un muerto. Perfora filas enteras", dmg: 240, rate: 880, speed: 30, count: 1, spread: 0, piercing: true, explosive: 0, color: "#f0abfc", bulletR: 5 , legendary: true },
  { id: "infierno", name: "Ametralladora Infierno", desc: "Una lluvia de plomo sin parar", dmg: 17, rate: 68, speed: 16, count: 1, spread: 0.15, piercing: false, explosive: 0, color: "#fca5a5", bulletR: 4 , legendary: true },
  { id: "granadas", name: "Lanzagranadas Bruto", desc: "Proyectiles explosivos de área", dmg: 95, rate: 560, speed: 11, count: 1, spread: 0.03, piercing: false, explosive: 95, color: "#fdba74", bulletR: 7 , legendary: true },
  { id: "laser", name: "Cuchilla Láser", desc: "Rayos que atraviesan zombis como mantequilla", dmg: 48, rate: 165, speed: 34, count: 1, spread: 0.01, piercing: true, explosive: 0, color: "#22d3ee", bulletR: 5 , legendary: true },
  { id: "plasma", name: "Cañón Plasma Aniquilador", desc: "Esferas de plasma explosivas. El arma definitiva", dmg: 75, rate: 300, speed: 18, count: 3, spread: 0.09, piercing: true, explosive: 65, color: "#a78bfa", bulletR: 8 , legendary: true },
];
// Las armas de boss son mucho más potentes y conservan su identidad
LEGENDARY_WEAPONS.forEach((w) => {
  w.rarity = "legendaria";
  w.tag = "Boss";
  w.life = 100;
  w.dmg = Math.round(w.dmg * 1.45);
  w.rate = Math.max(60, Math.round(w.rate * 0.9));
});

type ZombieTypeId = "normal" | "runner" | "tank" | "spitter" | "exploder" | "brute" | "boss";
interface ZombieDef { id: ZombieTypeId; label: string; desc: string; hp: number; speed: number; radius: number; points: number; color: string; dark: string; bite: number; fromWave: number; }
const ZOMBIE_DEFS: Record<ZombieTypeId, ZombieDef> = {
  normal:   { id: "normal",   label: "Caminante",   desc: "El clásico. Lento pero constante.", hp: 62,   speed: 1.05, radius: 18, points: 100, color: "#84cc16", dark: "#365314", bite: 10, fromWave: 1 },
  runner:   { id: "runner",   label: "Corredor",    desc: "Corre directo a tu cuello.", hp: 46,  speed: 2.65, radius: 15, points: 150, color: "#a3e635", dark: "#4d7c0f", bite: 8,  fromWave: 2 },
  tank:     { id: "tank",     label: "Tanque",      desc: "Muro de carne podrida. Mucha vida.", hp: 270, speed: 0.68, radius: 29, points: 300, color: "#65a30d", dark: "#1a2e05", bite: 20, fromWave: 3 },
  spitter:  { id: "spitter",  label: "Escupidor",   desc: "Escupe ácido desde lejos.", hp: 85,  speed: 0.95, radius: 17, points: 200, color: "#4ade80", dark: "#14532d", bite: 8,  fromWave: 4 },
  exploder: { id: "exploder", label: "Explosivo",   desc: "Corre y explota. ¡Aléjate!", hp: 56,  speed: 1.95, radius: 17, points: 180, color: "#fb923c", dark: "#7c2d12", bite: 0,  fromWave: 5 },
  brute:    { id: "brute",    label: "Bruto",       desc: "Enorme, lento y casi imposible de parar.", hp: 400, speed: 0.88, radius: 27, points: 400, color: "#16a34a", dark: "#052e16", bite: 22, fromWave: 6 },
  boss:     { id: "boss",     label: "BOSS",        desc: "Al matarlo suelta 1 de las 7 armas legendarias.", hp: 1500, speed: 0.85, radius: 46, points: 2500, color: "#991b1b", dark: "#450a0a", bite: 30, fromWave: 5 },
};
const BOSS_NAMES = ["GORGORE EL DEVORADOR", "LA REINA NECRÓFAGA", "EL TITÁN PUTREFACTO", "EL SEPULTURERO", "MADRE DE LA PLAGA", "EL REY CADÁVER"];

const PLAYER_DEFS = [
  { color: "#38bdf8", dark: "#075985", label: "JUGADOR 1", controls: "W A S D mover · C girar ← · V girar → · SHIFT disparar", keys: { up: "w", down: "s", left: "a", right: "d" }, rotL: "c", rotR: "v", fire: "shift" },
  { color: "#f87171", dark: "#7f1d1d", label: "JUGADOR 2", controls: "FLECHAS mover · RATÓN apuntar · CLIC IZQUIERDO disparar", keys: { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright" }, rotL: "1", rotR: "2", fire: "6" },
] as const;

// Texto de controles según el modo y el número de jugadores
function controlsText(id: number, count: number) {
  if (count === 1) return "W S D A mover · RATÓN girar personaje · CLIC IZQUIERDO disparar";
  return id === 0
    ? "W A S D mover · C / V girar · SHIFT disparar"
    : "FLECHAS mover · RATÓN apuntar · CLIC IZQUIERDO disparar";
}

function WeaponIcon({ id, size = 16 }: { id: WeaponId; size?: number }) {
  const p = { size, strokeWidth: 2.4 };
  switch (id) {
    case "nova": return <BombIcon {...p} />;
    case "vendaval": return <Zap {...p} />;
    case "cazador": return <Target {...p} />;
    case "infierno": return <Flame {...p} />;
    case "granadas": return <Bomb {...p} />;
    case "laser": return <Sparkles {...p} />;
    case "plasma": return <Rocket {...p} />;
    case "revolver": return <Target {...p} />;
    case "subfusil": return <Zap {...p} />;
    case "escopeta": return <BombIcon {...p} />;
    case "rifle": return <Crosshair {...p} />;
    case "ballesta": return <Target {...p} />;
    case "doble": return <Swords {...p} />;
    case "bengala": return <Flame {...p} />;
    case "ametralladora": return <Zap {...p} />;
    case "riel": return <Target {...p} />;
    case "llamas": return <Flame {...p} />;
    case "clavos": return <Bomb {...p} />;
    default: return <Crosshair {...p} />;
  }
}

/* ============================== DETALLES ORIGINALES ============================== */
interface ArenaEvent {
  id: string; name: string; desc: string; color: string;
  pointsMul: number; hpMul: number; speedMul: number; spawnMul: number; fireRateMul: number; darkness: number;
}
const ARENA_EVENTS: ArenaEvent[] = [
  { id: "ceniza", name: "LLUVIA DE CENIZA", desc: "La ceniza ciega la arena. Puntos x1.5.", color: "#d6d3d1", pointsMul: 1.5, hpMul: 1, speedMul: 1, spawnMul: 1, fireRateMul: 1, darkness: 0.28 },
  { id: "frenesi", name: "FRENESÍ DE LA HORDA", desc: "Zombis 35% más rápidos. Puntos x1.35.", color: "#f87171", pointsMul: 1.35, hpMul: 1, speedMul: 1.35, spawnMul: 1.15, fireRateMul: 1, darkness: 0 },
  { id: "acero", name: "PIEL DE ACERO", desc: "Zombis con 50% más de vida. Puntos x1.45.", color: "#94a3b8", pointsMul: 1.45, hpMul: 1.5, speedMul: 0.92, spawnMul: 1, fireRateMul: 1, darkness: 0 },
  { id: "bendita", name: "MUNICIÓN BENDITA", desc: "Cadencia +25% para todos. No sube los puntos.", color: "#fde047", pointsMul: 1, hpMul: 1, speedMul: 1, spawnMul: 1, fireRateMul: 1.25, darkness: 0 },
  { id: "noche", name: "NOCHE SIN LUNA", desc: "Oscuridad casi total alrededor de los jugadores. Puntos x1.4.", color: "#818cf8", pointsMul: 1.4, hpMul: 1, speedMul: 1.08, spawnMul: 1, fireRateMul: 1, darkness: 0.62 },
];
const NO_EVENT: ArenaEvent = { id: "calma", name: "Calma tensa", desc: "", color: "#a3e635", pointsMul: 1, hpMul: 1, speedMul: 1, spawnMul: 1, fireRateMul: 1, darkness: 0 };

interface RelicDef { id: string; name: string; desc: string; color: string; }
const RELICS: RelicDef[] = [
  { id: "kevlar", name: "Piel de Kevlar", desc: "+25 PV máximos y cura 25 a todo el equipo.", color: "#86efac" },
  { id: "dedo", name: "Dedo Nervioso", desc: "+12% de cadencia permanente para todo el equipo.", color: "#fde047" },
  { id: "botas", name: "Botas de Clavos", desc: "+10% de velocidad de movimiento para todo el equipo.", color: "#7dd3fc" },
  { id: "iman", name: "Imán de Almas", desc: "+20% de puntos por baja para todo el equipo.", color: "#c084fc" },
  { id: "plata", name: "Balas de Plata", desc: "+15% de daño de bala para todo el equipo.", color: "#e5e7eb" },
  { id: "vampiro", name: "Corazón de la Horda", desc: "Cada baja cura 2 PV a quien la consigue.", color: "#f87171" },
  { id: "ojo", name: "Ojo de Cristal", desc: "+12% de probabilidad de crítico para todo el equipo.", color: "#67e8f9" },
  { id: "escudo", name: "Escudo de Ceniza", desc: "+25 de escudo al empezar cada oleada (absorbe daño).", color: "#fbbf24" },
  { id: "adrenalina", name: "Adrenalina Pura", desc: "Con menos del 40% de PV: +35% cadencia y +15% velocidad.", color: "#fb7185" },
];

interface AchievementDef { id: string; name: string; desc: string; }
const ACHIEVEMENTS: AchievementDef[] = [
  { id: "primera", name: "Primera sangre", desc: "Termina tu primera partida." },
  { id: "oleada5", name: "Sin miedo", desc: "Llega a la oleada 5." },
  { id: "oleada10", name: "Veterano de la niebla", desc: "Llega a la oleada 10." },
  { id: "oleada15", name: "Leyenda viva", desc: "Llega a la oleada 15." },
  { id: "boss1", name: "Caza al jefe", desc: "Derrota a tu primer boss." },
  { id: "boss5", name: "Pesadilla de bosses", desc: "Derrota 5 bosses en una partida." },
  { id: "kills100", name: "Cien caídos", desc: "Elimina 100 zombis en una partida." },
  { id: "combo20", name: "Racha de 20", desc: "Consigue un combo de 20 bajas." },
  { id: "legendaria", name: "Tocado por el boss", desc: "Consigue un arma legendaria." },
  { id: "supervivencia10", name: "Solo ante la horda", desc: "Aguanta 10 oleadas en Supervivencia." },
  { id: "duo", name: "El último en pie", desc: "Gana una partida en dúo siendo el único superviviente." },
];

function titleFor(p: { score: number; kills: number; bossesKilled: number }, wave: number, mode: GameMode, bestCombo: number, survived: boolean, duoLast: boolean): string {
  if (wave >= 20) return "Leyenda de la Arena";
  if (duoLast) return "El Último en Pie";
  if (mode === "supervivencia" && wave >= 10) return "El Último Suspiro";
  if (p.bossesKilled >= 3) return "Matajefes";
  if (bestCombo >= 25) return "Segador Implacable";
  if (p.score >= 25000) return "Carnicero Supremo";
  if (p.kills >= 200) return "Cazador de la Niebla";
  if (wave >= 10) return "Veterano de la Niebla";
  if (wave >= 5) return "Superviviente";
  if (survived) return "Escapado de la Arena";
  return "Caído con Honor";
}

/* ============================== TIPOS DE PARTIDA ============================== */
interface PlayerEnt {
  id: number; name: string; color: string; dark: string; x: number; y: number; angle: number;
  hp: number; maxHp: number; alive: boolean; score: number; finalScore: number; kills: number; bossesKilled: number;
  weapon: WeaponDef; lastShot: number; radius: number; hitFlash: number; deathWave: number; weaponsGot: string[];
  walkPhase: number; recoil: number; muzzle: number;
  combo: number; comboT: number; bestCombo: number; shield: number; adrenalineT: number; fury: boolean;
}
interface ZombieEnt {
  id: number; type: ZombieTypeId; x: number; y: number; hp: number; maxHp: number; speed: number; radius: number;
  points: number; color: string; dark: string; bite: number; angle: number; wobble: number; biteCd: number;
  shootCd: number; fuse: number; spawnT: number; hitFlash: number; isBoss: boolean; bossName: string;
  chargeCd: number; chargeT: number; chargeDx: number; chargeDy: number; spawnedAt50: boolean; spawnedAt25: boolean; vx: number; vy: number;
  elite: boolean;
}
interface SupplyEnt { x: number; y: number; kind: "med" | "adrenaline"; t: number; }
interface BulletEnt { x: number; y: number; vx: number; vy: number; dmg: number; ownerId: number; color: string; r: number; piercing: boolean; explosive: number; life: number; hitIds: Set<number>; crit?: boolean; }
interface AcidEnt { x: number; y: number; vx: number; vy: number; life: number; }
interface ParticleEnt { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; r: number; grav?: number; }
interface FloaterEnt { x: number; y: number; text: string; color: string; life: number; big: boolean; }
interface PickupEnt { x: number; y: number; weapon: WeaponDef; t: number; }
interface StainEnt { x: number; y: number; r: number; rot: number; alpha: number; }

interface GameState {
  players: PlayerEnt[]; zombies: ZombieEnt[]; bullets: BulletEnt[]; acids: AcidEnt[]; particles: ParticleEnt[];
  floaters: FloaterEnt[]; pickups: PickupEnt[]; stains: StainEnt[]; supplies: SupplyEnt[];
  wave: number; queue: ZombieTypeId[]; spawnTimer: number; spawnInterval: number;
  phase: "announce" | "fight" | "intermission"; phaseT: number; time: number; shake: number;
  bossIndex: number; weaponPool: WeaponDef[]; weaponPoolIdx: number;
  allDeadT: number; gameOverTriggered: boolean; nextId: number; decor: { x: number; y: number; rot: number; len: number }[];
  event: ArenaEvent;
  relics: string[];
  relicOffer: { options: string[]; t: number } | null;
  relicFireMul: number; relicSpeedMul: number; relicPointsMul: number; relicDmgMul: number; relicCritBonus: number;
  relicVampire: boolean; relicShield: number; relicAdrenaline: boolean;
  ambient: { x: number; y: number; s: number; phase: number; depth: number }[];
  nextLightning: number; flash: number; totalKills: number;
}

interface HudPlayer { id: number; name: string; color: string; hp: number; maxHp: number; alive: boolean; score: number; kills: number; bossesKilled: number; weaponId: WeaponId; weaponName: string; weaponLegendary?: boolean; weaponRarity?: Rarity; weaponDmg?: number; weaponRate?: number; weaponTag?: string; weaponsGot: string[]; angle?: number; combo?: number; bestCombo?: number; shield?: number; adrenaline?: number; fury?: boolean; title?: string; }
type GameMode = "arsenal" | "supervivencia";
const GAME_MODES: Record<GameMode, { label: string; tag: string; desc: string; color: string }> = {
  arsenal: { label: "ARSENAL", tag: "Varias armas", desc: "1 o 2 jugadores, con arma aleatoria nueva en cada ronda. Las legendarias solo salen de bosses.", color: "#a3e635" },
  supervivencia: { label: "SUPERVIVENCIA", tag: "Solo pistola", desc: "Solo en solitario, con la pistola de servicio. Sin armas de ronda ni botín de boss: aguanta todas las oleadas que puedas.", color: "#f97316" },
};

interface HudState { players: HudPlayer[]; wave: number; remaining: number; bossName: string | null; bossHp: number; bossMax: number; intermission: number; aliveCount: number; pickupWeapon: string | null; elapsed: number; event: ArenaEvent; relics: string[]; relicOptions: { id: string; name: string; desc: string; color: string }[] | null; achievements: string[]; }
interface ScoreRow { id: number; playerName: string; score: number; waveReached: number; zombiesKilled: number; bossesKilled: number; weaponObtained: string | null; title: string | null; bestCombo: number; playersCount: number; color: string | null; createdAt: string; }

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist2 = (x1: number, y1: number, x2: number, y2: number) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
const formatClock = (ms: number) => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60); const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};
function shuffle<T>(arr: T[]): T[] { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ============================== COMPONENTE ============================== */
export default function ZombieArena() {
  const [phase, setPhase] = useState<"intro" | "lobby" | "playing" | "gameover">("intro");
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>("arsenal");
  const [playerCount, setPlayerCount] = useState(1);
  const [arsenalPlayers, setArsenalPlayers] = useState(1);
  const [controlMode, setControlMode] = useState<"raton" | "teclas">("raton");
  const [names, setNames] = useState<string[]>(["Alex", "Marta"]);
  const [hud, setHud] = useState<HudState | null>(null);
  const [banner, setBanner] = useState<{ id: number; title: string; sub: string; color: string } | null>(null);
  const [feed, setFeed] = useState<string[]>([]);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loadingScores, setLoadingScores] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [results, setResults] = useState<HudPlayer[]>([]);
  const [showLegend, setShowLegend] = useState(false);
  const [achievements, setAchievements] = useState<string[]>([]);
  const [newAchievements, setNewAchievements] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("za-achievements-v1");
      if (raw) setAchievements(JSON.parse(raw));
    } catch {}
  }, []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameState | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef({ x: W / 2, y: H / 2, down: false, down2: false, inside: false });
  const touchRef = useRef({ active: false, ox: 0, oy: 0, dx: 0, dy: 0, shoot: false });
  const mutedRef = useRef(false);
  const configRef = useRef<{ names: string[]; count: number; controlMode: "raton" | "teclas"; mode: GameMode }>({ names: ["Alex", "Marta"], count: 1, controlMode: "raton", mode: "arsenal" });
  const gameModeRef = useRef<GameMode>("arsenal");
  const savedRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const bannerTimeoutRef = useRef<any>(null);
  const pausedRef = useRef(false);
  useEffect(() => { mutedRef.current = muted; }, [muted]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { gameModeRef.current = gameMode; }, [gameMode]);

  /* ---------- Sonido sintetizado ---------- */
  const ensureAudio = useCallback(() => {
    if (!audioRef.current) { try { audioRef.current = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch {} }
    if (audioRef.current?.state === "suspended") audioRef.current.resume().catch(() => {});
    return audioRef.current;
  }, []);
  const tone = useCallback((freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) => {
    if (mutedRef.current) return;
    const ctx = ensureAudio(); if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }, [ensureAudio]);
  const sfx = useCallback((kind: string, weaponId?: WeaponId) => {
    if (mutedRef.current) return;
    if (kind === "shoot") {
      if (weaponId === "cazador") tone(180, 0.18, "square", 0.14, 60);
      else if (weaponId === "plasma") tone(900, 0.16, "sawtooth", 0.08, 200);
      else if (weaponId === "laser") tone(1400, 0.09, "square", 0.06, 500);
      else if (weaponId === "nova" || weaponId === "granadas") tone(140, 0.16, "square", 0.12, 50);
      else tone(700, 0.05, "square", 0.045, 220);
    } else if (kind === "zombieDie") tone(rand(300, 420), 0.22, "sawtooth", 0.07, 60);
    else if (kind === "hurt") tone(160, 0.14, "sawtooth", 0.11, 80);
    else if (kind === "pickup") { tone(523, 0.12, "square", 0.1); tone(659, 0.12, "square", 0.1, undefined, 0.09); tone(784, 0.2, "square", 0.12, undefined, 0.18); }
    else if (kind === "bossDie") { tone(392, 0.4, "sawtooth", 0.14, 60); tone(523, 0.5, "square", 0.1, 80, 0.15); }
    else if (kind === "wave") { tone(98, 0.35, "square", 0.14); tone(98, 0.35, "square", 0.14, undefined, 0.22); tone(147, 0.4, "square", 0.12, undefined, 0.44); }
    else if (kind === "explosion") tone(120, 0.4, "sawtooth", 0.16, 35);
    else if (kind === "death") { tone(220, 0.6, "sawtooth", 0.14, 40); tone(110, 0.8, "square", 0.1, 30, 0.2); }
    else if (kind === "acid") tone(500, 0.1, "sine", 0.05, 900);
  }, [tone]);

  /* ---------- Récords ---------- */
  const loadScores = useCallback(async () => {
    setLoadingScores(true);
    try {
      const mode = gameModeRef.current;
      const r = await fetch(`/api/scores?limit=30&mode=${mode}`, { cache: "no-store" });
      const j = await r.json();
      setScores(j.scores || []); setStats(j.stats || null);
    } catch { setScores([]); } finally { setLoadingScores(false); }
  }, []);
  useEffect(() => { loadScores(); }, [loadScores]);

  const selectGameMode = (mode: GameMode) => {
    setGameMode(mode);
    gameModeRef.current = mode;
    setPlayerCount(mode === "arsenal" ? arsenalPlayers : 1); // Supervivencia siempre en solitario
    setControlMode("raton");
    loadScores();
  };

  const choosePlayers = (n: number) => {
    const count = n === 2 ? 2 : 1;
    setArsenalPlayers(count);
    setPlayerCount(count);
  };

  const pushFeed = useCallback((text: string) => {
    setFeed((prev) => [text, ...prev].slice(0, 6));
  }, []);
  const showBanner = useCallback((title: string, sub: string, color = "#a3e635") => {
    setBanner({ id: Date.now() + Math.random(), title, sub, color });
    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    bannerTimeoutRef.current = setTimeout(() => setBanner(null), 2450);
  }, []);

  /* ---------- Crear partida ---------- */
  const initMatch = useCallback((count: number, playerNames: string[], mode: "raton" | "teclas", gameMode: GameMode) => {
    const safeCount = gameMode === "arsenal" ? Math.min(2, Math.max(1, count)) : 1;
    const cleanNames = playerNames.map((n, i) => (n.trim().slice(0, 24) || `Jugador ${i + 1}`));
    configRef.current = { names: cleanNames.slice(0, safeCount), count: safeCount, controlMode: mode, mode: gameMode };
    savedRef.current = false;
    const spawnPos = [
      { x: W * 0.5, y: H * 0.62 }, { x: W * 0.32, y: H * 0.38 }, { x: W * 0.68, y: H * 0.38 }, { x: W * 0.5, y: H * 0.3 },
    ];
    const players: PlayerEnt[] = Array.from({ length: safeCount }, (_, i) => ({
      id: i, name: cleanNames[i], color: PLAYER_DEFS[i].color, dark: PLAYER_DEFS[i].dark,
      x: spawnPos[i].x, y: spawnPos[i].y, angle: -Math.PI / 2, hp: 100, maxHp: 100, alive: true,
      score: 0, finalScore: 0, kills: 0, bossesKilled: 0, weapon: { ...BASIC_WEAPON }, lastShot: 0,
      radius: 18, hitFlash: 0, deathWave: 0, weaponsGot: [], walkPhase: rand(0, 6), recoil: 0, muzzle: 0,
      combo: 0, comboT: 0, bestCombo: 0, shield: 0, adrenalineT: 0, fury: false,
    }));
    const decor = Array.from({ length: 26 }, () => ({ x: rand(30, W - 30), y: rand(30, H - 30), rot: rand(0, Math.PI * 2), len: rand(30, 110) }));
    const ambient = Array.from({ length: 65 }, () => ({ x: rand(0, W), y: rand(0, H), s: rand(0.5, 2.4), phase: rand(0, Math.PI * 2), depth: rand(0.3, 1) }));
    gameRef.current = {
      players, zombies: [], bullets: [], acids: [], particles: [], floaters: [], pickups: [], stains: [], supplies: [],
      wave: 0, queue: [], spawnTimer: 0, spawnInterval: 1000, phase: "announce", phaseT: 1800, time: 0, shake: 0,
      bossIndex: 0, weaponPool: shuffle(LEGENDARY_WEAPONS), weaponPoolIdx: 0,
      allDeadT: 0, gameOverTriggered: false, nextId: 1, decor,
      event: NO_EVENT, relics: [], relicOffer: null,
      relicFireMul: 1, relicSpeedMul: 1, relicPointsMul: 1, relicDmgMul: 1, relicCritBonus: 0,
      relicVampire: false, relicShield: 0, relicAdrenaline: false,
      ambient, nextLightning: 9000, flash: 0, totalKills: 0,
    };
    setFeed([]);
    setSaveStatus("idle");
    setResults([]);
    setNewAchievements([]);
    setPaused(false); pausedRef.current = false;
  }, []);

  /* ---------- Detalles originales: reliquias, logros y títulos ---------- */
  const unlockAchievements = useCallback((ids: string[]) => {
    setAchievements((prev) => {
      const fresh = ids.filter((id) => !prev.includes(id));
      if (!fresh.length) return prev;
      const next = [...prev, ...fresh];
      try { localStorage.setItem("za-achievements-v1", JSON.stringify(next)); } catch {}
      setNewAchievements((cur) => [...cur, ...fresh]);
      return next;
    });
  }, []);

  const applyRelic = useCallback((id: string) => {
    const g = gameRef.current;
    if (!g || !g.relicOffer) return;
    const relic = RELICS.find((r) => r.id === id);
    g.relics.push(id);
    if (id === "kevlar") {
      g.players.forEach((p) => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); });
    } else if (id === "dedo") g.relicFireMul *= 1.12;
    else if (id === "botas") g.relicSpeedMul *= 1.10;
    else if (id === "iman") g.relicPointsMul *= 1.20;
    else if (id === "plata") g.relicDmgMul *= 1.15;
    else if (id === "vampiro") g.relicVampire = true;
    else if (id === "ojo") g.relicCritBonus += 0.12;
    else if (id === "escudo") g.relicShield += 25;
    else if (id === "adrenalina") g.relicAdrenaline = true;
    g.relicOffer = null;
    g.phaseT = Math.min(g.phaseT, 2600);
    if (relic) {
      showBanner(`RELIQUIA: ${relic.name.toUpperCase()}`, `${relic.desc} Reliquia de equipo: afecta a todos los jugadores.`, relic.color);
      pushFeed(`Reliquia de equipo obtenida: ${relic.name}. ${relic.desc}`);
      sfx("pickup");
    }
  }, [pushFeed, showBanner, sfx]);

  const startGame = () => {
    ensureAudio();
    initMatch(playerCount, names, controlMode, gameMode);
    setPhase("playing");
  };

  /* ---------- Guardar puntuaciones ---------- */
  const saveScores = useCallback(async (finalPlayers: HudPlayer[]) => {
    if (savedRef.current) return;
    savedRef.current = true;
    setSaveStatus("saving");
    const g = gameRef.current;
    const entries = finalPlayers.map((p) => ({
      playerName: p.name, mode: configRef.current.mode, score: p.alive ? p.score : p.score, waveReached: g ? g.wave : 1,
      zombiesKilled: p.kills, bossesKilled: p.bossesKilled,
      weaponObtained: p.weaponsGot.length ? p.weaponsGot[p.weaponsGot.length - 1] : null,
      title: p.title || null, bestCombo: p.bestCombo || 0,
      playersCount: configRef.current.count, color: p.color,
      note: `${p.title || "Superviviente"} · ${(g?.relics.length || 0)} reliquias`, 
    }));
    try {
      const r = await fetch("/api/scores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entries }) });
      if (!r.ok) throw new Error("save");
      setSaveStatus("saved");
      loadScores();
    } catch { setSaveStatus("error"); savedRef.current = false; }
  }, [loadScores]);

  const retrySave = () => { savedRef.current = false; saveScores(results); };

  /* ---------- Composición de oleadas ---------- */
  const buildWave = useCallback((g: GameState, wave: number) => {
    const q: ZombieTypeId[] = [];
    const isBossWave = wave % 5 === 0;
    const total = Math.floor((isBossWave ? Math.min(10 + wave, 42) : Math.min(7 + wave * 2, 70)) * g.event.spawnMul);
    const weights: [ZombieTypeId, number][] = [["normal", 100]];
    if (wave >= 2) weights.push(["runner", 26 + wave * 1.5]);
    if (wave >= 3) weights.push(["tank", 11 + wave * 0.9]);
    if (wave >= 4) weights.push(["spitter", 13]);
    if (wave >= 5) weights.push(["exploder", 12]);
    if (wave >= 6) weights.push(["brute", 7 + wave * 0.5]);
    const totalW = weights.reduce((s, w) => s + w[1], 0);
    for (let i = 0; i < total; i++) {
      let r = Math.random() * totalW;
      for (const [id, wt] of weights) { r -= wt; if (r <= 0) { q.push(id); break; } }
      if (!q[i]) q.push("normal");
    }
    // primeros 3 siempre normales para calentar
    q[0] = "normal"; if (q[1]) q[1] = "normal"; if (q[2]) q[2] = "runner";
    const rest: ZombieTypeId[] = shuffle(q.slice(3));
    const head: ZombieTypeId[] = ["normal", "normal"];
    if (wave >= 2) head.push("runner");
    return [...head, ...rest];
  }, []);

  const spawnZombie = useCallback((g: GameState, type: ZombieTypeId) => {
    const def = ZOMBIE_DEFS[type];
    const edge = Math.floor(rand(0, 4));
    let x = 0, y = 0;
    if (edge === 0) { x = rand(40, W - 40); y = 34; }
    else if (edge === 1) { x = rand(40, W - 40); y = H - 34; }
    else if (edge === 2) { x = 34; y = rand(40, H - 40); }
    else { x = W - 34; y = rand(40, H - 40); }
    const hpScale = type === "boss" ? 1 : 1 + (g.wave - 1) * 0.14;
    const bossHp = 1500 * (1 + g.bossIndex * 0.85);
    const isBoss = type === "boss";
    const bossName = isBoss ? BOSS_NAMES[g.bossIndex % BOSS_NAMES.length] : "";
    const elite = !isBoss && g.wave >= 4 && Math.random() < Math.min(0.17, 0.045 + g.wave * 0.008);
    const eliteHpMul = elite ? 2.3 : 1;
    const hp = (isBoss ? bossHp : def.hp * hpScale) * eliteHpMul * (isBoss ? 1 : g.event.hpMul);
    g.zombies.push({
      id: g.nextId++, type, x, y,
      hp, maxHp: hp,
      speed: def.speed * rand(0.85, 1.15) * (1 + Math.min(0.5, g.wave * 0.012)) * g.event.speedMul * (elite ? 1.13 : 1),
      radius: def.radius * (elite ? 1.13 : 1),
      points: Math.round(def.points * (elite ? 3 : 1)), color: def.color, dark: def.dark,
      bite: Math.round(def.bite * (elite ? 1.5 : 1)),
      angle: 0, wobble: rand(0, Math.PI * 2), biteCd: 0, shootCd: rand(1200, 2200), fuse: -1, spawnT: 0,
      hitFlash: 0, isBoss, bossName, chargeCd: rand(3500, 5500), chargeT: 0, chargeDx: 0, chargeDy: 0,
      spawnedAt50: false, spawnedAt25: false, vx: 0, vy: 0, elite,
    });
  }, []);

  const startWave = useCallback((g: GameState) => {
    g.wave += 1;
    // Evento original de la arena (no en oleadas de boss)
    const isBossWave = g.wave % 5 === 0;
    g.event = g.wave >= 3 && !isBossWave && Math.random() < 0.62
      ? ARENA_EVENTS[Math.floor(Math.random() * ARENA_EVENTS.length)]
      : NO_EVENT;
    g.queue = buildWave(g, g.wave);
    g.spawnInterval = Math.max(320, 1150 - g.wave * 65);
    g.spawnTimer = 0;
    g.phase = "fight";
    g.players.forEach((p) => { if (p.alive) p.shield = g.relicShield; });

    const mode = configRef.current.mode;
    const modeColor = GAME_MODES[mode].color;
    if (g.event.id !== "calma") pushFeed(`Evento de arena: ${g.event.name} · ${g.event.desc}`);

    // ARSENAL: arma aleatoria nueva en cada ronda. SUPERVIVENCIA: siempre la pistola de servicio.
    const rolled: string[] = [];
    g.players.forEach((p) => {
      if (!p.alive) return;
      if (mode === "supervivencia") {
        p.weapon = { ...BASIC_WEAPON, name: "Pistola de servicio", rarity: "comun", tag: "Única" };
        rolled.push(`${p.name}: Pistola de servicio`);
        return;
      }
      if (p.weapon.legendary) { rolled.push(`${p.name} conserva ${p.weapon.name}`); return; }
      p.weapon = rollRoundWeapon(g.wave);
      const rarity = rarityOf(p.weapon);
      rolled.push(`${p.name}: ${p.weapon.name}`);
      addFloater(g, p.x, p.y - 52, `${RARITY_LABEL[rarity].toUpperCase()} · ${p.weapon.name.toUpperCase()}`, RARITY_COLORS[rarity], true);
      burst(g, p.x, p.y, RARITY_COLORS[rarity], 22, 5, 4);
    });
    if (mode === "arsenal" && rolled.length) pushFeed(`Ronda ${g.wave} · armas aleatorias → ${rolled.join(" · ")}`);
    else if (mode === "supervivencia" && g.wave === 1) pushFeed("Modo Supervivencia: solo pistola, sin armas de ronda ni botín de boss. Aguanta oleadas.");

    const isBoss = g.wave % 5 === 0;
    if (isBoss) {
      spawnZombie(g, "boss");
      const boss = g.zombies[g.zombies.length - 1];
      const bossSub = mode === "supervivencia"
        ? `${boss.bossName} ha entrado en la arena. Aquí no suelta armas: seguirás solo con la pistola. Aguanta la oleada ${g.wave}.`
        : `${boss.bossName} ha entrado en la arena. Al derrotarlo, UN jugador se llevará 1 de las 7 armas legendarias.${rolled.length ? ` Armas de ronda → ${rolled.join(" · ")}` : ""}`;
      showBanner(`BOSS · OLEADA ${g.wave}`, bossSub, "#ef4444");
      pushFeed(mode === "supervivencia"
        ? `Oleada ${g.wave}: aparece ${boss.bossName}. Sin botín de armas: solo pistola.`
        : `Oleada ${g.wave}: aparece ${boss.bossName}. Su arma legendaria será solo para quien la recoja.`);
      sfx("wave");
    } else {
      const newTypes: string[] = [];
      (Object.values(ZOMBIE_DEFS) as ZombieDef[]).forEach((d) => { if (d.fromWave === g.wave) newTypes.push(d.label); });
      const weaponLine = mode === "supervivencia"
        ? "Solo pistola de servicio: sin cambios de arma"
        : (rolled.length ? `Arma aleatoria de ronda → ${rolled.join(" · ")}` : "");
      const eventLine = g.event.id !== "calma" ? ` Evento: ${g.event.name} (${g.event.desc})` : "";
      const sub = newTypes.length
        ? `Nuevo tipo de zombi: ${newTypes.join(", ")}. ${weaponLine}${eventLine}`
        : `${g.queue.length} zombis se acercan. ${weaponLine || "Munición ilimitada: ¡no pares de disparar!"}${eventLine}`;
      showBanner(`OLEADA ${g.wave}`, sub, g.event.id !== "calma" ? g.event.color : modeColor);
      pushFeed(`Oleada ${g.wave} iniciada con ${g.queue.length} zombis${mode === "supervivencia" ? " · solo pistola" : ""}.${eventLine}`);
      sfx("wave");
    }
  }, [buildWave, spawnZombie, showBanner, pushFeed, sfx]);

  /* ---------- Efectos ---------- */
  const burst = (g: GameState, x: number, y: number, color: string, n: number, speed = 4, r = 3) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2); const s = rand(0.4, speed);
      g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(14, 40), maxLife: 40, color, r: rand(1.5, r) });
    }
  };
  const addFloater = (g: GameState, x: number, y: number, text: string, color: string, big = false) => {
    g.floaters.push({ x, y, text, color, life: big ? 90 : 55, big });
  };

  /* ============================== BUCLE ============================== */
  useEffect(() => {
    if (phase !== "playing") return;
    let raf = 0; let last = performance.now(); let frame = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const g = gameRef.current; const canvas = canvasRef.current;
      if (!g || !canvas) return;
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      const dtRaw = Math.min(50, now - last); last = now;
      if (pausedRef.current) { draw(ctx, g); return; }
      const dt = dtRaw / 16.666;
      g.time += dtRaw;

      // Ambiente original: ceniza flotante y relámpagos
      g.ambient.forEach((a) => {
        a.y += a.s * 0.35 * dt;
        a.x += Math.sin(g.time * 0.0012 + a.phase) * 0.35 * a.depth * dt;
        if (a.y > H + 8) { a.y = -8; a.x = rand(0, W); }
        if (a.x < -8) a.x = W + 8; if (a.x > W + 8) a.x = -8;
      });
      if (g.time > g.nextLightning) { g.flash = 0.34; g.nextLightning = g.time + rand(9000, 24000); }
      g.flash = Math.max(0, g.flash - dtRaw / 500);
      if (g.relicOffer) {
        g.relicOffer.t += dtRaw;
        if (g.relicOffer.t > 13500) {
          const opts = g.relicOffer.options;
          applyRelic(opts[Math.floor(Math.random() * opts.length)]);
        }
      }

      /* ----- Fases de oleada ----- */
      if (g.phase === "announce") {
        g.phaseT -= dtRaw;
        if (g.phaseT <= 0) startWave(g);
      } else if (g.phase === "intermission") {
        g.phaseT -= dtRaw;
        if (g.phaseT <= 0) startWave(g);
      } else {
        // spawning
        if (g.queue.length > 0) {
          g.spawnTimer -= dtRaw;
          if (g.spawnTimer <= 0) {
            g.spawnTimer = g.spawnInterval * rand(0.6, 1.3);
            const t = g.queue.shift()!; spawnZombie(g, t);
            if (g.queue.length > 0 && Math.random() < 0.3) { const t2 = g.queue.shift()!; spawnZombie(g, t2); }
          }
        }
        if (g.queue.length === 0 && g.zombies.length === 0 && g.players.some((p) => p.alive)) {
          g.phase = "intermission";
          g.players.forEach((p) => { if (p.alive) { p.hp = Math.min(p.maxHp, p.hp + 25); } });
          const available = RELICS.filter((r) => !g.relics.includes(r.id));
          const relicDue = g.wave % 3 === 0 && available.length > 0;
          if (relicDue) {
            const options = shuffle(available).slice(0, 3).map((r) => r.id);
            g.relicOffer = { options, t: 0 };
            g.phaseT = 16000;
            showBanner("ELIGE UNA RELIQUIA", "Pulsa 1 / 2 / 3 (P1) o 7 / 8 / 9 (P2) para elegir. También puedes pulsar las cartas. La reliquia es para todo el equipo.", "#f0abfc");
            pushFeed(`Oleada ${g.wave} superada. La arena ofrece 3 reliquias: elige con 1/2/3 o 7/8/9.`);
          } else {
            g.phaseT = 3800;
            showBanner(`OLEADA ${g.wave} SUPERADA`, "Respiro de 4 segundos · +25 PV para los supervivientes · Siguiente oleada en camino…", "#38bdf8");
            pushFeed(`Oleada ${g.wave} superada. +25 PV para quien siga vivo.`);
          }
          sfx("pickup");
        }
      }
      const keys = keysRef.current;
      const alivePlayers = g.players.filter((p) => p.alive);

      /* ----- Jugadores: movimiento WASD/Flechas + giro de vista con retícula ----- */
      g.players.forEach((p) => {
        if (!p.alive) return;
        p.hitFlash = Math.max(0, p.hitFlash - dt * 0.06);
        p.recoil = Math.max(0, p.recoil - dt * 0.12);
        p.muzzle = Math.max(0, p.muzzle - dt * 0.18);
        p.adrenalineT = Math.max(0, p.adrenalineT - dtRaw);
        if (p.comboT > 0) {
          p.comboT -= dtRaw;
          if (p.comboT <= 0) p.combo = 0;
        }
        const lowHpBoost = g.relicAdrenaline && p.hp / p.maxHp < 0.4;
        const def = PLAYER_DEFS[p.id];
        const solo = g.players.length === 1;
        let mx = 0, my = 0;
        // MOVIMIENTO: W S D A (P1) / flechas (P2)
        if (keys.has(def.keys.up)) my -= 1;
        if (keys.has(def.keys.down)) my += 1;
        if (keys.has(def.keys.left)) mx -= 1;
        if (keys.has(def.keys.right)) mx += 1;
        // joystick táctil para P1
        if (p.id === 0 && touchRef.current.active) { mx = touchRef.current.dx; my = touchRef.current.dy; }
        const len = Math.hypot(mx, my);
        if (len > 0.1) {
          const sp = 3.35 * g.relicSpeedMul * (p.fury ? 1.12 : 1) * (lowHpBoost ? 1.15 : 1);
          p.x += (mx / len) * sp * Math.min(1, len) * dt;
          p.y += (my / len) * sp * Math.min(1, len) * dt;
          p.walkPhase += dt * 0.18;
        }
        p.x = Math.max(28, Math.min(W - 28, p.x));
        p.y = Math.max(28, Math.min(H - 28, p.y));

        // GIRAR EL PERSONAJE / LA VISTA
        // Solitario: ratón.    Dúo: J1 gira con C / V · J2 gira con el ratón.
        const mouseAim = solo || p.id === 1;
        if (mouseAim) {
          if (mouseRef.current.inside) {
            const adx = mouseRef.current.x - p.x, ady = mouseRef.current.y - p.y;
            if (adx * adx + ady * ady > 36) p.angle = Math.atan2(ady, adx);
          } else if (solo) {
            const rot = (keys.has("arrowright") ? 1 : 0) - (keys.has("arrowleft") ? 1 : 0);
            if (rot !== 0) p.angle += rot * 0.072 * dt;
          }
        } else {
          const rot = (keys.has(def.rotR) ? 1 : 0) - (keys.has(def.rotL) ? 1 : 0);
          if (rot !== 0) p.angle += rot * 0.072 * dt;
        }

        // DISPARO: solitario clic izquierdo · dúo: J1 con SHIFT y J2 con clic izquierdo.
        const touchFire = p.id === 0 && touchRef.current.shoot;
        let shooting = false;
        if (solo) shooting = mouseRef.current.down || touchFire;
        else if (p.id === 0) shooting = keys.has("shift") || touchFire;
        else shooting = mouseRef.current.down || mouseRef.current.down2;
        const aimX = p.x + Math.cos(p.angle) * 100;
        const aimY = p.y + Math.sin(p.angle) * 100;
        const fireRateMul = g.event.fireRateMul * g.relicFireMul * (p.adrenalineT > 0 ? 1.6 : 1) * (p.fury ? 1.2 : 1) * (lowHpBoost ? 1.35 : 1);
        if (shooting && g.time - p.lastShot >= p.weapon.rate / fireRateMul) {
          p.lastShot = g.time;
          fireWeapon(g, p, aimX, aimY);
          sfx("shoot", p.weapon.id);
        }
      });

      function fireWeapon(gg: GameState, p: PlayerEnt, aimX: number, aimY: number) {
        const base = Math.atan2(aimY - p.y, aimX - p.x);
        const rarity = rarityOf(p.weapon);
        const critChance = Math.min(0.75, 0.1 + (rarity === "rara" ? 0.05 : rarity === "epica" ? 0.1 : rarity === "legendaria" ? 0.15 : 0) + gg.relicCritBonus);
        for (let i = 0; i < p.weapon.count; i++) {
          const off = p.weapon.count > 1 ? (i - (p.weapon.count - 1) / 2) * (p.weapon.spread * 1.4) : rand(-p.weapon.spread, p.weapon.spread);
          const a = base + off;
          const crit = Math.random() < critChance;
          gg.bullets.push({
            x: p.x + Math.cos(base) * 26, y: p.y + Math.sin(base) * 26,
            vx: Math.cos(a) * p.weapon.speed, vy: Math.sin(a) * p.weapon.speed,
            dmg: p.weapon.dmg * gg.relicDmgMul * (crit ? 2.4 : 1), ownerId: p.id, color: crit ? "#fde047" : p.weapon.color, r: crit ? p.weapon.bulletR + 1 : p.weapon.bulletR,
            piercing: p.weapon.piercing, explosive: p.weapon.explosive, life: weaponLife(p.weapon), hitIds: new Set(), crit,
          });
        }
        // retroceso, fogonazo y casquillo
        p.recoil = 1;
        p.muzzle = 1;
        const mx2 = p.x + Math.cos(base) * 36, my2 = p.y + Math.sin(base) * 36;
        for (let i = 0; i < 4; i++) {
          const a = base + rand(-0.3, 0.3); const s = rand(2, 5);
          gg.particles.push({ x: mx2, y: my2, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(6, 14), maxLife: 14, color: Math.random() < 0.5 ? "#fde68a" : p.weapon.color, r: rand(1.5, 3) });
        }
        const sa = base + Math.PI / 2;
        gg.particles.push({ x: p.x + Math.cos(base) * 14, y: p.y + Math.sin(base) * 14, vx: Math.cos(sa) * rand(2, 3.4) + rand(-0.6, 0.6), vy: Math.sin(sa) * rand(2, 3.4) - 1.2, life: 34, maxLife: 34, color: "#fbbf24", r: 2.4, grav: 0.16 });
      }

      /* ----- Zombis ----- */
      const deadZombies: ZombieEnt[] = [];
      for (const z of g.zombies) {
        z.spawnT = Math.min(1, z.spawnT + dt * 0.04);
        z.hitFlash = Math.max(0, z.hitFlash - dt * 0.08);
        z.wobble += dt * 0.09;
        z.biteCd -= dtRaw; z.shootCd -= dtRaw; z.chargeCd -= dtRaw;
        // objetivo: jugador vivo más cercano
        let target: PlayerEnt | null = null; let td = Infinity;
        for (const p of alivePlayers) { const d = dist2(z.x, z.y, p.x, p.y); if (d < td) { td = d; target = p; } }
        if (!target) continue;
        const dx = target.x - z.x, dy = target.y - z.y;
        const dlen = Math.hypot(dx, dy) || 1;
        z.angle = Math.atan2(dy, dx);

        // Explosivo: mecha
        if (z.type === "exploder") {
          if (dlen < 62 && z.fuse < 0) z.fuse = 38;
          if (z.fuse >= 0) {
            z.fuse -= dt;
            if (z.fuse < 0) {
              explode(g, z.x, z.y, 95, 85, true);
              deadZombies.push(z);
              continue;
            }
          }
        }
        // Boss: embestida
        let speedNow = z.speed;
        if (z.isBoss) {
          if (z.chargeT > 0) { z.chargeT -= dt; speedNow = z.speed * 5.2; }
          else if (z.chargeCd <= 0 && dlen > 140 && dlen < 520) {
            z.chargeT = 42; z.chargeCd = rand(4500, 6500);
            burst(g, z.x, z.y, "#ef4444", 14, 5, 4);
            addFloater(g, z.x, z.y - 60, "¡EMBESTIDA!", "#ef4444", true);
          }
          // invoca secuaces en umbrales
          const frac = z.hp / z.maxHp;
          if (!z.spawnedAt50 && frac < 0.5) { z.spawnedAt50 = true; for (let i = 0; i < 4; i++) spawnZombie(g, Math.random() < 0.5 ? "runner" : "normal"); pushFeed(`${z.bossName} invoca zombis al perder media vida.`); }
          if (!z.spawnedAt25 && frac < 0.25) { z.spawnedAt25 = true; for (let i = 0; i < 5; i++) spawnZombie(g, "exploder"); pushFeed(`${z.bossName} está enfurecido: ¡explosivos en la arena!`); }
        }

        // Escupidor mantiene distancia y dispara ácido
        let mvx = (dx / dlen) * speedNow, mvy = (dy / dlen) * speedNow;
        if (z.type === "spitter") {
          if (dlen < 190) { mvx = -(dx / dlen) * speedNow * 0.7; mvy = -(dy / dlen) * speedNow * 0.7; }
          if (z.shootCd <= 0 && dlen < 400) {
            z.shootCd = rand(1800, 2500);
            g.acids.push({ x: z.x + Math.cos(z.angle) * 20, y: z.y + Math.sin(z.angle) * 20, vx: Math.cos(z.angle) * 4.6, vy: Math.sin(z.angle) * 4.6, life: 110 });
            sfx("acid");
          }
        }
        if (z.isBoss && g.wave >= 10 && z.shootCd <= 0 && dlen < 460) {
          z.shootCd = rand(2400, 3200);
          for (let i = -1; i <= 1; i++) {
            const a = z.angle + i * 0.22;
            g.acids.push({ x: z.x + Math.cos(a) * 40, y: z.y + Math.sin(a) * 40, vx: Math.cos(a) * 4.2, vy: Math.sin(a) * 4.2, life: 120 });
          }
          sfx("acid");
        }
        // knockback residual
        z.x += (mvx + z.vx) * dt; z.y += (mvy + z.vy) * dt;
        z.vx *= 0.86; z.vy *= 0.86;
        z.x = Math.max(26, Math.min(W - 26, z.x)); z.y = Math.max(26, Math.min(H - 26, z.y));

        // Mordisco
        if (dlen < z.radius + target.radius + 4 && z.biteCd <= 0 && z.type !== "exploder") {
          z.biteCd = 620;
          damagePlayer(g, target, z.bite, z);
        }
      }
      // separación entre zombis
      for (let i = 0; i < g.zombies.length; i++) {
        for (let j = i + 1; j < g.zombies.length; j++) {
          const a = g.zombies[i], b = g.zombies[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy; const min = a.radius + b.radius - 4;
          if (d2 > 0.01 && d2 < min * min) {
            const d = Math.sqrt(d2); const push = ((min - d) / d) * 0.5;
            a.x -= dx * push * 0.5; a.y -= dy * push * 0.5;
            b.x += dx * push * 0.5; b.y += dy * push * 0.5;
          }
        }
      }

      function explode(gg: GameState, x: number, y: number, radius: number, dmg: number, hurtsPlayers: boolean) {
        burst(gg, x, y, "#fb923c", 30, 8, 5); burst(gg, x, y, "#ef4444", 18, 6, 4);
        gg.shake = Math.max(gg.shake, 10);
        sfx("explosion");
        for (const z of [...gg.zombies]) {
          if (dist2(x, y, z.x, z.y) < (radius + z.radius) * (radius + z.radius)) damageZombie(gg, z, dmg, -1, x, y, false);
        }
        if (hurtsPlayers) {
          for (const p of gg.players) if (p.alive && dist2(x, y, p.x, p.y) < (radius + p.radius) * (radius + p.radius)) damagePlayer(gg, p, 42, null);
        }
        // retirar muertos marcados por daño de explosión se hace en damageZombie -> deadZombies vía flag hp
      }

      function damagePlayer(gg: GameState, p: PlayerEnt, dmg: number, from: ZombieEnt | null) {
        if (!p.alive) return;
        let incoming = dmg;
        if (p.shield > 0) {
          const absorbed = Math.min(p.shield, incoming);
          p.shield -= absorbed; incoming -= absorbed;
          addFloater(gg, p.x, p.y - 36, `ESCUDO -${Math.round(absorbed)}`, "#fbbf24", false);
          burst(gg, p.x, p.y, "#fbbf24", 5, 3, 3);
        }
        if (incoming > 0) { p.hp -= incoming; p.hitFlash = 1; }
        burst(gg, p.x, p.y, "#ef4444", 5, 3, 3);
        if (incoming >= 15) sfx("hurt");
        if (p.hp <= 0) {
          p.hp = 0; p.alive = false; p.finalScore = p.score; p.deathWave = gg.wave; p.combo = 0; p.comboT = 0;
          burst(gg, p.x, p.y, p.color, 36, 7, 5); burst(gg, p.x, p.y, "#ef4444", 24, 6, 4);
          gg.shake = Math.max(gg.shake, 12);
          sfx("death");
          showBanner(`${p.name.toUpperCase()} ELIMINADO`, `Sin revivir. Su puntuación queda congelada en ${p.score.toLocaleString("es-ES")} pts. La partida continúa sin él/ella.`, "#ef4444");
          pushFeed(`${p.name} ha sido eliminado en la oleada ${gg.wave}. Puntuación final congelada: ${p.score.toLocaleString("es-ES")} pts.`);
          // Detalle original: el superviviente de un dúo entra en FURIA
          const survivors = gg.players.filter((q) => q.alive);
          if (survivors.length === 1 && gg.players.length > 1) {
            const s = survivors[0];
            s.fury = true;
            addFloater(gg, s.x, s.y - 60, "¡FURIA DEL ÚLTIMO!", "#fb7185", true);
            showBanner("FURIA DEL ÚLTIMO SUPERVIVIENTE", `${s.name} se queda solo: +20% cadencia y +12% velocidad hasta el final. Sin revivir.`, "#fb7185");
            pushFeed(`${s.name} queda como único superviviente y entra en FURIA.`);
          }
        }
      }

      function damageZombie(gg: GameState, z: ZombieEnt, dmg: number, ownerId: number, fromX: number, fromY: number, knock = true, crit = false) {
        if (z.hp <= 0) return;
        z.hp -= dmg; z.hitFlash = 1;
        if (crit) {
          addFloater(gg, z.x, z.y - z.radius - 22, `¡CRÍTICO ${Math.round(dmg)}!`, "#fde047", true);
          burst(gg, z.x, z.y, "#fde047", 6, 4.5, 3);
        } else if (dmg >= 120) {
          addFloater(gg, z.x, z.y - z.radius - 18, `-${Math.round(dmg)}`, "#e5e7eb", false);
        }
        if (knock && !z.isBoss) {
          const a = Math.atan2(z.y - fromY, z.x - fromX);
          const kb = z.type === "tank" || z.type === "brute" ? 0.7 : 2.6;
          z.vx += Math.cos(a) * kb; z.vy += Math.sin(a) * kb;
        }
        burst(gg, z.x, z.y, "#84cc16", 3, 3.5, 3);
        if (z.hp <= 0) killZombie(gg, z, ownerId);
      }

      function killZombie(gg: GameState, z: ZombieEnt, ownerId: number) {
        if ((z as any)._dead) return; (z as any)._dead = true;
        burst(gg, z.x, z.y, z.isBoss ? "#ef4444" : "#65a30d", z.isBoss ? 60 : 16, z.isBoss ? 9 : 5, 4);
        gg.stains.push({ x: z.x, y: z.y, r: z.radius * rand(1.1, 1.7), rot: rand(0, 6), alpha: rand(0.25, 0.5) });
        if (gg.stains.length > 130) gg.stains.shift();
        sfx(z.isBoss ? "bossDie" : "zombieDie");
        const owner = gg.players[ownerId];
        // PUNTOS: solo si el autor sigue vivo. Si murió, su marcador está congelado.
        if (owner && owner.alive) {
          owner.kills += 1; gg.totalKills += 1;
          owner.combo += 1; owner.comboT = 3200;
          owner.bestCombo = Math.max(owner.bestCombo, owner.combo);
          const comboMul = 1 + Math.min(2, (owner.combo - 1) * 0.1);
          const gained = Math.round(z.points * comboMul * gg.event.pointsMul * gg.relicPointsMul);
          owner.score += gained;
          if (gg.relicVampire) owner.hp = Math.min(owner.maxHp, owner.hp + 2);
          addFloater(gg, z.x, z.y - z.radius - 8, `+${gained}${owner.combo >= 5 ? ` · x${comboMul.toFixed(1)}` : ""}`, owner.color, z.isBoss || owner.combo >= 10);
          if (z.isBoss) owner.bossesKilled += 1;
          if (owner.combo === 10 || owner.combo === 25 || owner.combo === 50) {
            showBanner(`RACHA DE ${owner.combo}`, `${owner.name} encadena bajas: multiplicador x${comboMul.toFixed(1)} mientras no pase más de 3 segundos entre bajas.`, "#fb923c");
            pushFeed(`${owner.name} consigue una racha de ${owner.combo} bajas (x${comboMul.toFixed(1)}).`);
          }
        } else {
          addFloater(gg, z.x, z.y - z.radius - 8, `+${z.points}`, "#9ca3af", z.isBoss);
        }
        // Suministros: botiquines y adrenalina
        const dropChance = z.elite ? 0.42 : 0.035;
        if (Math.random() < dropChance) {
          gg.supplies.push({ x: z.x + rand(-14, 14), y: z.y + rand(-14, 14), kind: Math.random() < 0.55 ? "med" : "adrenaline", t: 0 });
        }
        if (z.isBoss) {
          gg.supplies.push({ x: z.x + 26, y: z.y, kind: "med", t: 0 });
          gg.supplies.push({ x: z.x - 26, y: z.y, kind: "adrenaline", t: 0 });
        }
        if (z.isBoss) {
          gg.bossIndex += 1; gg.shake = 16;
          if (configRef.current.mode === "supervivencia") {
            // En Supervivencia no hay botín: siempre se juega con la pistola
            showBanner("¡BOSS DERROTADO!", "Modo Supervivencia: no hay botín. Sigues solo con tu pistola. ¡Aguanta la siguiente oleada!", "#f97316");
            pushFeed(`${z.bossName} derrotado por ${owner ? owner.name : "la arena"}. Supervivencia: sin armas nuevas, solo pistola.`);
          } else {
            // SOLO UNA arma legendaria: cae como botín y solo quien la recoja la obtiene
            let wp = gg.weaponPool[gg.weaponPoolIdx % gg.weaponPool.length];
            gg.weaponPoolIdx += 1;
            if (gg.weaponPoolIdx >= gg.weaponPool.length) { gg.weaponPool = shuffle(LEGENDARY_WEAPONS); gg.weaponPoolIdx = 0; }
            gg.pickups.push({ x: z.x, y: z.y, weapon: wp, t: 0 });
            showBanner("¡BOSS DERROTADO!", `Ha soltado ${wp.name}. Solo UN jugador podrá recogerla: ¡el primero en tocarla se la queda!`, "#facc15");
            pushFeed(`${z.bossName} derrotado por ${owner ? owner.name : "la arena"}. Botín: ${wp.name} (solo para 1 jugador).`);
          }
        }
        if (!deadZombies.includes(z)) deadZombies.push(z);
      }

      /* ----- Balas ----- */
      const bulletsToRemove = new Set<BulletEnt>();
      for (const b of g.bullets) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < 8 || b.x > W - 8 || b.y < 8 || b.y > H - 8) {
          if (b.explosive > 0 && b.life <= 0) explode(g, b.x, b.y, b.explosive + 25, b.dmg, false);
          bulletsToRemove.add(b); continue;
        }
        for (const z of g.zombies) {
          if ((z as any)._dead || b.hitIds.has(z.id)) continue;
          if (dist2(b.x, b.y, z.x, z.y) < (z.radius + b.r) * (z.radius + b.r)) {
            b.hitIds.add(z.id);
            if (b.explosive > 0) { explode(g, b.x, b.y, b.explosive + 25, b.dmg, false); bulletsToRemove.add(b); }
            else damageZombie(g, z, b.dmg, b.ownerId, b.x - b.vx, b.y - b.vy);
            if (!b.piercing) bulletsToRemove.add(b);
            break;
          }
        }
      }
      g.bullets = g.bullets.filter((b) => !bulletsToRemove.has(b));

      /* ----- Ácido ----- */
      const acidsLeft: AcidEnt[] = [];
      for (const a of g.acids) {
        a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt;
        let consumed = false;
        if (a.life > 0 && a.x > 10 && a.x < W - 10 && a.y > 10 && a.y < H - 10) {
          for (const p of g.players) {
            if (p.alive && dist2(a.x, a.y, p.x, p.y) < (p.radius + 6) * (p.radius + 6)) { damagePlayer(g, p, 12, null); consumed = true; break; }
          }
          if (!consumed) acidsLeft.push(a);
        }
      }
      g.acids = acidsLeft;

      /* ----- Recoger arma legendaria (solo 1 jugador) ----- */
      const pickupsLeft: PickupEnt[] = [];
      for (const pk of g.pickups) {
        pk.t += dtRaw;
        let picked = false;
        for (const p of g.players) {
          if (p.alive && dist2(pk.x, pk.y, p.x, p.y) < 42 * 42) {
            p.weapon = { ...pk.weapon };
            p.weaponsGot.push(pk.weapon.name);
            burst(g, p.x, p.y, pk.weapon.color, 34, 6, 4);
            addFloater(g, p.x, p.y - 46, pk.weapon.name.toUpperCase(), pk.weapon.color, true);
            sfx("pickup");
            showBanner(`${p.name.toUpperCase()} OBTIENE ${pk.weapon.name.toUpperCase()}`, `Arma legendaria exclusiva. Nadie más podrá tenerla. Munición ilimitada ∞`, pk.weapon.color);
            pushFeed(`${p.name} ha conseguido la única ${pk.weapon.name}. ¡Enhorabuena, crack!`);
            picked = true; break;
          }
        }
        if (!picked && pk.t < 26000) pickupsLeft.push(pk);
        else if (!picked) pushFeed(`La ${pk.weapon.name} se ha desvanecido en la niebla.`);
      }
      g.pickups = pickupsLeft;

      /* ----- Suministros: botiquín y adrenalina ----- */
      const suppliesLeft: SupplyEnt[] = [];
      for (const s of g.supplies) {
        s.t += dtRaw;
        if (s.t > 22000) continue;
        let used = false;
        for (const p of g.players) {
          if (!p.alive || dist2(s.x, s.y, p.x, p.y) >= 40 * 40) continue;
          if (s.kind === "med") {
            if (p.hp >= p.maxHp) continue;
            p.hp = Math.min(p.maxHp, p.hp + 35);
            addFloater(g, p.x, p.y - 46, "+35 PV", "#4ade80", false);
            pushFeed(`${p.name} recoge un botiquín (+35 PV).`);
          } else {
            p.adrenalineT = 8000;
            addFloater(g, p.x, p.y - 46, "ADRENALINA", "#fbbf24", false);
            pushFeed(`${p.name} se inyecta adrenalina: cadencia x1.6 durante 8 s.`);
          }
          burst(g, p.x, p.y, s.kind === "med" ? "#4ade80" : "#fbbf24", 16, 4, 3);
          sfx("pickup");
          used = true; break;
        }
        if (!used) suppliesLeft.push(s);
      }
      g.supplies = suppliesLeft;

      // retirar zombis muertos
      if (deadZombies.length) {
        const deadIds = new Set(deadZombies.map((z) => z.id));
        g.zombies = g.zombies.filter((z) => !deadIds.has(z.id) && z.hp > 0);
      } else {
        g.zombies = g.zombies.filter((z) => z.hp > 0 || !(z as any)._dead ? true : false);
        // limpiar marcados sin duplicar
        g.zombies = g.zombies.filter((z) => !(z as any)._dead);
      }

      /* ----- Partículas / textos ----- */
      g.particles = g.particles.filter((pt) => { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += (pt.grav || 0) * dt; pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt; return pt.life > 0; });
      if (g.particles.length > 700) g.particles.splice(0, g.particles.length - 700);
      g.floaters = g.floaters.filter((f) => { f.y -= dt * 0.7; f.life -= dt; return f.life > 0; });
      g.shake = Math.max(0, g.shake - dt * 0.7);

      /* ----- Fin de partida: todos muertos ----- */
      const anyAlive = g.players.some((p) => p.alive);
      if (!anyAlive && !g.gameOverTriggered) {
        g.gameOverTriggered = true; g.allDeadT = 0;
        showBanner("FIN DE LA PARTIDA", "Todos los jugadores han caído. Guardando puntuaciones en el ranking…", "#ef4444");
      }
      if (g.gameOverTriggered) {
        g.allDeadT += dtRaw;
        if (g.allDeadT > 1800) {
          const finalPlayers: HudPlayer[] = g.players.map((p) => {
            const score = p.alive ? p.score : p.finalScore;
            return {
              id: p.id, name: p.name, color: p.color, hp: p.hp, maxHp: p.maxHp, alive: p.alive,
              score, kills: p.kills, bossesKilled: p.bossesKilled,
              weaponId: p.weapon.id, weaponName: p.weapon.name, weaponLegendary: p.weapon.legendary, weaponRarity: rarityOf(p.weapon), weaponDmg: p.weapon.dmg, weaponRate: p.weapon.rate, weaponTag: p.weapon.tag, weaponsGot: [...p.weaponsGot],
              combo: p.combo, bestCombo: p.bestCombo, shield: p.shield, adrenaline: p.adrenalineT, fury: p.fury,
              title: titleFor({ score, kills: p.kills, bossesKilled: p.bossesKilled }, g.wave, configRef.current.mode, p.bestCombo, p.alive, p.fury),
            };
          }).sort((a, b) => b.score - a.score);
          // Logros originales (guardados en este navegador)
          const ach: string[] = ["primera"];
          if (g.wave >= 5) ach.push("oleada5");
          if (g.wave >= 10) ach.push("oleada10");
          if (g.wave >= 15) ach.push("oleada15");
          if (g.players.some((p) => p.bossesKilled >= 1)) ach.push("boss1");
          if (g.players.some((p) => p.bossesKilled >= 5)) ach.push("boss5");
          if (g.players.some((p) => p.kills >= 100)) ach.push("kills100");
          if (g.players.some((p) => p.bestCombo >= 20)) ach.push("combo20");
          if (g.players.some((p) => p.weaponsGot.length > 0)) ach.push("legendaria");
          if (configRef.current.mode === "supervivencia" && g.wave >= 10) ach.push("supervivencia10");
          if (g.players.some((p) => p.fury)) ach.push("duo");
          unlockAchievements(ach);
          setResults(finalPlayers);
          setPhase("gameover");
          saveScores(finalPlayers);
          return;
        }
      }

      /* ----- HUD (cada ~6 frames) ----- */
      frame++;
      if (frame % 5 === 0) {
        const boss = g.zombies.find((z) => z.isBoss);
        setHud({
          players: g.players.map((p) => ({
            id: p.id, name: p.name, color: p.color, hp: Math.max(0, Math.round(p.hp)), maxHp: p.maxHp, alive: p.alive,
            score: p.alive ? p.score : p.finalScore, kills: p.kills, bossesKilled: p.bossesKilled,
            weaponId: p.weapon.id, weaponName: p.weapon.name, weaponLegendary: p.weapon.legendary, weaponRarity: rarityOf(p.weapon), weaponDmg: p.weapon.dmg, weaponRate: p.weapon.rate, weaponTag: p.weapon.tag, weaponsGot: [...p.weaponsGot],
            angle: Math.round(((p.angle * 180 / Math.PI) + 360) % 360),
            combo: p.combo, bestCombo: p.bestCombo, shield: Math.round(p.shield), adrenaline: Math.ceil(p.adrenalineT / 1000), fury: p.fury,
          })),
          wave: Math.max(1, g.wave), remaining: g.zombies.length + g.queue.length,
          bossName: boss ? boss.bossName : null, bossHp: boss ? Math.max(0, boss.hp) : 0, bossMax: boss ? boss.maxHp : 1,
          intermission: g.phase === "intermission" ? Math.ceil(g.phaseT / 1000) : 0,
          aliveCount: alivePlayers.length,
          pickupWeapon: g.pickups.length ? g.pickups[0].weapon.name : null,
          elapsed: g.time,
          event: g.event,
          relics: [...g.relics],
          relicOptions: g.relicOffer ? g.relicOffer.options.map((id) => { const r = RELICS.find((x) => x.id === id)!; return { id: r.id, name: r.name, desc: r.desc, color: r.color }; }) : null,
          achievements,
        });
      }

      draw(ctx, g);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  /* ============================== DIBUJO CANVAS ============================== */
  function draw(ctx: CanvasRenderingContext2D, g: GameState) {
    ctx.save();
    if (g.shake > 0.2) ctx.translate(rand(-g.shake, g.shake) * 0.5, rand(-g.shake, g.shake) * 0.5);
    // suelo
    const grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 720);
    grad.addColorStop(0, "#22291d"); grad.addColorStop(0.6, "#171d13"); grad.addColorStop(1, "#0c100a");
    ctx.fillStyle = grad; ctx.fillRect(-20, -20, W + 40, H + 40);
    /* ----- RETÍCULA TÁCTICA: cuadrícula de 50px con coordenadas ----- */
    const CELL = 50;
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    for (let c = 0; c <= cols; c++) {
      const x = c * CELL;
      ctx.strokeStyle = c % 4 === 0 ? "rgba(163,230,53,0.23)" : "rgba(163,230,53,0.11)";
      ctx.lineWidth = c % 4 === 0 ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const y = r * CELL;
      ctx.strokeStyle = r % 4 === 0 ? "rgba(163,230,53,0.23)" : "rgba(163,230,53,0.11)";
      ctx.lineWidth = r % 4 === 0 ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // marcas "+" en cada cruce de la retícula
    ctx.strokeStyle = "rgba(190,242,100,0.30)"; ctx.lineWidth = 1;
    for (let c = 0; c <= cols; c++) {
      for (let r = 0; r <= rows; r++) {
        const x = c * CELL, y = r * CELL;
        ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); ctx.stroke();
      }
    }
    // coordenadas A1, B2… en los bordes
    ctx.font = "700 9px Inter, sans-serif"; ctx.fillStyle = "rgba(190,242,100,0.55)"; ctx.textAlign = "center";
    for (let c = 0; c < cols; c++) ctx.fillText(String.fromCharCode(65 + c), c * CELL + CELL / 2, 22);
    ctx.textAlign = "left";
    for (let r = 0; r < rows; r++) ctx.fillText(String(r + 1).padStart(2, "0"), 15, r * CELL + CELL / 2 + 3);
    // grietas decorativas
    ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 2;
    for (const d of g.decor) {
      ctx.beginPath(); ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + Math.cos(d.rot) * d.len * 0.5, d.y + Math.sin(d.rot) * d.len * 0.5);
      ctx.lineTo(d.x + Math.cos(d.rot + 0.7) * d.len, d.y + Math.sin(d.rot + 0.7) * d.len);
      ctx.stroke();
    }
    // círculo central de la arena
    ctx.strokeStyle = "rgba(239,68,68,0.18)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 150, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(163,230,53,0.12)";
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 95, 0, Math.PI * 2); ctx.stroke();
    // ceniza y ascuas flotando (detalle ambiental)
    for (const a of g.ambient) {
      const tw = 0.35 + Math.sin(g.time * 0.003 + a.phase) * 0.25;
      ctx.globalAlpha = tw * a.depth;
      ctx.fillStyle = a.depth > 0.72 ? "#fdba74" : "#d6d3d1";
      ctx.beginPath(); ctx.arc(a.x, a.y, a.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // manchas de sangre/zumo
    for (const s of g.stains) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
      ctx.fillStyle = `rgba(74,110,20,${s.alpha})`;
      ctx.beginPath(); ctx.ellipse(0, 0, s.r, s.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s.r * 0.5, s.r * 0.2, s.r * 0.4, s.r * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // borde
    ctx.strokeStyle = "#3f6212"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.strokeStyle = "rgba(239,68,68,0.55)"; ctx.lineWidth = 2; ctx.strokeRect(9, 9, W - 18, H - 18);
    // rayas de peligro en esquinas
    ctx.fillStyle = "rgba(250,204,21,0.5)";
    for (let i = 0; i < 5; i++) { ctx.fillRect(12 + i * 18, 12, 9, 5); ctx.fillRect(W - 102 + i * 18, H - 17, 9, 5); }

    /* ----- Botín legendario ----- */
    for (const pk of g.pickups) {
      const pulse = 1 + Math.sin(g.time * 0.008) * 0.12;
      const blink = pk.t > 21000 ? (Math.floor(g.time / 180) % 2 === 0 ? 0.35 : 1) : 1;
      ctx.save(); ctx.globalAlpha = blink; ctx.translate(pk.x, pk.y);
      ctx.strokeStyle = pk.weapon.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.beginPath(); ctx.arc(0, 0, 27 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 2.5;
      ctx.strokeRect(-15, -11, 30, 22);
      ctx.beginPath(); ctx.moveTo(-4, -11); ctx.lineTo(-4, 11); ctx.moveTo(7, -11); ctx.lineTo(7, 11); ctx.stroke();
      ctx.fillStyle = pk.weapon.color; ctx.font = "bold 10px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(pk.weapon.name.toUpperCase(), 0, -44);
      ctx.fillStyle = "#fef9c3"; ctx.font = "bold 9px Inter, sans-serif";
      ctx.fillText("1 JUGADOR · RECOGER", 0, 48);
      ctx.restore();
    }

    /* ----- Suministros: botiquín y adrenalina ----- */
    for (const s of g.supplies) {
      const bob = Math.sin(g.time * 0.006 + s.x) * 3;
      const blink = s.t > 17000 ? (Math.floor(g.time / 180) % 2 === 0 ? 0.3 : 1) : 1;
      ctx.save(); ctx.globalAlpha = blink; ctx.translate(s.x, s.y + bob);
      if (s.kind === "med") {
        ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#f8fafc"; ctx.fillRect(-11, -11, 22, 22);
        ctx.fillStyle = "#ef4444"; ctx.fillRect(-7, -2.5, 14, 5); ctx.fillRect(-2.5, -7, 5, 14);
        ctx.fillStyle = "#4ade80"; ctx.font = "bold 9px Inter"; ctx.textAlign = "center"; ctx.fillText("BOTIQUÍN", 0, -27);
      } else {
        ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#fde68a";
        ctx.beginPath(); ctx.moveTo(3, -13); ctx.lineTo(-8, 3); ctx.lineTo(-1, 3); ctx.lineTo(-5, 14); ctx.lineTo(9, -4); ctx.lineTo(2, -4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fbbf24"; ctx.font = "bold 9px Inter"; ctx.textAlign = "center"; ctx.fillText("ADRENALINA", 0, -27);
      }
      ctx.restore();
    }

    /* ----- Conos de visión: giran con Z/X y 1/2 ----- */
    for (const p of g.players) {
      if (!p.alive) continue;
      ctx.save();
      const cone = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 260);
      cone.addColorStop(0, p.color + "38");
      cone.addColorStop(1, p.color + "00");
      ctx.fillStyle = cone;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, 260, p.angle - 0.32, p.angle + 0.32);
      ctx.closePath(); ctx.fill();
      // bordes del ángulo de visión
      ctx.strokeStyle = p.color + "30"; ctx.lineWidth = 1;
      for (const a of [p.angle - 0.32, p.angle + 0.32]) {
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24);
        ctx.lineTo(p.x + Math.cos(a) * 260, p.y + Math.sin(a) * 260); ctx.stroke();
      }
      ctx.restore();
    }

    /* ----- Zombis ----- */
    for (const z of g.zombies) drawZombie(ctx, z, g.time);

    /* ----- Ácido ----- */
    for (const a of g.acids) {
      ctx.fillStyle = "#4ade80";
      ctx.beginPath(); ctx.arc(a.x, a.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(74,222,128,0.4)"; ctx.beginPath(); ctx.arc(a.x, a.y, 10, 0, Math.PI * 2); ctx.fill();
    }

    /* ----- Balas ----- */
    for (const b of g.bullets) {
      ctx.save();
      ctx.strokeStyle = b.color; ctx.fillStyle = b.color;
      ctx.lineWidth = b.r >= 7 ? 4 : 3; ctx.shadowColor = b.color; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* ----- Jugadores ----- */
    for (const p of g.players) drawPlayer(ctx, p, g.time);

    /* ----- RETÍCULAS de mira (una por jugador vivo) ----- */
    const dual = g.players.length > 1;
    for (const p of g.players) {
      if (!p.alive) continue;
      // En solitario y para J2 en dúo la retícula sigue al ratón; J1 la mueve con C / V.
      const useMouse = mouseRef.current.inside && (g.players.length === 1 || p.id === 1);
      drawReticle(
        ctx, p, g.time,
        useMouse ? { x: mouseRef.current.x, y: mouseRef.current.y } : undefined,
        useMouse && dual ? p.id * 11 : 0,
      );
    }

    /* ----- Partículas ----- */
    for (const pt of g.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* ----- Textos flotantes (+pts) ----- */
    for (const f of g.floaters) {
      ctx.save(); ctx.globalAlpha = Math.min(1, f.life / 25);
      ctx.font = f.big ? "900 26px Inter, sans-serif" : "800 16px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // Oscuridad de los eventos (visión alrededor de cada jugador)
    if (g.event.darkness > 0) {
      for (const p of g.players) {
        if (!p.alive) continue;
        const dark = ctx.createRadialGradient(p.x, p.y, 80, p.x, p.y, 520);
        dark.addColorStop(0, "rgba(0,0,0,0)");
        dark.addColorStop(0.55, `rgba(0,0,0,${g.event.darkness * 0.55})`);
        dark.addColorStop(1, `rgba(0,0,0,${g.event.darkness})`);
        ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
      }
    }
    // Relámpago ambiental
    if (g.flash > 0.02) {
      ctx.fillStyle = `rgba(255,255,255,${g.flash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }
    // viñeta
    const vg = ctx.createRadialGradient(W / 2, H / 2, 320, W / 2, H / 2, 760);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawZombie(ctx: CanvasRenderingContext2D, z: ZombieEnt, time: number) {
    ctx.save();
    const spawnScale = 0.4 + z.spawnT * 0.6;
    ctx.translate(z.x, z.y); ctx.scale(spawnScale, spawnScale);
    ctx.globalAlpha = 0.35 + z.spawnT * 0.65;
    // sombra
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath(); ctx.ellipse(3, z.radius * 0.75, z.radius * 0.95, z.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    if (z.elite) {
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.shadowColor = "#facc15"; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, z.radius + 7 + Math.sin(time * 0.009 + z.id) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fef08a";
      for (let i = 0; i < 3; i++) {
        const a = time * 0.002 + i * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.arc(Math.cos(a) * (z.radius + 11), Math.sin(a) * (z.radius + 11), 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // brazos extendidos hacia adelante
    const wob = Math.sin(z.wobble) * z.radius * 0.22;
    ctx.fillStyle = z.dark;
    const armA = z.angle + 0.55, armB = z.angle - 0.55;
    ctx.beginPath(); ctx.arc(Math.cos(armA) * z.radius * 1.05, Math.sin(armA) * z.radius * 1.05 + wob * 0.3, z.radius * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(Math.cos(armB) * z.radius * 1.05, Math.sin(armB) * z.radius * 1.05 - wob * 0.3, z.radius * 0.34, 0, Math.PI * 2); ctx.fill();
    // cuerpo
    const flash = z.hitFlash > 0.4;
    ctx.fillStyle = flash ? "#fef9c3" : z.color;
    ctx.beginPath(); ctx.arc(0, 0, z.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = z.dark;
    ctx.beginPath(); ctx.arc(0, 0, z.radius * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? "#ffffff" : z.color;
    ctx.beginPath(); ctx.arc(-z.radius * 0.12, -z.radius * 0.12, z.radius * 0.62, 0, Math.PI * 2); ctx.fill();

    // rasgos por tipo
    if (z.type === "tank" || z.type === "brute" || z.isBoss) {
      ctx.fillStyle = z.dark;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + z.angle;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * z.radius * 0.95, Math.sin(a) * z.radius * 0.95);
        ctx.lineTo(Math.cos(a) * z.radius * 1.28, Math.sin(a) * z.radius * 1.28);
        ctx.lineTo(Math.cos(a + 0.35) * z.radius * 0.9, Math.sin(a + 0.35) * z.radius * 0.9);
        ctx.closePath(); ctx.fill();
      }
    }
    if (z.type === "spitter") {
      const s = 1 + Math.sin(time * 0.01 + z.id) * 0.18;
      ctx.fillStyle = "#bbf7d0";
      ctx.beginPath(); ctx.arc(Math.cos(z.angle) * z.radius * 0.55, Math.sin(z.angle) * z.radius * 0.55, z.radius * 0.42 * s, 0, Math.PI * 2); ctx.fill();
    }
    if (z.type === "exploder") {
      const blink = z.fuse >= 0 ? (Math.floor(time / 90) % 2 === 0 ? "#ef4444" : "#fef08a") : "#fdba74";
      ctx.fillStyle = blink;
      ctx.beginPath(); ctx.arc(0, 0, z.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7c2d12"; ctx.font = `bold ${z.radius * 0.8}px Inter`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("!", 0, 1);
    }
    if (z.type === "runner") {
      ctx.strokeStyle = z.dark; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-z.radius * 0.3, -z.radius * 0.5); ctx.lineTo(-z.radius * 0.9, -z.radius * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-z.radius * 0.3, z.radius * 0.5); ctx.lineTo(-z.radius * 0.9, z.radius * 0.9); ctx.stroke();
    }
    // ojos
    const ex = Math.cos(z.angle), ey = Math.sin(z.angle);
    const px = -ey, py = ex;
    ctx.fillStyle = "#fef08a";
    ctx.beginPath(); ctx.arc(ex * z.radius * 0.42 + px * z.radius * 0.3, ey * z.radius * 0.42 + py * z.radius * 0.3, Math.max(2.4, z.radius * 0.13), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex * z.radius * 0.42 - px * z.radius * 0.3, ey * z.radius * 0.42 - py * z.radius * 0.3, Math.max(2.4, z.radius * 0.13), 0, Math.PI * 2); ctx.fill();
    // boca
    ctx.fillStyle = "#1a0505";
    ctx.beginPath(); ctx.arc(ex * z.radius * 0.62, ey * z.radius * 0.62, z.radius * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // barra de vida (fuera de la escala de aparición)
    if (z.hp < z.maxHp && !z.isBoss) {
      const wBar = z.radius * 2;
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(z.x - wBar / 2, z.y - z.radius - 14, wBar, 5);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(z.x - wBar / 2, z.y - z.radius - 14, wBar * Math.max(0, z.hp / z.maxHp), 5);
    }
    if (z.isBoss) {
      ctx.save();
      ctx.font = "900 13px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 4;
      ctx.strokeText(z.bossName, z.x, z.y - z.radius - 22);
      ctx.fillStyle = "#fca5a5"; ctx.fillText(z.bossName, z.x, z.y - z.radius - 22);
      ctx.restore();
    } else if (z.elite) {
      ctx.save(); ctx.textAlign = "center";
      ctx.font = "900 11px Inter, sans-serif";
      ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 3;
      ctx.strokeText("ÉLITE · x3", z.x, z.y - z.radius - 22);
      ctx.fillStyle = "#fde047"; ctx.fillText("ÉLITE · x3", z.x, z.y - z.radius - 22);
      ctx.restore();
    }
  }

  /* Retícula de mira: en solitario se coloca donde está el ratón; en dúo orbita con las teclas de giro */
  function drawReticle(ctx: CanvasRenderingContext2D, p: PlayerEnt, time: number, target?: { x: number; y: number }, ringOffset = 0) {
    const R = 126;
    const ca = Math.cos(p.angle), sa = Math.sin(p.angle);
    const rx = Math.max(22, Math.min(W - 22, target ? target.x : p.x + ca * R));
    const ry = Math.max(22, Math.min(H - 22, target ? target.y : p.y + sa * R));
    const pulse = 1 + Math.sin(time * 0.006 + p.id) * 0.05;
    const ring = 15 + ringOffset;
    const arm = 24 + ringOffset;
    const tagY = target && p.id === 1 ? 44 + ringOffset : -30 - ringOffset;
    ctx.save();
    // línea de mira punteada desde el arma hasta la retícula
    ctx.strokeStyle = p.color + "99"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 7]);
    ctx.beginPath(); ctx.moveTo(p.x + ca * 30, p.y + sa * 30); ctx.lineTo(rx, ry); ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(rx, ry); ctx.scale(pulse, pulse);
    ctx.strokeStyle = p.color; ctx.fillStyle = p.color;
    ctx.lineWidth = 2; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
    // círculo y cruz
    ctx.beginPath(); ctx.arc(0, 0, ring, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-arm, 0); ctx.lineTo(-9, 0); ctx.moveTo(9, 0); ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm); ctx.lineTo(0, -9); ctx.moveTo(0, 9); ctx.lineTo(0, arm);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, Math.PI * 2); ctx.fill();
    // esquinas orientadas según el ángulo de visión
    ctx.rotate(p.angle);
    ctx.strokeStyle = "#fef08a"; ctx.lineWidth = 1.6; ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(20, -22); ctx.lineTo(22, -22); ctx.lineTo(22, -10);
    ctx.moveTo(20, 22); ctx.lineTo(22, 22); ctx.lineTo(22, 10);
    ctx.stroke();
    ctx.rotate(-p.angle);
    ctx.shadowBlur = 0;
    ctx.font = "900 10px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.9)"; ctx.lineWidth = 3;
    const tag = `P${p.id + 1} · ${Math.round(((p.angle * 180 / Math.PI) + 360) % 360)}°`;
    ctx.strokeText(tag, 0, tagY); ctx.fillStyle = p.color; ctx.fillText(tag, 0, tagY);
    ctx.restore();
  }

  function drawPlayer(ctx: CanvasRenderingContext2D, p: PlayerEnt, time: number) {
    ctx.save(); ctx.translate(p.x, p.y);
    if (!p.alive) {
      // lápida / fantasma
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#57534e";
      ctx.beginPath(); ctx.roundRect(-13, -16, 26, 34, 10); ctx.fill();
      ctx.fillStyle = "#292524"; ctx.font = "bold 13px Inter"; ctx.textAlign = "center";
      ctx.fillText("RIP", 0, 2);
      ctx.strokeStyle = "#a8a29e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(8, 6); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = "700 10px Inter"; ctx.textAlign = "center";
      ctx.fillStyle = "#a8a29e"; ctx.fillText(p.name, 0, -24);
      ctx.restore(); return;
    }
    // sombra
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath(); ctx.ellipse(3, 14, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    // anillo de color
    ctx.strokeStyle = p.color; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(time * 0.005 + p.id) * 1.5, 0, Math.PI * 2); ctx.stroke();
    if (p.shield > 0) {
      ctx.strokeStyle = "rgba(251,191,36,0.85)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 27 + Math.sin(time * 0.007) * 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(251,191,36,0.08)";
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    }
    if (p.fury) {
      ctx.strokeStyle = `rgba(251,113,133,${0.6 + Math.sin(time * 0.012) * 0.3})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 32 + Math.sin(time * 0.01) * 3, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(244,63,94,0.10)";
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
    }
    if (p.adrenalineT > 0) {
      ctx.fillStyle = "#fbbf24";
      for (let i = 0; i < 3; i++) {
        const a = time * 0.006 + i * (Math.PI * 2 / 3);
        ctx.beginPath(); ctx.arc(Math.cos(a) * 30, Math.sin(a) * 30, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // arma con retroceso y fogonazo
    ctx.save(); ctx.rotate(p.angle);
    ctx.translate(-p.recoil * 5, 0);
    ctx.fillStyle = "#111827";
    ctx.fillRect(8, -3.5, 30, 7);
    ctx.fillStyle = p.weapon.color; ctx.fillRect(30, -2.5, 9, 5);
    if (p.muzzle > 0.05) {
      ctx.globalAlpha = p.muzzle;
      ctx.fillStyle = RARITY_COLORS[rarityOf(p.weapon)];
      ctx.shadowColor = p.weapon.color; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(42, 0, 7 + p.muzzle * 5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }
    ctx.restore();
    // cuerpo
    const flash = p.hitFlash > 0.4;
    ctx.fillStyle = flash ? "#ffffff" : p.color;
    ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.dark;
    ctx.beginPath(); ctx.arc(0, 0, p.radius * 0.66, 0, Math.PI * 2); ctx.fill();
    // visor / cara según dirección
    const ex = Math.cos(p.angle), ey = Math.sin(p.angle);
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(ex * 7, ey * 7, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(ex * 7 - 3, ey * 7 - 3, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // nombre + vida
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.font = "800 11px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 3.5;
    ctx.strokeText(p.name, 0, -30);
    ctx.fillStyle = p.color; ctx.fillText(p.name, 0, -30);
    const bw = 40;
    ctx.fillStyle = "rgba(0,0,0,0.65)"; ctx.fillRect(-bw / 2, -26, bw, 5);
    const frac = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = frac > 0.5 ? "#4ade80" : frac > 0.25 ? "#facc15" : "#ef4444";
    ctx.fillRect(-bw / 2, -26, bw * frac, 5);
    ctx.restore();
  }

  /* ============================== TECLADO / RATÓN ============================== */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      keysRef.current.add(k);
      if (k === "escape" || k === "p") { if (phase === "playing") setPaused((v) => !v); }
      if (phase === "playing") {
        const g = gameRef.current;
        if (g?.relicOffer) {
          const low = ["1", "2", "3"].indexOf(k);
          const high = ["7", "8", "9"].indexOf(k);
          const idx = low >= 0 ? low : high;
          if (idx >= 0 && g.relicOffer.options[idx]) applyRelic(g.relicOffer.options[idx]);
        }
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key.toLowerCase());
    const blur = () => { keysRef.current.clear(); mouseRef.current.down = false; mouseRef.current.down2 = false; mouseRef.current.inside = false; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, [phase]);

  const canvasPoint = (e: React.PointerEvent) => {
    const c = canvasRef.current; if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  /* ============================== INTRO ============================== */
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => {
    if (phase !== "intro") return;
    const t = setTimeout(() => { setPhase("lobby"); setIntroDone(true); }, 6200);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "intro") {
    return (
      <div className="fixed inset-0 z-50 overflow-hidden bg-black select-none">
        <img src="/images/intro-arena.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-black" />
        <div className="animate-lightning absolute inset-0 bg-white/80 mix-blend-screen" />
        {/* niebla */}
        <div className="animate-fog absolute -bottom-10 left-0 h-56 w-[140%] rounded-full bg-lime-100/15 blur-3xl" />
        <div className="animate-fog2 absolute bottom-24 left-0 h-40 w-[140%] rounded-full bg-white/10 blur-3xl" />
        {/* zombis que emergen */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-around px-4">
          {[0, 1, 2, 3].map((i) => (
            <svg key={i} viewBox="0 0 120 160" className={`zombie-rise zombie-rise-${i + 1} h-[26vh] w-auto text-black drop-shadow-[0_0_18px_rgba(163,230,53,0.35)]`} fill="currentColor" aria-hidden>
              <circle cx="60" cy="38" r="26" />
              <path d="M25 160 L35 70 Q60 55 85 70 L95 160 Z" />
              <path d="M38 78 L8 55 L16 42 L48 62 Z" />
              <path d="M82 78 L112 55 L104 42 L72 62 Z" />
              <circle cx="50" cy="36" r="4" fill="#bef264" />
              <circle cx="70" cy="36" r="4" fill="#bef264" />
              <ellipse cx="60" cy="50" rx="7" ry="5" fill="#000" />
            </svg>
          ))}
        </div>
        <button onClick={() => { ensureAudio(); setPhase("lobby"); setIntroDone(true); }} className="absolute right-4 top-4 z-20 flex items-center gap-1.5 rounded-full border border-white/25 bg-black/60 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-black/80">
          Saltar intro <ChevronRight size={16} />
        </button>
        <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <p className="animate-blood mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.35em] text-red-400 sm:text-sm">
            <Ghost size={16} /> La arena ha despertado
          </p>
          <h1 className="animate-title font-display leading-[0.85]">
            <span className="block text-[19vw] text-lime-400 drop-shadow-[0_6px_0_#365314,0_0_45px_rgba(163,230,53,0.45)] sm:text-[9rem]">ZOMBIE</span>
            <span className="block text-[19vw] text-red-500 drop-shadow-[0_6px_0_#450a0a,0_0_45px_rgba(239,68,68,0.5)] sm:text-[9rem]">ARENA</span>
          </h1>
          <p className="animate-blood mt-5 max-w-xl text-sm font-medium text-lime-50/90 sm:text-base" style={{ animationDelay: "1.4s" }}>
            <span className="font-bold text-lime-300">ARSENAL</span> 1 o 2 jugadores con armas aleatorias · <span className="font-bold text-orange-300">SUPERVIVENCIA</span> solo pistola en solitario · Bosses cada 5 oleadas · <span className="font-bold text-yellow-300">7 armas legendarias</span> en Arsenal
          </p>
          <div className="mt-8 w-full max-w-sm">
            <div className="h-2 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gradient-to-r from-lime-500 via-lime-300 to-red-500" style={{ animation: "progressLoad 5.6s linear both" }} />
            </div>
            <p className="animate-flicker mt-3 text-xs font-semibold uppercase tracking-widest text-white/70">Los zombis emergen de la niebla…</p>
          </div>
          <button onClick={() => { ensureAudio(); setPhase("lobby"); setIntroDone(true); }} className="animate-floaty mt-8 flex items-center gap-2 rounded-2xl bg-red-600 px-8 py-4 font-display text-2xl tracking-wider text-white shadow-[0_10px_35px_rgba(220,38,38,0.55)] transition hover:bg-red-500">
            <Play size={24} /> ENTRAR A LA ARENA
          </button>
        </div>
      </div>
    );
  }

  /* ============================== RENDER PRINCIPAL ============================== */
  const winner = results[0];
  return (
    <main className="min-h-screen bg-[#070907] bg-[radial-gradient(ellipse_at_top,rgba(63,98,18,0.25),transparent_55%)] px-3 py-5 sm:px-6">
      <div className="mx-auto max-w-7xl">
        {/* Cabecera */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime-500 font-display text-2xl text-black shadow-[0_0_25px_rgba(163,230,53,0.5)]">ZA</div>
            <div>
              <h1 className="font-display text-3xl leading-none tracking-wide">ZOMBIE <span className="text-red-500">ARENA</span></h1>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-lime-300/80">Competición de oleadas · Récords guardados</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {stats && (
              <div className="hidden items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-center md:flex">
                <div><p className="text-[10px] uppercase tracking-wider text-white/50">Récord</p><p className="font-display text-xl text-yellow-300">{Number(stats.bestScore || 0).toLocaleString("es-ES")}</p></div>
                <div className="h-8 w-px bg-white/10" />
                <div><p className="text-[10px] uppercase tracking-wider text-white/50">Mejor oleada</p><p className="font-display text-xl text-lime-300">{stats.bestWave || 0}</p></div>
                <div className="h-8 w-px bg-white/10" />
                <div><p className="text-[10px] uppercase tracking-wider text-white/50">Bajas totales</p><p className="font-display text-xl text-red-400">{Number(stats.totalKills || 0).toLocaleString("es-ES")}</p></div>
              </div>
            )}
            <button onClick={() => { setPhase("intro"); setIntroDone(false); }} className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-semibold hover:bg-white/10">
              <Eye size={16} /> Ver intro
            </button>
          </div>
        </header>

        {phase === "lobby" && (
          <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
            {/* ---------- LOBBY ---------- */}
            <section className="overflow-hidden rounded-3xl border border-lime-500/20 bg-[#0d120b] shadow-[0_25px_70px_rgba(0,0,0,0.6)]">
              <div className="relative">
                <img src="/images/intro-arena.jpg" alt="Arena zombi" className="h-44 w-full object-cover opacity-60 sm:h-52" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d120b] via-transparent to-black/40" />
                <div className="absolute bottom-3 left-5 right-5">
                  <h2 className="font-display text-4xl leading-none sm:text-5xl">ELIGE TU MODO</h2>
                  <p className="mt-1 max-w-lg text-sm text-white/75">Dos formas de jugar en solitario: <b>Arsenal</b>, con armas aleatorias en cada ronda, o <b>Supervivencia</b>, solo con la pistola y a aguantar oleadas. Cada modo tiene su propio ranking.</p>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {/* Modos de juego */}
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-lime-300"><Swords size={15} /> Modo de juego</p>
                <div className="mb-5 grid grid-cols-2 gap-2.5">
                  <button onClick={() => selectGameMode("arsenal")} className={`rounded-2xl border p-4 text-left transition ${gameMode === "arsenal" ? "border-lime-400 bg-lime-400/15 shadow-[0_0_18px_rgba(163,230,53,0.25)]" : "border-white/10 bg-white/5 hover:bg-white/10"}`}>
                    <p className="flex items-center gap-2 font-display text-2xl tracking-wide" style={{ color: GAME_MODES.arsenal.color }}><Swords size={20} /> ARSENAL</p>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-lime-200/80">Varias armas · 1 o 2 jugadores</p>
                    <p className="mt-2 text-xs leading-snug text-white/55">{GAME_MODES.arsenal.desc}</p>
                  </button>
                  <button onClick={() => selectGameMode("supervivencia")} className={`rounded-2xl border p-4 text-left transition ${gameMode === "supervivencia" ? "border-orange-400 bg-orange-400/15 shadow-[0_0_18px_rgba(249,115,22,0.25)]" : "border-white/10 bg-white/5 hover:bg-white/10"}`}>
                    <p className="flex items-center gap-2 font-display text-2xl tracking-wide" style={{ color: GAME_MODES.supervivencia.color }}><Shield size={20} /> SUPERVIVENCIA</p>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-orange-200/80">Solo pistola · Aguantar oleadas</p>
                  <p className="mt-2 text-xs leading-snug text-white/55">{GAME_MODES.supervivencia.desc}</p>
                </button>
              </div>

              {/* Detalles originales del juego */}
              <div className="mb-5 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-300/[0.05] p-4">
                <p className="flex items-center gap-2 font-display text-2xl tracking-wide text-fuchsia-200"><Sparkles size={18} /> DETALLES ORIGINALES</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-3">
                  {[
                    { t: "Racha de bajas", d: "Encadena bajas en menos de 3 s y multiplica los puntos hasta x3." },
                    { t: "Eventos de arena", d: "Ceniza, Frenesí, Piel de acero, Munición bendita y Noche sin luna cambian cada oleada." },
                    { t: "Reliquias de equipo", d: "Cada 3 oleadas eliges 1 de 3 reliquias permanentes para todos." },
                    { t: "Zombis élite", d: "Aparecen desde la oleada 4, brillan en dorado y dan x3 puntos y suministros." },
                    { t: "Botiquines y adrenalina", d: "Recoge cruces verdes para curarte y rayos dorados para disparar más rápido." },
                    { t: "Furia del último", d: "Si tu compañero cae, el superviviente gana cadencia y velocidad." },
                  ].map((x) => (
                    <div key={x.t} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                      <p className="font-black text-fuchsia-100">{x.t}</p>
                      <p className="mt-0.5 leading-snug text-white/55">{x.d}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/45">Logros {achievements.length}/{ACHIEVEMENTS.length}</span>
                  {ACHIEVEMENTS.map((a) => {
                    const unlocked = achievements.includes(a.id);
                    return <span key={a.id} title={a.desc} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${unlocked ? "bg-yellow-300/20 text-yellow-200" : "bg-white/5 text-white/30"}`}>{unlocked ? "★" : "☆"} {a.name}</span>;
                  })}
                </div>
              </div>

              {/* Número de jugadores: solo Arsenal permite 2 */}
              {gameMode === "arsenal" && (
                <div className="mb-5">
                  <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-lime-300"><Users size={15} /> ¿Cuántos jugadores en Arsenal?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2].map((n) => (
                      <button key={n} onClick={() => choosePlayers(n)} className={`rounded-2xl border px-3 py-3 text-center transition ${playerCount === n ? "border-lime-400 bg-lime-400/15 text-lime-200 shadow-[0_0_18px_rgba(163,230,53,0.25)]" : "border-white/10 bg-white/5 text-white/60 hover:bg-white/10"}`}>
                        <span className="flex items-center justify-center gap-1 font-display text-2xl">{n === 1 ? <User size={20} /> : <Users size={20} />}{n}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider">{n === 1 ? "Solitario" : "Dúo · mismo teclado"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

                {/* Nombres de los jugadores */}
                <div className={`grid gap-3 ${playerCount === 2 ? "sm:grid-cols-2" : ""}`}>
                  {PLAYER_DEFS.slice(0, playerCount).map((def, i) => (
                    <label key={i} className="rounded-2xl border bg-white/[0.04] p-4" style={{ borderColor: def.color + "55" }}>
                      <span className="mb-2 flex items-center gap-2">
                        <span className="h-4 w-4 rounded-full border-2 border-black/40" style={{ background: def.color }} />
                        <span className="font-display text-lg tracking-wide" style={{ color: def.color }}>{def.label} · {GAME_MODES[gameMode].label}</span>
                      </span>
                      <span className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-white/55"><Keyboard size={12} className="shrink-0" /> {controlsText(i, playerCount)}</span>
                      <input
                        value={names[i]} maxLength={24}
                        onChange={(e) => setNames((prev) => prev.map((n, j) => (j === i ? e.target.value : n)))}
                        placeholder={`Nombre del ${def.label.toLowerCase()}`}
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-lg font-bold text-white outline-none placeholder:text-white/30 focus:border-lime-400"
                      />
                      <span className="mt-2 block text-[11px] text-white/45">
                        {gameMode === "arsenal"
                          ? <><b className="text-white/70">Arma aleatoria nueva en cada ronda</b> · Munición ∞ · 100 PV</>
                          : <><b className="text-orange-200">Solo pistola de servicio</b> · Munición ∞ · Sin armas de boss · Aguanta oleadas</>}
                      </span>
                    </label>
                  ))}
                </div>

                {/* Controles fijos del dúo */}
                {playerCount === 2 && (
                  <div className="mt-5 rounded-2xl border border-sky-400/35 bg-sky-400/[0.06] p-4">
                    <p className="flex items-center gap-2 font-display text-2xl tracking-wide text-sky-300"><Keyboard size={20} /> CONTROLES DEL DÚO</p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-sky-400/40 bg-black/30 p-3">
                        <p className="font-black text-sky-200">JUGADOR 1 · TECLADO</p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="W" /><KeyCap text="A" /><KeyCap text="S" /><KeyCap text="D" /><span>moverse</span></p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="C" /><KeyCap text="V" /><span>girar el personaje</span></p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="SHIFT" /><span>disparar ∞</span></p>
                      </div>
                      <div className="rounded-xl border border-red-400/40 bg-black/30 p-3">
                        <p className="font-black text-red-200">JUGADOR 2 · FLECHAS + RATÓN</p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="↑" /><KeyCap text="←" /><KeyCap text="↓" /><KeyCap text="→" /><span>moverse</span></p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="RATÓN" /><span>girar y apuntar</span></p>
                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/70"><KeyCap text="CLIC IZQ." /><span>disparar ∞</span></p>
                      </div>
                    </div>
                    <p className="mt-3 rounded-xl border border-yellow-300/25 bg-yellow-300/5 p-3 text-xs leading-relaxed text-yellow-100/80">
                      <b>Cómo funciona:</b> los dos jugadores comparten el puntero del ratón, así que <b>el ratón pertenece al jugador 2</b> para girar y disparar. El jugador 1 gira el personaje con <b>C</b> y <b>V</b> y dispara con <b>SHIFT</b>. Cada uno se mueve con su propio teclado.
                    </p>
                  </div>
                )}

                <button onClick={startGame} className="group mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-red-600 py-4 font-display text-3xl tracking-wider text-white shadow-[0_12px_35px_rgba(220,38,38,0.45)] transition hover:bg-red-500 active:scale-[0.99]">
                  <Play size={28} className="transition group-hover:scale-125" /> COMENZAR LA PARTIDA
                </button>

                {/* Reglas */}
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    { icon: <Skull size={18} className="text-red-400" />, t: "Muerte permanente", d: "Sin revivir. Al caer, tu puntuación se congela y miras cómo tus rivales siguen sumando." },
                    { icon: <Crown size={18} className="text-yellow-300" />, t: "Bosses cada 5 oleadas", d: "En Arsenal, al derrotar al boss cae 1 de las 7 armas legendarias. En Supervivencia no hay botín: solo pistola." },
                    { icon: <Crosshair size={18} className="text-lime-300" />, t: "Munición ilimitada ∞", d: "Nunca te quedarás sin balas. Dispara sin parar, cada zombi muerto suma puntos a quien lo remate." },
                    { icon: <Trophy size={18} className="text-amber-300" />, t: "Récords por modo", d: "Arsenal y Supervivencia tienen clasificaciones separadas. Al acabar, tu puntuación se guarda con tu nombre en el ranking del modo." },
                    { icon: <RefreshCw size={18} className="text-lime-300" />, t: "Armas mejoradas y aleatorias", d: "12 armas base, rarezas Común/Rara/Épica, críticos y estadísticas que escalan con la ronda. Cada jugador recibe una al azar en cada oleada." },
                    { icon: <Crown size={18} className="text-yellow-300" />, t: "Las legendarias se conservan", d: "Las 7 armas legendarias solo salen de los bosses y son para un único jugador: quien la tiene la guarda toda la partida." },
                  ].map((r, i) => (
                    <div key={i} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                      <div className="mt-0.5 shrink-0">{r.icon}</div>
                      <div><p className="font-bold">{r.t}</p><p className="text-sm leading-snug text-white/60">{r.d}</p></div>
                    </div>
                  ))}
                </div>

                {/* Bestiario */}
                <h3 className="mt-7 mb-3 flex items-center gap-2 font-display text-2xl tracking-wide"><Ghost size={20} className="text-lime-300" /> BESTIARIO — NUEVOS ZOMBIS POR OLEADA</h3>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {(Object.values(ZOMBIE_DEFS) as ZombieDef[]).map((z) => (
                    <div key={z.id} className="rounded-2xl border border-white/10 bg-black/40 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="relative flex h-9 w-9 items-center justify-center rounded-full" style={{ background: z.color }}>
                          <span className="h-4 w-4 rounded-full" style={{ background: z.dark }} />
                          <span className="absolute left-[9px] top-[11px] h-1.5 w-1.5 rounded-full bg-yellow-200" />
                          <span className="absolute right-[9px] top-[11px] h-1.5 w-1.5 rounded-full bg-yellow-200" />
                        </span>
                        <div>
                          <p className="text-sm font-extrabold leading-tight">{z.label}</p>
                          <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">Oleada {z.fromWave}+</p>
                        </div>
                      </div>
                      <p className="text-xs leading-snug text-white/55">{z.desc}</p>
                      <p className="mt-2 text-sm font-black" style={{ color: z.color }}>+{z.points.toLocaleString("es-ES")} pts</p>
                    </div>
                  ))}
                </div>

                {/* Arsenal */}
                <div className="mt-6 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-display text-2xl tracking-wide"><Sparkles size={20} className="text-yellow-300" /> LAS 7 ARMAS LEGENDARIAS <span className="hidden text-sm text-white/40 sm:inline">(solo de bosses)</span></h3>
                  <button onClick={() => setShowLegend((v) => !v)} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold hover:bg-white/10">{showLegend ? "Ocultar" : "Ver detalles"}</button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {LEGENDARY_WEAPONS.map((wp, idx) => (
                    <div key={wp.id} className={`rounded-2xl border p-3.5 ${showLegend ? "" : ""}`} style={{ borderColor: wp.color + "44", background: wp.color + "0d" }}>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: wp.color + "2b", color: wp.color }}><WeaponIcon id={wp.id} size={20} /></span>
                        <div className="min-w-0">
                          <p className="truncate font-extrabold" style={{ color: wp.color }}>{idx + 1}. {wp.name}</p>
                          <p className="text-xs text-white/55">{wp.desc}</p>
                        </div>
                      </div>
                      {showLegend && (
                        <div className="mt-3 space-y-1.5 text-[11px] font-semibold text-white/60">
                          <StatBar label="Daño" value={Math.min(100, wp.dmg * (wp.count > 1 ? wp.count : 1) / 2.4)} color={wp.color} />
                          <StatBar label="Cadencia" value={Math.min(100, 900 / wp.rate)} color={wp.color} />
                          <p className="pt-1">
                            {wp.count > 1 ? `${wp.count} proyectiles · ` : ""}{wp.piercing ? "Perfora zombis · " : ""}{wp.explosive ? `Explosión ${wp.explosive} · ` : ""}<span className="text-yellow-300">Munición ∞</span>
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-4 rounded-xl border border-yellow-300/25 bg-yellow-300/5 p-3 text-xs leading-relaxed text-yellow-100/80">
                  <b>Cómo conseguirlas:</b> derrota al boss de la oleada 5, 10, 15… Al morir suelta UNA caja con un arma al azar. Solo el primer jugador que la toque se la queda — los demás seguirán con el arma aleatoria que les toque cada ronda. Quien tiene una legendaria la conserva. ¡Sé el más rápido!
                </p>

                {/* Catálogo de armas mejoradas de ronda */}
                <h3 className="mt-7 mb-3 flex items-center gap-2 font-display text-2xl tracking-wide"><Swords size={20} className="text-lime-300" /> 12 ARMAS DE RONDA <span className="text-sm font-normal text-white/40">(mejoran en cada oleada)</span></h3>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {ROUND_WEAPONS.map((w) => (
                    <div key={w.id} className="rounded-2xl border border-white/10 bg-black/40 p-3">
                      <p className="flex items-center gap-2 text-sm font-extrabold"><span style={{ color: w.color }}><WeaponIcon id={w.id} size={15} /></span> {w.name}</p>
                      <p className="mt-1 text-[11px] leading-snug text-white/50">{w.desc}</p>
                      <p className="mt-2 text-[10px] font-bold text-white/45">{w.dmg} daño · {(1000 / w.rate).toFixed(1)}/s{w.count > 1 ? ` · x${w.count}` : ""}{w.piercing ? " · perfora" : ""}{w.explosive ? ` · explosión ${w.explosive}` : ""}</p>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-white/45">Cada ronda genera una versión aleatoria: <b className="text-gray-300">Común</b>, <b className="text-blue-300">Rara</b> o <b className="text-purple-300">Épica</b>, con daño, cadencia y dispersión distintos. Los críticos hacen x2.4 de daño y las armas escalan con la ronda para seguir el ritmo de la horda.</p>
              </div>
            </section>

            {/* ---------- HALL DE LA FAMA ---------- */}
            <aside className="h-fit overflow-hidden rounded-3xl border border-amber-300/25 bg-[#12100a] shadow-[0_25px_70px_rgba(0,0,0,0.6)] lg:sticky lg:top-5">
              <div className="flex items-center justify-between border-b border-amber-300/15 bg-amber-300/5 px-5 py-4">
                <h2 className="flex items-center gap-2 font-display text-2xl tracking-wide text-amber-300"><Trophy size={22} /> HALL DE LA FAMA</h2>
                <button onClick={loadScores} className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold hover:bg-white/10"><RefreshCw size={13} className={loadingScores ? "animate-spin" : ""} /> Actualizar</button>
              </div>
              <div className="grid grid-cols-2 gap-1 border-b border-white/10 p-2">
                <button onClick={() => selectGameMode("arsenal")} className={`rounded-xl px-2 py-2 text-xs font-black transition ${gameMode === "arsenal" ? "bg-lime-400/20 text-lime-300" : "text-white/50 hover:bg-white/5"}`}>ARSENAL</button>
                <button onClick={() => selectGameMode("supervivencia")} className={`rounded-xl px-2 py-2 text-xs font-black transition ${gameMode === "supervivencia" ? "bg-orange-400/20 text-orange-300" : "text-white/50 hover:bg-white/5"}`}>SUPERVIVENCIA</button>
              </div>
              <div className="px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-widest text-white/45">Ranking: {GAME_MODES[gameMode].label}</div>
              <div className="max-h-[620px] overflow-y-auto p-3">
                {scores.length === 0 && !loadingScores && (
                  <div className="px-4 py-10 text-center">
                    <Medal size={40} className="mx-auto text-amber-300/40" />
                    <p className="mt-3 font-bold">Aún no hay récords</p>
                    <p className="text-sm text-white/50">Sé el primer jugador en grabar su nombre en la arena.</p>
                  </div>
                )}
                {scores.map((s, i) => (
                  <div key={s.id} className={`mb-2 flex items-center gap-3 rounded-2xl border p-3 ${i === 0 ? "border-amber-300/50 bg-amber-300/10" : "border-white/10 bg-white/[0.03]"}`}>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-lg ${i === 0 ? "bg-amber-300 text-black" : i === 1 ? "bg-slate-300 text-black" : i === 2 ? "bg-amber-700 text-white" : "bg-white/10 text-white/70"}`}>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate font-extrabold">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color || "#a3e635" }} />{s.playerName}
                        {i === 0 && <Crown size={14} className="shrink-0 text-amber-300" />}
                      </p>
                      <p className="truncate text-[11px] font-bold text-amber-200/80">{s.title || "Caído con Honor"}</p>
                      <p className="truncate text-[11px] text-white/50">Oleada {s.waveReached} · {s.zombiesKilled} bajas{s.bossesKilled ? ` · ${s.bossesKilled} boss${s.bossesKilled > 1 ? "es" : ""}` : ""}{s.bestCombo ? ` · Racha ${s.bestCombo}` : ""}{s.weaponObtained ? ` · ${s.weaponObtained}` : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className={`font-display text-2xl leading-none ${i === 0 ? "text-amber-300" : "text-lime-300"}`}>{Number(s.score).toLocaleString("es-ES")}</p>
                      <p className="text-[10px] text-white/40">{new Date(s.createdAt).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/10 px-5 py-3 text-[11px] leading-relaxed text-white/45">
                Los récords se guardan automáticamente al terminar cada partida, con el nombre de cada jugador. Gana quien más puntos acumule antes de caer… porque al caer, tu marcador se congela.
              </div>
            </aside>
          </div>
        )}

        {/* ============================== PARTIDA ============================== */}
        {(phase === "playing" || phase === "gameover") && (
          <section>
            {/* HUD superior */}
            <div className="mb-3 flex flex-wrap items-center gap-2.5">
              <button onClick={() => { setPhase("lobby"); loadScores(); }} className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-bold hover:bg-white/10"><Home size={16} /> Lobby</button>
              <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-1.5 text-center">
                <p className="text-[9px] font-bold uppercase tracking-widest text-lime-300/80">Oleada</p>
                <p className="font-display text-2xl leading-none text-lime-300">{hud?.wave ?? 1}</p>
              </div>
              <div className="rounded-xl border px-4 py-1.5 text-center" style={{ borderColor: GAME_MODES[configRef.current.mode].color + "55", background: GAME_MODES[configRef.current.mode].color + "14" }}>
                <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: GAME_MODES[configRef.current.mode].color }}>{GAME_MODES[configRef.current.mode].label}</p>
                <p className="font-display text-2xl leading-none" style={{ color: GAME_MODES[configRef.current.mode].color }}>{configRef.current.mode === "supervivencia" ? formatClock(hud?.elapsed ?? 0) : configRef.current.count === 2 ? "DÚO · ARMAS" : "ARMAS"}</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-1.5 text-center">
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/50">Zombis</p>
                <p className="font-display text-2xl leading-none">{hud?.remaining ?? 0}</p>
              </div>
              {hud && hud.intermission > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-300/10 px-3 py-2 text-sm font-bold text-sky-200"><Timer size={16} /> Siguiente oleada en {hud.intermission}s</div>
              )}
              {hud?.pickupWeapon && (
                <div className="animate-pulse flex items-center gap-1.5 rounded-xl border border-yellow-300/60 bg-yellow-300/15 px-3 py-2 text-sm font-black text-yellow-200"><Sparkles size={16} /> {hud.pickupWeapon} en la arena · ¡solo para 1!</div>
              )}
              {hud?.event && hud.event.id !== "calma" && (
                <div className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-black" style={{ borderColor: hud.event.color + "66", background: hud.event.color + "14", color: hud.event.color }} title={hud.event.desc}>
                  <Zap size={14} /> {hud.event.name}
                </div>
              )}
              {hud?.relics && hud.relics.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl border border-fuchsia-300/40 bg-fuchsia-300/10 px-3 py-2 text-xs font-black text-fuchsia-200">
                  <Sparkles size={14} /> {RELICS.filter((r) => hud.relics.includes(r.id)).map((r) => r.name).join(" · ")}
                </div>
              )}
              <div className="ml-auto flex items-center gap-2">
                <button onClick={() => setMuted((v) => !v)} className="rounded-xl border border-white/15 bg-white/5 p-2.5 hover:bg-white/10" title="Sonido">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button onClick={() => setPaused((v) => !v)} className="flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-black text-black hover:bg-lime-300"><Pause size={16} /> {paused ? "Seguir" : "Pausa"} <span className="hidden text-[10px] font-bold opacity-50 sm:inline">(Esc)</span></button>
              </div>
            </div>

            {/* Barra del boss */}
            {hud?.bossName && (
              <div className="mb-3 rounded-2xl border border-red-500/50 bg-red-950/60 px-4 py-3">
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 font-display text-xl tracking-wide text-red-300"><Skull size={19} /> {hud.bossName}</p>
                  <p className="text-xs font-bold text-red-200/70">{Math.max(0, Math.round(hud.bossHp)).toLocaleString("es-ES")} PV · Al morir: 1 arma legendaria para UN jugador</p>
                </div>
                <div className="h-3.5 overflow-hidden rounded-full bg-black/60">
                  <div className="h-full rounded-full bg-gradient-to-r from-red-700 via-red-500 to-orange-400 transition-all duration-200" style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMax) * 100))}%` }} />
                </div>
              </div>
            )}

            {/* Tarjetas de jugador */}
            <div className={`mb-3 grid gap-2.5 ${configRef.current.count === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {(hud?.players || []).map((p) => {
                const frac = Math.max(0, p.hp / p.maxHp);
                return (
                  <div key={p.id} className={`rounded-2xl border p-3.5 transition ${p.alive ? "bg-white/[0.05]" : "bg-black/60 opacity-75 saturate-0"}`} style={{ borderColor: p.color + (p.alive ? "88" : "33") }}>
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-3.5 rounded-full border border-black/50" style={{ background: p.color }} />
                      <p className="min-w-0 flex-1 truncate font-extrabold">{p.name}</p>
                      {p.alive ? (
                        <span className="flex items-center gap-1 rounded-full bg-lime-400/15 px-2 py-0.5 text-[10px] font-black text-lime-300"><Heart size={11} /> VIVO</span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-black text-red-300"><Skull size={11} /> ELIMINADO</span>
                      )}
                    </div>
                    {(p.combo || 0) >= 2 || (p.shield || 0) > 0 || (p.adrenaline || 0) > 0 || p.fury ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(p.combo || 0) >= 2 && <span className="rounded-full bg-orange-500/20 px-2 py-0.5 text-[10px] font-black text-orange-300">RACHA x{(1 + Math.min(2, ((p.combo || 1) - 1) * 0.1)).toFixed(1)} · {p.combo} bajas</span>}
                        {(p.shield || 0) > 0 && <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-300">ESCUDO {p.shield}</span>}
                        {(p.adrenaline || 0) > 0 && <span className="rounded-full bg-yellow-400/20 px-2 py-0.5 text-[10px] font-black text-yellow-200">ADRENALINA {p.adrenaline}s</span>}
                        {p.fury && <span className="animate-pulse rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-black text-rose-300">FURIA DEL ÚLTIMO</span>}
                      </div>
                    ) : null}
                    <div className="mt-2.5 flex items-end justify-between gap-2">
                      <div>
                        <p className="font-display text-3xl leading-none" style={{ color: p.alive ? p.color : "#9ca3af" }}>{p.score.toLocaleString("es-ES")}<span className="ml-1 text-sm text-white/40">pts</span></p>
                        <p className="mt-1 text-[11px] font-semibold text-white/50">{p.kills} bajas{p.bossesKilled ? ` · ${p.bossesKilled} boss${p.bossesKilled > 1 ? "es" : ""}` : ""}</p>
                      </div>
                      <div className="text-right">
                        <p className="flex items-center justify-end gap-1 text-xs font-bold" style={{ color: RARITY_COLORS[p.weaponRarity || "comun"] }}><WeaponIcon id={p.weaponId} size={14} /> {p.weaponName}</p>
                        <p className="text-[10px] font-bold text-white/40">{RARITY_LABEL[p.weaponRarity || "comun"]} · {Math.round(p.weaponDmg || 0)} daño · {(1000 / (p.weaponRate || 1)).toFixed(1)}/s · ∞{p.weaponLegendary ? " · BOSS" : ""}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-black/60">
                      <div className="h-full rounded-full transition-all duration-200" style={{ width: `${frac * 100}%`, background: p.alive ? (frac > 0.5 ? "#4ade80" : frac > 0.25 ? "#facc15" : "#ef4444") : "#57534e" }} />
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-white/45">{p.alive ? `${p.hp} / ${p.maxHp} PV` : `Puntuación congelada · Sin revivir`}{p.weaponsGot.length > 0 && p.alive ? ` · Legendarias: ${p.weaponsGot.length}` : ""}</p>
                  </div>
                );
              })}
            </div>

            {/* Arena */}
            <div className="relative overflow-hidden rounded-3xl border border-lime-500/25 bg-black shadow-[0_30px_80px_rgba(0,0,0,0.7)]">
              <canvas
                ref={canvasRef} width={W} height={H}
                className={`block h-auto w-full touch-none ${(configRef.current.count === 1 || configRef.current.controlMode === "raton") ? "cursor-none" : "cursor-crosshair"}`}
                onContextMenu={(e) => e.preventDefault()}
                onPointerEnter={(e) => {
                  if (e.pointerType === "touch") return;
                  const pt = canvasPoint(e);
                  mouseRef.current.x = pt.x; mouseRef.current.y = pt.y; mouseRef.current.inside = true;
                }}
                onPointerDown={(e) => {
                  (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                  const pt = canvasPoint(e);
                  if (e.pointerType === "touch") {
                    touchRef.current = { ...touchRef.current, active: true, ox: pt.x, oy: pt.y, dx: 0, dy: 0 };
                  } else {
                    // El ratón pertenece a J2 en dúo (y a J1 en solitario): dispara con clic izquierdo.
                    if (e.button === 0) mouseRef.current.down = true;
                    if (e.button === 2) mouseRef.current.down2 = true;
                    mouseRef.current.x = pt.x; mouseRef.current.y = pt.y; mouseRef.current.inside = true;
                  }
                }}
                onPointerMove={(e) => {
                  const pt = canvasPoint(e);
                  if (e.pointerType === "touch" && touchRef.current.active) {
                    const dx = pt.x - touchRef.current.ox, dy = pt.y - touchRef.current.oy;
                    const len = Math.hypot(dx, dy) || 1; const mag = Math.min(1, Math.hypot(dx, dy) / 55);
                    touchRef.current.dx = (dx / len) * mag; touchRef.current.dy = (dy / len) * mag;
                  } else if (e.pointerType !== "touch") { mouseRef.current.x = pt.x; mouseRef.current.y = pt.y; mouseRef.current.inside = true; }
                }}
                onPointerUp={(e) => {
                  if (e.pointerType !== "touch") {
                    if (e.button === 0) mouseRef.current.down = false;
                    if (e.button === 2) mouseRef.current.down2 = false;
                  }
                  touchRef.current.active = false; touchRef.current.dx = 0; touchRef.current.dy = 0;
                }}
                onPointerLeave={() => { mouseRef.current.down = false; mouseRef.current.down2 = false; mouseRef.current.inside = false; }}
              />
              {/* Banner de oleada */}
              {banner && phase === "playing" && !paused && (
                <div key={banner.id} className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
                  <div className="animate-wavebanner text-center">
                    <p className="font-display text-6xl leading-none drop-shadow-[0_4px_0_rgba(0,0,0,0.9)] sm:text-7xl" style={{ color: banner.color }}>{banner.title}</p>
                    <p className="mx-auto mt-3 max-w-xl rounded-full bg-black/70 px-5 py-2 text-sm font-semibold text-white backdrop-blur">{banner.sub}</p>
                  </div>
                </div>
              )}
              {/* Elección de reliquias (detalle original de equipo) */}
              {hud?.relicOptions && phase === "playing" && !paused && (
                <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
                  <div className="w-full max-w-4xl rounded-3xl border border-fuchsia-300/50 bg-black/85 p-4 backdrop-blur-md">
                    <p className="text-center font-display text-2xl tracking-wide text-fuchsia-200">ELIGE UNA RELIQUIA DE EQUIPO</p>
                    <p className="text-center text-xs font-semibold text-white/60">Teclas 1 / 2 / 3 (P1) · 7 / 8 / 9 (P2) · o pulsa una carta · se elige una automáticamente si no decides</p>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                      {hud.relicOptions.map((r, i) => (
                        <button key={r.id} onClick={() => applyRelic(r.id)} className="rounded-2xl border p-3 text-left transition hover:scale-[1.02]" style={{ borderColor: r.color + "77", background: r.color + "14" }}>
                          <p className="flex items-center justify-between font-extrabold" style={{ color: r.color }}>{r.name}<span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] text-white/70">{i + 1} / {i + 7}</span></p>
                          <p className="mt-1 text-xs leading-snug text-white/70">{r.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Controles táctiles P1: girar la retícula + disparar */}
              <div className="absolute bottom-5 left-4 flex gap-2.5 md:hidden">
                <button
                  className="flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-sky-300/60 bg-sky-700/75 font-display text-2xl leading-none text-white backdrop-blur"
                  onPointerDown={(e) => { e.preventDefault(); keysRef.current.add("arrowleft"); }}
                  onPointerUp={() => keysRef.current.delete("arrowleft")}
                  onPointerLeave={() => keysRef.current.delete("arrowleft")}
                  onPointerCancel={() => keysRef.current.delete("arrowleft")}
                >↶ <span className="text-base">←</span></button>
                <button
                  className="flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-sky-300/60 bg-sky-700/75 font-display text-2xl leading-none text-white backdrop-blur"
                  onPointerDown={(e) => { e.preventDefault(); keysRef.current.add("arrowright"); }}
                  onPointerUp={() => keysRef.current.delete("arrowright")}
                  onPointerLeave={() => keysRef.current.delete("arrowright")}
                  onPointerCancel={() => keysRef.current.delete("arrowright")}
                >↷ <span className="text-base">→</span></button>
              </div>
              <button
                className="absolute bottom-5 right-5 flex h-20 w-20 touch-none items-center justify-center rounded-full border-2 border-red-300/70 bg-red-600/80 font-display text-lg text-white backdrop-blur md:hidden"
                onPointerDown={(e) => { e.preventDefault(); touchRef.current.shoot = true; }}
                onPointerUp={() => { touchRef.current.shoot = false; }}
                onPointerLeave={() => { touchRef.current.shoot = false; }}
                onPointerCancel={() => { touchRef.current.shoot = false; }}
              >DISPARAR</button>
              <div className="pointer-events-none absolute bottom-2 left-3 hidden rounded-full bg-black/60 px-3 py-1 text-[11px] font-bold text-white/70 md:block">
                {configRef.current.count === 1
                  ? "SOLO: W S D A mover · RATÓN girar el personaje · CLIC IZQUIERDO disparar · Esc pausa"
                  : "J1: WASD + C/V girar + SHIFT disparar · J2: FLECHAS + RATÓN apuntar + CLIC IZQ. disparar · Esc pausa"}
              </div>

              {/* Pausa */}
              {paused && phase === "playing" && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/75 backdrop-blur-sm">
                  <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0d120b] p-6 text-center">
                    <p className="font-display text-5xl">PAUSA</p>
                    <p className="mt-1 text-sm text-white/55">La horda espera… pero no por mucho.</p>
                    <div className="mt-5 space-y-2.5">
                      <button onClick={() => setPaused(false)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-lime-500 py-3.5 font-display text-2xl text-black hover:bg-lime-400"><Play size={22} /> SEGUIR JUGANDO</button>
                      <button onClick={() => { initMatch(configRef.current.count, configRef.current.names, configRef.current.controlMode, configRef.current.mode); setPhase("playing"); }} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 py-3 font-bold hover:bg-white/10"><RotateCcw size={18} /> Reiniciar partida (mismos jugadores)</button>
                      <button onClick={() => { setPaused(false); setPhase("lobby"); loadScores(); }} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 py-3 font-bold hover:bg-white/10"><Home size={18} /> Salir al lobby</button>
                    </div>
                    <div className="mt-5 space-y-1 text-left text-xs text-white/55">
                      {PLAYER_DEFS.slice(0, configRef.current.count).map((d, i) => (
                        <p key={i}><span className="font-black" style={{ color: d.color }}>{configRef.current.names[i]}</span> — {controlsText(i, configRef.current.count)}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Fin de partida */}
              {phase === "gameover" && (
                <div className="absolute inset-0 overflow-y-auto bg-black/85 backdrop-blur-sm">
                  <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center p-5 py-8">
                    <Skull size={44} className="text-red-500" />
                    <p className="mt-2 font-display text-6xl leading-none">{configRef.current.mode === "supervivencia" ? `AGUANTASTE ${gameRef.current?.wave ?? 1} OLEADAS` : "FIN DE LA PARTIDA"}</p>
                    <p className="mt-1 text-center text-sm text-white/60">{configRef.current.mode === "supervivencia" ? "Solo pistola, sin armas de boss. Nadie revive: tu récord queda en el ranking de Supervivencia." : "Nadie revive. Tu récord queda en el ranking de Arsenal."}</p>
                    {saveStatus === "saved" && <p className="mt-3 flex items-center gap-1.5 rounded-full bg-lime-400/15 px-4 py-1.5 text-sm font-bold text-lime-300"><Trophy size={15} /> Puntuaciones guardadas en el Hall de la Fama</p>}
                    {saveStatus === "saving" && <p className="mt-3 text-sm font-bold text-amber-300">Guardando puntuaciones…</p>}
                    {saveStatus === "error" && <button onClick={retrySave} className="mt-3 rounded-full bg-red-600 px-4 py-2 text-sm font-bold">Reintentar guardar</button>}
                    {newAchievements.length > 0 && (
                      <div className="mt-3 w-full rounded-2xl border border-yellow-300/40 bg-yellow-300/10 p-3">
                        <p className="text-center text-xs font-black uppercase tracking-widest text-yellow-200">Logros desbloqueados</p>
                        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                          {newAchievements.map((id) => {
                            const a = ACHIEVEMENTS.find((x) => x.id === id);
                            return a ? <span key={id} className="rounded-full bg-yellow-300/20 px-3 py-1 text-xs font-bold text-yellow-100">{a.name}</span> : null;
                          })}
                        </div>
                      </div>
                    )}

                    {winner && (
                      <div className="animate-floaty mt-5 flex flex-col items-center rounded-3xl border border-amber-300/50 bg-amber-300/10 px-8 py-4 text-center">
                        <Crown size={30} className="text-amber-300" />
                        <p className="text-[11px] font-black uppercase tracking-widest text-amber-200/80">Ganador/a de la arena</p>
                        <p className="font-display text-4xl leading-none text-amber-300">{winner.name}</p>
                        <p className="text-sm font-black uppercase tracking-widest text-amber-100/80">{winner.title}</p>
                        <p className="font-display text-3xl text-white">{winner.score.toLocaleString("es-ES")} pts</p>
                      </div>
                    )}

                    <div className="mt-5 w-full space-y-2">
                      {results.map((p, i) => (
                        <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.05] p-3.5">
                          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xl ${i === 0 ? "bg-amber-300 text-black" : "bg-white/10"}`}>{i + 1}</span>
                          <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: p.color }} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-extrabold">{p.name} <span className="text-xs font-bold text-white/40">· Oleada {gameRef.current?.wave ?? hud?.wave ?? 1}</span></p>
                            <p className="truncate text-xs font-black" style={{ color: p.color }}>{p.title}{p.fury ? " · Furias" : ""}</p>
                            <p className="truncate text-xs text-white/55">{p.kills} bajas · {p.bossesKilled} boss(es) · Mejor racha {p.bestCombo || 0} · {p.weaponsGot.length ? `Legendaria: ${p.weaponsGot.join(", ")}` : "Sin arma legendaria"}</p>
                          </div>
                          <p className="font-display text-3xl" style={{ color: p.color }}>{p.score.toLocaleString("es-ES")}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                      <button onClick={() => { initMatch(configRef.current.count, configRef.current.names, configRef.current.controlMode, configRef.current.mode); setPhase("playing"); }} className="flex items-center gap-2 rounded-2xl bg-red-600 px-6 py-3.5 font-display text-2xl text-white hover:bg-red-500"><RotateCcw size={21} /> OTRA PARTIDA</button>
                      <button onClick={() => { setPhase("lobby"); loadScores(); }} className="flex items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3.5 font-bold hover:bg-white/10"><Users size={19} /> Cambiar modo</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Feed + controles */}
            <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.2fr]">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-widest text-white/45">Crónica de la arena</p>
                {feed.length === 0 ? <p className="text-sm text-white/45">La primera oleada está a punto de comenzar…</p> : feed.map((f, i) => (
                  <p key={i} className={`border-b border-white/5 py-1.5 text-sm last:border-0 ${i === 0 ? "font-bold text-lime-200" : "text-white/60"}`}>{f}</p>
                ))}
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="mb-2 text-xs font-black uppercase tracking-widest text-white/45">Controles · Munición ilimitada ∞ para todos</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {PLAYER_DEFS.slice(0, configRef.current.count).map((d, i) => (
                    <p key={i} className="flex items-center gap-2 text-sm text-white/70">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      <b style={{ color: d.color }}>{configRef.current.names[i]}</b> {controlsText(i, configRef.current.count)}
                    </p>
                  ))}
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-white/40">La arena es una <b className="text-lime-300">retícula táctica</b> cuadriculada: cada jugador tiene su propia mira circular y dispara SIEMPRE en esa dirección. {configRef.current.count === 1 ? "En solitario te mueves con W S D A, giras el personaje con el ratón y disparas con el clic izquierdo." : "En dúo, el jugador 1 se mueve con W A S D, gira con C / V y dispara con SHIFT. El jugador 2 se mueve con las flechas y usa el ratón para girar, apuntar y disparar con el clic izquierdo."} En móvil: arrastra para moverte y usa ← / → / DISPARAR. Esc/P = pausa.</p>
              </div>
            </div>
          </section>
        )}

        {phase === "lobby" && (
          <p className="mt-6 pb-2 text-center text-xs text-white/35">ZOMBIE ARENA · ARSENAL para 1 o 2 jugadores con armas aleatorias · SUPERVIVENCIA en solitario con solo pistola · Al morir no hay revivir: tu marcador se guarda en el ranking del modo.</p>
        )}
      </div>
    </main>
  );
}

function KeyCap({ text }: { text: string }) {
  return (
    <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/25 bg-white/10 px-1.5 py-1 font-black text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.5)]">{text}</span>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/50">
        <div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, value))}%`, background: color }} />
      </div>
    </div>
  );
}

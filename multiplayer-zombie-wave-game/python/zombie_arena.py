#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ZOMBIE ARENA — versión Python (Pygame)

Modos:
  • ARSENAL: 1 o 2 jugadores, arma aleatoria nueva en cada ronda.
  • SUPERVIVENCIA: solitario, solo pistola, aguantar oleadas.
Bosses cada 5 oleadas y 7 armas legendarias exclusivas de boss (solo Arsenal).
Muerte permanente: la puntuación del jugador eliminado se congela.
Récords guardados en zombie_arena_records.json, separados por modo.

Instalar y ejecutar:
    pip install -r requirements.txt
    python zombie_arena.py
"""

import json
import math
import random
import sys
from array import array
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

try:
    import pygame
except ImportError:
    print("Falta pygame. Instala las dependencias con:  pip install -r requirements.txt")
    sys.exit(1)

# ----------------------------- CONFIGURACIÓN -----------------------------
SCREEN_W, SCREEN_H = 1280, 880
ARENA_X, ARENA_Y = 140, 160
W, H = 1000, 620
FPS = 60
RECORD_FILE = Path(__file__).resolve().parent / "zombie_arena_records.json"

WHITE = (236, 244, 230)
MUTED = (155, 170, 145)
LIME = (163, 230, 53)
RED = (239, 68, 68)
YELLOW = (250, 204, 21)
ORANGE = (249, 115, 22)
BG = (7, 9, 7)
RARITY_COLORS = {"comun": (209, 213, 219), "rara": (96, 165, 250), "epica": (192, 132, 252), "legendaria": (253, 224, 71)}
RARITY_LABEL = {"comun": "Común", "rara": "Rara", "epica": "Épica", "legendaria": "Legendaria"}

pygame.mixer.pre_init(44100, -16, 1, 256)
pygame.init()
screen = pygame.display.set_mode((SCREEN_W, SCREEN_H))
pygame.display.set_caption("ZOMBIE ARENA — Python")
clock = pygame.time.Clock()

FONT_CACHE = {}
def font(size, bold=False):
    key = (size, bold)
    if key not in FONT_CACHE:
        FONT_CACHE[key] = pygame.font.SysFont("dejavusans", size, bold=bold)
    return FONT_CACHE[key]

F_TINY = font(14)
F_SMALL = font(17)
F_MED = font(21, True)
F_BIG = font(34, True)
F_HUGE = font(74, True)
F_TITLE = font(108, True)


def clamp(v, a, b):
    return max(a, min(b, v))


def dist2(x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    return dx * dx + dy * dy


def rand(a, b):
    return a + random.random() * (b - a)


def text(surf, value, fnt, color, x, y, center=False, shadow=True):
    if shadow:
        sh = fnt.render(str(value), True, (0, 0, 0))
        if center:
            surf.blit(sh, sh.get_rect(center=(x + 2, y + 2)))
        else:
            surf.blit(sh, (x + 2, y + 2))
    img = fnt.render(str(value), True, color)
    if center:
        surf.blit(img, img.get_rect(center=(x, y)))
    else:
        surf.blit(img, (x, y))


def draw_bar(surf, x, y, w, h, frac, color, bg=(20, 24, 18), border=None):
    pygame.draw.rect(surf, bg, (x, y, w, h), border_radius=6)
    fw = int(w * clamp(frac, 0, 1))
    if fw > 0:
        pygame.draw.rect(surf, color, (x, y, fw, h), border_radius=6)
    if border:
        pygame.draw.rect(surf, border, (x, y, w, h), 1, border_radius=6)


def draw_button(surf, rect, label, fnt, mouse_pos, active=False, base=(28, 34, 24), border=(85, 100, 75), fg=WHITE):
    hover = rect.collidepoint(mouse_pos)
    color = tuple(min(255, c + 16) for c in base) if hover else base
    if active:
        color = (45, 62, 32)
    pygame.draw.rect(surf, color, rect, border_radius=12)
    pygame.draw.rect(surf, LIME if active else border, rect, 2, border_radius=12)
    text(surf, label, fnt, fg, rect.centerx, rect.centery, center=True, shadow=False)
    return hover


# ----------------------------- SONIDO -----------------------------
class SoundBank:
    def __init__(self):
        self.enabled = bool(pygame.mixer.get_init())
        self.muted = False
        self.cache = {}

    def get(self, key, freq, dur, kind="square", vol=0.12, slide=None):
        if not self.enabled:
            return None
        if key not in self.cache:
            try:
                sr = 44100
                n = max(1, int(sr * dur))
                buf = array("h")
                for i in range(n):
                    t = i / sr
                    f = freq if not slide else freq + (slide - freq) * (t / dur)
                    phase = (f * t) % 1.0
                    if kind == "square":
                        sample = 1.0 if phase < 0.5 else -1.0
                    elif kind == "saw":
                        sample = 2.0 * phase - 1.0
                    else:
                        sample = math.sin(2 * math.pi * f * t)
                    env = max(0.0, 1.0 - t / dur)
                    buf.append(int(32767 * vol * env * sample))
                self.cache[key] = pygame.mixer.Sound(buffer=buf.tobytes())
            except Exception:
                self.enabled = False
                return None
        return self.cache[key]

    def play(self, key, freq, dur, kind="square", vol=0.12, slide=None):
        if self.muted:
            return
        snd = self.get(key, freq, dur, kind, vol, slide)
        if snd:
            try:
                snd.play()
            except Exception:
                pass


SND = SoundBank()


# ----------------------------- ARMAS -----------------------------
@dataclass
class Weapon:
    wid: str
    name: str
    desc: str
    dmg: float
    rate: int
    speed: float
    count: int
    spread: float
    piercing: bool
    explosive: float
    color: tuple
    bullet_r: float
    legendary: bool = False
    rarity: str = "comun"
    tag: str = ""
    life: float = 1.15

    def copy(self):
        return Weapon(**self.__dict__)


BASIC = Weapon("pistola", "Pistola de servicio", "Tu arma inicial. Munición infinita", 34, 230, 900, 1, 0.02, False, 0, (253, 230, 138), 4, rarity="comun", tag="Única")

ROUND_WEAPONS = [
    Weapon("pistola", "Pistola", "Equilibrada y fiable", 34, 230, 900, 1, 0.02, False, 0, (253, 230, 138), 4),
    Weapon("revolver", "Revólver pesado", "Pega fuerte pero tarda en disparar", 78, 540, 1020, 1, 0.015, False, 0, (252, 211, 77), 5),
    Weapon("subfusil", "Subfusil", "Ráfagas muy rápidas y algo imprecisas", 19, 92, 960, 1, 0.10, False, 0, (190, 242, 100), 3.5),
    Weapon("escopeta", "Escopeta corta", "Abanico de perdigones a corta distancia", 17, 500, 780, 5, 0.30, False, 0, (253, 186, 116), 4),
    Weapon("rifle", "Fusil de asalto", "Buen alcance y cadencia constante", 31, 165, 1140, 1, 0.04, False, 0, (147, 197, 253), 4),
    Weapon("ballesta", "Ballesta", "Virotes que atraviesan varios zombis", 92, 640, 1320, 1, 0.005, True, 0, (217, 249, 157), 5),
    Weapon("doble", "Doble cañón", "Dos proyectiles por disparo", 27, 430, 840, 2, 0.13, False, 0, (253, 164, 175), 4),
    Weapon("bengala", "Lanzabengalas", "Proyectil explosivo pequeño", 46, 400, 720, 1, 0.03, False, 55, (251, 146, 60), 6),
    Weapon("ametralladora", "Ametralladora M60", "Muro de balas con mucha cadencia", 14, 58, 960, 1, 0.13, False, 0, (134, 239, 172), 3.5),
    Weapon("riel", "Rifle de riel", "Un rayo que atraviesa toda la fila", 185, 980, 2040, 1, 0.0, True, 0, (125, 211, 252), 5),
    Weapon("llamas", "Lanzallamas", "Cono corto de fuego: deshace hordas", 13, 78, 540, 5, 0.44, False, 0, (251, 146, 60), 5, life=0.42),
    Weapon("clavos", "Cañón de clavos", "Tres clavos y una pequeña explosión", 33, 380, 780, 3, 0.17, False, 28, (252, 165, 165), 5),
]

LEGENDARY = [
    Weapon("nova", "Escopeta Nova", "6 perdigones devastadores a corta distancia", 24, 620, 840, 6, 0.34, False, 0, (251, 146, 60), 4, True),
    Weapon("vendaval", "Rifle Vendaval", "Cadencia rapidísima y muy preciso", 27, 115, 1020, 1, 0.055, False, 0, (125, 211, 252), 4, True),
    Weapon("cazador", "Cazador del Abismo", "Un tiro, un muerto. Perfora filas", 240, 880, 1800, 1, 0.0, True, 0, (240, 171, 252), 5, True),
    Weapon("infierno", "Ametralladora Infierno", "Una lluvia de plomo sin parar", 17, 68, 960, 1, 0.15, False, 0, (252, 165, 165), 4, True),
    Weapon("granadas", "Lanzagranadas Bruto", "Proyectiles explosivos de área", 95, 560, 660, 1, 0.03, False, 95, (253, 186, 116), 7, True),
    Weapon("laser", "Cuchilla Láser", "Rayos que atraviesan zombis", 48, 165, 2040, 1, 0.01, True, 0, (34, 211, 238), 5, True),
    Weapon("plasma", "Cañón Plasma Aniquilador", "Esferas de plasma explosivas", 75, 300, 1080, 3, 0.09, True, 65, (167, 139, 250), 8, True),
]
for _w in LEGENDARY:
    _w.rarity = "legendaria"
    _w.tag = "Boss"
    _w.life = 1.65
    _w.dmg = round(_w.dmg * 1.45)
    _w.rate = max(60, round(_w.rate * 0.9))


def rarity_of(w):
    if w.rarity:
        return w.rarity
    return "legendaria" if w.legendary else "comun"


def roll_weapon(wave_no):
    base = random.choice(ROUND_WEAPONS)
    wave_scale = 1 + min(1.4, max(0, wave_no - 1) * 0.075)
    epic_chance = min(0.30, 0.06 + wave_no * 0.012)
    rare_chance = min(0.48, 0.24 + wave_no * 0.018)
    r = random.random()
    rarity = "epica" if r < epic_chance else "rara" if r < epic_chance + rare_chance else "comun"
    rarity_mul = {"epica": 1.55, "rara": 1.25, "comun": 1.0}[rarity]
    dmg_mul = rand(0.85, 1.3) * rarity_mul * wave_scale
    rate_mul = rand(0.75, 1.2) * (1 if rarity == "comun" else 0.94)
    spread_mul = rand(0.6, 1.4) * (0.78 if rarity == "epica" else 0.9 if rarity == "rara" else 1)
    extra = 1 if (base.explosive == 0 and base.count <= 2 and random.random() < 0.18 + (0.2 if rarity == "epica" else 0.1 if rarity == "rara" else 0)) else 0
    tag = "Estándar"
    if extra:
        tag = "Doble"
    elif rate_mul < 0.85:
        tag = "Veloz"
    elif dmg_mul > 1.18 * rarity_mul * wave_scale:
        tag = "Devastadora"
    elif spread_mul < 0.8:
        tag = "Precisa"
    elif spread_mul > 1.2:
        tag = "Inestable"
    elif rate_mul > 1.1:
        tag = "Lenta"
    elif dmg_mul < 0.95 * rarity_mul * wave_scale:
        tag = "Gastada"
    w = base.copy()
    w.name = base.name if tag == "Estándar" else f"{base.name} {tag}"
    w.dmg = max(6, round(base.dmg * dmg_mul))
    w.rate = max(50, round(base.rate * rate_mul))
    w.spread = base.spread * spread_mul * (1.25 if extra else 1)
    w.count = base.count + extra
    w.rarity = rarity
    w.tag = tag
    w.life = base.life * rand(0.9, 1.1)
    return w


# ----------------------------- ZOMBIS -----------------------------
ZTYPES = {
    "normal": dict(label="Caminante", hp=62, speed=63, radius=18, points=100, color=(132, 204, 22), dark=(54, 83, 20), bite=10, wave=1),
    "runner": dict(label="Corredor", hp=46, speed=159, radius=15, points=150, color=(163, 230, 53), dark=(77, 124, 15), bite=8, wave=2),
    "tank": dict(label="Tanque", hp=270, speed=41, radius=29, points=300, color=(101, 163, 13), dark=(26, 46, 5), bite=20, wave=3),
    "spitter": dict(label="Escupidor", hp=85, speed=57, radius=17, points=200, color=(74, 222, 128), dark=(20, 83, 45), bite=8, wave=4),
    "exploder": dict(label="Explosivo", hp=56, speed=117, radius=17, points=180, color=(251, 146, 60), dark=(124, 45, 18), bite=0, wave=5),
    "brute": dict(label="Bruto", hp=400, speed=53, radius=27, points=400, color=(22, 163, 74), dark=(5, 46, 22), bite=22, wave=6),
    "boss": dict(label="BOSS", hp=1500, speed=51, radius=46, points=2500, color=(153, 27, 27), dark=(69, 10, 10), bite=30, wave=5),
}
BOSS_NAMES = ["GORGORE EL DEVORADOR", "LA REINA NECRÓFAGA", "EL TITÁN PUTREFACTO", "EL SEPULTURERO", "MADRE DE LA PLAGA", "EL REY CADÁVER"]


@dataclass
class Player:
    idx: int
    name: str
    color: tuple
    dark: tuple
    x: float
    y: float
    angle: float = -math.pi / 2
    hp: int = 100
    max_hp: int = 100
    alive: bool = True
    score: int = 0
    final_score: int = 0
    kills: int = 0
    bosses: int = 0
    weapon: Weapon = field(default_factory=BASIC.copy)
    last_shot: float = -10.0
    radius: int = 18
    hit_flash: float = 0.0
    weapons_got: list = field(default_factory=list)
    recoil: float = 0.0
    muzzle: float = 0.0
    walk: float = 0.0
    death_wave: int = 0


@dataclass
class Zombie:
    zid: int
    kind: str
    x: float
    y: float
    hp: float
    max_hp: float
    speed: float
    radius: int
    points: int
    color: tuple
    dark: tuple
    bite: float
    angle: float = 0.0
    wobble: float = 0.0
    bite_cd: float = 0.0
    shoot_cd: float = 1.5
    fuse: float = -1.0
    spawn_t: float = 0.0
    hit_flash: float = 0.0
    boss: bool = False
    boss_name: str = ""
    charge_cd: float = 4.0
    charge_t: float = 0.0
    spawned50: bool = False
    spawned25: bool = False
    vx: float = 0.0
    vy: float = 0.0
    dead: bool = False


@dataclass
class Bullet:
    x: float
    y: float
    vx: float
    vy: float
    dmg: float
    owner: int
    color: tuple
    r: float
    piercing: bool
    explosive: float
    life: float
    crit: bool
    hit_ids: set = field(default_factory=set)


@dataclass
class Acid:
    x: float
    y: float
    vx: float
    vy: float
    life: float = 2.0


@dataclass
class Particle:
    x: float
    y: float
    vx: float
    vy: float
    life: float
    max_life: float
    color: tuple
    r: float
    grav: float = 0.0


@dataclass
class Floater:
    x: float
    y: float
    text: str
    color: tuple
    life: float
    big: bool = False


@dataclass
class Pickup:
    x: float
    y: float
    weapon: Weapon
    t: float = 0.0


@dataclass
class Stain:
    x: float
    y: float
    r: float
    rot: float
    alpha: int


@dataclass
class Config:
    mode: str
    names: list
    count: int
    control: str


# ----------------------------- RÉCORDS -----------------------------
def load_records():
    try:
        if RECORD_FILE.exists():
            data = json.loads(RECORD_FILE.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return [r for r in data if isinstance(r, dict) and r.get("playerName")]
    except Exception:
        pass
    return []


def save_records(records):
    try:
        RECORD_FILE.write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
        return True
    except Exception:
        return False


def best_rows(records, mode, limit=12):
    rows = [r for r in records if r.get("mode", "arsenal") == mode]
    rows.sort(key=lambda r: (int(r.get("score", 0)), int(r.get("waveReached", 1))), reverse=True)
    seen, out = set(), []
    for r in rows:
        key = str(r.get("playerName", "")).strip().lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(r)
        if len(out) >= limit:
            break
    return out


def mode_stats(records, mode):
    rows = [r for r in records if r.get("mode", "arsenal") == mode]
    unique = best_rows(records, mode, 1000)
    return {
        "best": max([int(r.get("score", 0)) for r in rows] or [0]),
        "wave": max([int(r.get("waveReached", 1)) for r in rows] or [0]),
        "kills": sum(int(r.get("zombiesKilled", 0)) for r in unique),
    }


# ----------------------------- ENTRADA -----------------------------
class InputState:
    def __init__(self):
        self.mouse = (W / 2, H / 2)
        self.left = False
        self.right = False
        self.inside = False


INPUT = InputState()


# ----------------------------- PARTIDA -----------------------------
class Game:
    def __init__(self, cfg):
        self.cfg = cfg
        self.mode = cfg.mode
        self.time = 0.0
        self.wave = 0
        self.phase = "announce"
        self.phase_t = 1.6
        self.queue = []
        self.spawn_timer = 0.0
        self.spawn_interval = 1.0
        self.zombies = []
        self.bullets = []
        self.acids = []
        self.particles = []
        self.floaters = []
        self.pickups = []
        self.stains = []
        self.shake = 0.0
        self.next_id = 1
        self.boss_index = 0
        self.weapon_pool = random.sample(LEGENDARY, len(LEGENDARY))
        self.weapon_pool_idx = 0
        self.banner = None
        self.feed = []
        self.game_over = False
        self.all_dead_t = 0.0
        self.results = None
        self.finished = False
        spawns = [(W * 0.50, H * 0.62), (W * 0.32, H * 0.38), (W * 0.68, H * 0.38)]
        colors = [((56, 189, 248), (7, 89, 133)), ((248, 113, 113), (127, 29, 29))]
        self.players = []
        for i in range(cfg.count):
            self.players.append(Player(i, cfg.names[i], colors[i][0], colors[i][1], spawns[i][0], spawns[i][1]))
        self.decor = [(rand(30, W - 30), rand(30, H - 30), rand(0, math.tau), rand(30, 110)) for _ in range(26)]

    def push_feed(self, msg):
        self.feed.insert(0, msg)
        self.feed = self.feed[:6]

    def show_banner(self, title, sub, color=LIME, duration=3.1):
        self.banner = {"title": title, "sub": sub, "color": color, "t": duration}

    def alive_players(self):
        return [p for p in self.players if p.alive]

    def build_wave(self):
        wave_no = self.wave
        boss_wave = wave_no % 5 == 0
        total = min(10 + wave_no, 42) if boss_wave else min(7 + wave_no * 2, 70)
        weights = [("normal", 100)]
        if wave_no >= 2:
            weights.append(("runner", 26 + wave_no * 1.5))
        if wave_no >= 3:
            weights.append(("tank", 11 + wave_no * 0.9))
        if wave_no >= 4:
            weights.append(("spitter", 13))
        if wave_no >= 5:
            weights.append(("exploder", 12))
        if wave_no >= 6:
            weights.append(("brute", 7 + wave_no * 0.5))
        total_w = sum(w for _, w in weights)
        q = []
        for _ in range(total):
            r = random.random() * total_w
            chosen = "normal"
            for kind, wt in weights:
                r -= wt
                if r <= 0:
                    chosen = kind
                    break
            q.append(chosen)
        rest = q[3:]
        random.shuffle(rest)
        head = ["normal", "normal"] + (["runner"] if wave_no >= 2 else [])
        return head + rest

    def spawn_zombie(self, kind):
        d = ZTYPES[kind]
        edge = random.randrange(4)
        if edge == 0:
            x, y = rand(40, W - 40), 34
        elif edge == 1:
            x, y = rand(40, W - 40), H - 34
        elif edge == 2:
            x, y = 34, rand(40, H - 40)
        else:
            x, y = W - 34, rand(40, H - 40)
        boss = kind == "boss"
        hp = 1500 * (1 + self.boss_index * 0.85) if boss else d["hp"] * (1 + (self.wave - 1) * 0.14)
        self.zombies.append(Zombie(
            zid=self.next_id, kind=kind, x=x, y=y, hp=hp, max_hp=hp,
            speed=d["speed"] * rand(0.85, 1.15) * (1 + min(0.5, self.wave * 0.012)),
            radius=d["radius"], points=d["points"], color=d["color"], dark=d["dark"], bite=d["bite"],
            wobble=rand(0, math.tau), shoot_cd=rand(1.2, 2.2), boss=boss,
            boss_name=BOSS_NAMES[self.boss_index % len(BOSS_NAMES)] if boss else "",
            charge_cd=rand(3.5, 5.5),
        ))
        self.next_id += 1

    def start_wave(self):
        self.wave += 1
        self.queue = self.build_wave()
        self.spawn_interval = max(0.32, 1.15 - self.wave * 0.065)
        self.spawn_timer = 0.0
        self.phase = "fight"
        mode_color = LIME if self.mode == "arsenal" else ORANGE

        rolled = []
        for p in self.players:
            if not p.alive:
                continue
            if self.mode == "supervivencia":
                p.weapon = BASIC.copy()
                p.weapon.name = "Pistola de servicio"
                rolled.append(f"{p.name}: Pistola de servicio")
                continue
            if p.weapon.legendary:
                rolled.append(f"{p.name} conserva {p.weapon.name}")
                continue
            p.weapon = roll_weapon(self.wave)
            rar = rarity_of(p.weapon)
            rolled.append(f"{p.name}: {p.weapon.name}")
            self.add_floater(p.x, p.y - 52, f"{RARITY_LABEL[rar].upper()} · {p.weapon.name.upper()}", RARITY_COLORS[rar], 1.5, True)
            self.burst(p.x, p.y, RARITY_COLORS[rar], 22, 170, 4)

        if self.mode == "arsenal" and rolled:
            self.push_feed(f"Ronda {self.wave} · armas aleatorias → {' · '.join(rolled)}")
        elif self.mode == "supervivencia" and self.wave == 1:
            self.push_feed("Supervivencia: solo pistola, sin armas de ronda ni botín de boss. Aguanta oleadas.")

        is_boss = self.wave % 5 == 0
        if is_boss:
            self.spawn_zombie("boss")
            boss = self.zombies[-1]
            if self.mode == "supervivencia":
                sub = f"{boss.boss_name} ha entrado. Aquí no suelta armas: seguirás solo con la pistola."
                self.push_feed(f"Oleada {self.wave}: aparece {boss.boss_name}. Sin botín: solo pistola.")
            else:
                sub = f"{boss.boss_name} ha entrado. Al derrotarlo, UN jugador se llevará 1 de las 7 armas legendarias."
                if rolled:
                    sub += " Armas → " + " · ".join(rolled)
                self.push_feed(f"Oleada {self.wave}: aparece {boss.boss_name}. Su arma legendaria será solo para quien la recoja.")
            self.show_banner(f"BOSS · OLEADA {self.wave}", sub, RED, 4.0)
            SND.play("wave", 98, 0.35, "square", 0.13)
        else:
            new_types = [d["label"] for d in ZTYPES.values() if d["wave"] == self.wave and d["label"] != "BOSS"]
            weapon_line = "Solo pistola de servicio" if self.mode == "supervivencia" else ("Arma nueva → " + " · ".join(rolled) if rolled else "")
            if new_types:
                sub = f"Nuevo zombi: {', '.join(new_types)}. {weapon_line}"
            else:
                sub = f"{len(self.queue)} zombis se acercan. {weapon_line or 'Munición ilimitada: ¡no pares de disparar!'}"
            self.show_banner(f"OLEADA {self.wave}", sub, mode_color)
            self.push_feed(f"Oleada {self.wave} iniciada con {len(self.queue)} zombis" + (" · solo pistola" if self.mode == "supervivencia" else "") + ".")
            SND.play("wave", 98, 0.35, "square", 0.13)

    def add_floater(self, x, y, txt, color, life=1.0, big=False):
        self.floaters.append(Floater(x, y, txt, color, life, big))

    def burst(self, x, y, color, n=12, speed=170, r=4, grav=0.0):
        for _ in range(n):
            a = rand(0, math.tau)
            s = rand(0.25, 1.0) * speed
            life = rand(0.25, 0.75)
            self.particles.append(Particle(x, y, math.cos(a) * s, math.sin(a) * s, life, life, color, rand(1.5, r), grav))

    def damage_player(self, p, dmg):
        if not p.alive:
            return
        p.hp -= dmg
        p.hit_flash = 1.0
        self.burst(p.x, p.y, RED, 6, 120, 3)
        if dmg >= 15:
            SND.play("hurt", 160, 0.15, "saw", 0.12, 80)
        if p.hp <= 0:
            p.hp = 0
            p.alive = False
            p.final_score = p.score
            p.death_wave = self.wave
            self.burst(p.x, p.y, p.color, 38, 300, 5)
            self.burst(p.x, p.y, RED, 24, 240, 4)
            self.shake = max(self.shake, 12)
            SND.play("death", 220, 0.6, "saw", 0.14, 40)
            self.show_banner(f"{p.name.upper()} ELIMINADO", f"Sin revivir. Su puntuación queda congelada en {p.score:,} pts. La partida continúa.".replace(",", "."), RED, 4.0)
            self.push_feed(f"{p.name} eliminado en la oleada {self.wave}. Puntuación final: {p.score:,} pts.".replace(",", "."))

    def explode(self, x, y, radius, dmg, hurts_players):
        self.burst(x, y, (251, 146, 60), 30, 340, 5)
        self.burst(x, y, RED, 18, 250, 4)
        self.shake = max(self.shake, 10)
        SND.play("explosion", 120, 0.4, "saw", 0.15, 35)
        for z in list(self.zombies):
            if not z.dead and dist2(x, y, z.x, z.y) < (radius + z.radius) ** 2:
                self.damage_zombie(z, dmg, -1, x, y, False)
        if hurts_players:
            for p in self.players:
                if p.alive and dist2(x, y, p.x, p.y) < (radius + p.radius) ** 2:
                    self.damage_player(p, 42)

    def damage_zombie(self, z, dmg, owner_id, from_x, from_y, knock=True, crit=False):
        if z.dead or z.hp <= 0:
            return
        z.hp -= dmg
        z.hit_flash = 1.0
        if crit:
            self.add_floater(z.x, z.y - z.radius - 24, f"¡CRÍTICO {round(dmg)}!", YELLOW, 1.2, True)
            self.burst(z.x, z.y, YELLOW, 7, 180, 3)
        elif dmg >= 120:
            self.add_floater(z.x, z.y - z.radius - 18, f"-{round(dmg)}", WHITE, 0.8)
        if knock and not z.boss:
            a = math.atan2(z.y - from_y, z.x - from_x)
            kb = 45 if z.kind in ("tank", "brute") else 155
            z.vx += math.cos(a) * kb
            z.vy += math.sin(a) * kb
        self.burst(z.x, z.y, (132, 204, 22), 3, 140, 3)
        if z.hp <= 0:
            self.kill_zombie(z, owner_id)

    def kill_zombie(self, z, owner_id):
        if z.dead:
            return
        z.dead = True
        self.burst(z.x, z.y, RED if z.boss else (101, 163, 13), 60 if z.boss else 16, 400 if z.boss else 230, 4)
        self.stains.append(Stain(z.x, z.y, z.radius * rand(1.1, 1.7), rand(0, math.tau), random.randint(65, 125)))
        if len(self.stains) > 130:
            self.stains.pop(0)
        SND.play("bossdie" if z.boss else "zombiedie", 392 if z.boss else random.randint(300, 420), 0.4 if z.boss else 0.22, "saw", 0.13, 60)
        owner = self.players[owner_id] if 0 <= owner_id < len(self.players) else None
        if owner and owner.alive:
            owner.score += z.points
            owner.kills += 1
            self.add_floater(z.x, z.y - z.radius - 10, f"+{z.points}", owner.color, 1.2, z.boss)
            if z.boss:
                owner.bosses += 1
        else:
            self.add_floater(z.x, z.y - z.radius - 10, f"+{z.points}", (156, 163, 175), 1.2, z.boss)
        if z.boss:
            self.boss_index += 1
            self.shake = max(self.shake, 16)
            if self.mode == "supervivencia":
                self.show_banner("¡BOSS DERROTADO!", "Modo Supervivencia: no hay botín. Sigues solo con tu pistola. ¡Aguanta la siguiente oleada!", ORANGE, 4.0)
                self.push_feed(f"{z.boss_name} derrotado por {owner.name if owner else 'la arena'}. Sin armas nuevas: solo pistola.")
            else:
                wp = self.weapon_pool[self.weapon_pool_idx % len(self.weapon_pool)]
                self.weapon_pool_idx += 1
                if self.weapon_pool_idx >= len(self.weapon_pool):
                    self.weapon_pool = random.sample(LEGENDARY, len(LEGENDARY))
                    self.weapon_pool_idx = 0
                self.pickups.append(Pickup(z.x, z.y, wp.copy()))
                self.show_banner("¡BOSS DERROTADO!", f"Ha soltado {wp.name}. Solo UN jugador podrá recogerla: ¡el primero en tocarla se la queda!", YELLOW, 4.0)
                self.push_feed(f"{z.boss_name} derrotado por {owner.name if owner else 'la arena'}. Botín: {wp.name} (solo para 1 jugador).")

    def fire(self, p):
        base = p.angle
        rar = rarity_of(p.weapon)
        crit_chance = 0.1 + {"rara": 0.05, "epica": 0.1, "legendaria": 0.15}.get(rar, 0)
        for i in range(p.weapon.count):
            off = (i - (p.weapon.count - 1) / 2) * (p.weapon.spread * 1.4) if p.weapon.count > 1 else rand(-p.weapon.spread, p.weapon.spread)
            a = base + off
            crit = random.random() < crit_chance
            self.bullets.append(Bullet(
                x=p.x + math.cos(base) * 26, y=p.y + math.sin(base) * 26,
                vx=math.cos(a) * p.weapon.speed, vy=math.sin(a) * p.weapon.speed,
                dmg=p.weapon.dmg * (2.4 if crit else 1), owner=p.idx,
                color=YELLOW if crit else p.weapon.color,
                r=p.weapon.bullet_r + (1 if crit else 0), piercing=p.weapon.piercing,
                explosive=p.weapon.explosive, life=p.weapon.life, crit=crit,
            ))
        p.recoil = 1.0
        p.muzzle = 1.0
        mx, my = p.x + math.cos(base) * 36, p.y + math.sin(base) * 36
        for _ in range(4):
            a = base + rand(-0.3, 0.3)
            s = rand(100, 260)
            life = rand(0.1, 0.25)
            self.particles.append(Particle(mx, my, math.cos(a) * s, math.sin(a) * s, life, life, random.choice([YELLOW, p.weapon.color]), rand(1.5, 3)))
        sa = base + math.pi / 2
        self.particles.append(Particle(p.x + math.cos(base) * 14, p.y + math.sin(base) * 14,
                                       math.cos(sa) * rand(90, 160), math.sin(sa) * rand(90, 160) - 55,
                                       0.55, 0.55, (251, 191, 36), 2.4, 300))
        wid = p.weapon.wid
        if wid in ("cazador", "riel"):
            SND.play("shoot_rail", 180, 0.18, "square", 0.12, 60)
        elif wid == "plasma":
            SND.play("shoot_plasma", 900, 0.16, "saw", 0.08, 200)
        elif wid in ("nova", "granadas", "bengala"):
            SND.play("shoot_boom", 140, 0.16, "square", 0.11, 50)
        elif wid in ("escopeta", "doble"):
            SND.play("shoot_shotgun", 160, 0.14, "square", 0.10, 55)
        else:
            SND.play("shoot", 700, 0.05, "square", 0.04, 220)

    def update(self, dt):
        if self.game_over:
            self.all_dead_t += dt
            if self.all_dead_t > 1.8 and not self.finished:
                self.finished = True
                self.results = self.final_results()
            return

        self.time += dt
        if self.banner:
            self.banner["t"] -= dt
            if self.banner["t"] <= 0:
                self.banner = None
        self.shake = max(0, self.shake - dt * 30)

        if self.phase == "announce":
            self.phase_t -= dt
            if self.phase_t <= 0:
                self.start_wave()
        elif self.phase == "intermission":
            self.phase_t -= dt
            if self.phase_t <= 0:
                self.start_wave()
        else:
            if self.queue:
                self.spawn_timer -= dt
                if self.spawn_timer <= 0:
                    self.spawn_timer = self.spawn_interval * rand(0.6, 1.3)
                    self.spawn_zombie(self.queue.pop(0))
                    if self.queue and random.random() < 0.3:
                        self.spawn_zombie(self.queue.pop(0))
            if not self.queue and not [z for z in self.zombies if not z.dead] and any(p.alive for p in self.players):
                self.phase = "intermission"
                self.phase_t = 3.8
                for p in self.players:
                    if p.alive:
                        p.hp = min(p.max_hp, p.hp + 25)
                self.show_banner(f"OLEADA {self.wave} SUPERADA", "Respiro de 4 segundos · +25 PV para los supervivientes · Siguiente oleada en camino…", (56, 189, 248))
                self.push_feed(f"Oleada {self.wave} superada. +25 PV para quien siga vivo.")
                SND.play("pickup", 659, 0.15, "square", 0.08)

        keys = pygame.key.get_pressed()
        for p in self.players:
            if not p.alive:
                continue
            p.hit_flash = max(0, p.hit_flash - dt * 4)
            p.recoil = max(0, p.recoil - dt * 7)
            p.muzzle = max(0, p.muzzle - dt * 10)
            mx = my = 0.0
            if p.idx == 0:
                if keys[pygame.K_w]:
                    my -= 1
                if keys[pygame.K_s]:
                    my += 1
                if keys[pygame.K_a]:
                    mx -= 1
                if keys[pygame.K_d]:
                    mx += 1
            else:
                if keys[pygame.K_UP]:
                    my -= 1
                if keys[pygame.K_DOWN]:
                    my += 1
                if keys[pygame.K_LEFT]:
                    mx -= 1
                if keys[pygame.K_RIGHT]:
                    mx += 1
            length = math.hypot(mx, my)
            if length > 0.1:
                speed = 205
                p.x += mx / length * speed * dt
                p.y += my / length * speed * dt
                p.walk += dt * 10
            p.x = clamp(p.x, 28, W - 28)
            p.y = clamp(p.y, 28, H - 28)

            solo = len(self.players) == 1
            mouse_aim = solo or p.idx == 1
            if mouse_aim:
                if INPUT.inside:
                    adx, ady = INPUT.mouse[0] - p.x, INPUT.mouse[1] - p.y
                    if adx * adx + ady * ady > 36:
                        p.angle = math.atan2(ady, adx)
                elif solo:
                    rot = (1 if keys[pygame.K_RIGHT] else 0) - (1 if keys[pygame.K_LEFT] else 0)
                    p.angle += rot * 4.2 * dt
            else:
                rot = (1 if keys[pygame.K_v] else 0) - (1 if keys[pygame.K_c] else 0)
                p.angle += rot * 4.2 * dt

            if solo:
                shooting = INPUT.left
            elif p.idx == 0:
                shooting = keys[pygame.K_LSHIFT] or keys[pygame.K_RSHIFT]
            else:
                shooting = INPUT.left or INPUT.right
            if shooting and (self.time - p.last_shot) * 1000 >= p.weapon.rate:
                p.last_shot = self.time
                self.fire(p)

        alive = self.alive_players()
        for z in self.zombies:
            if z.dead:
                continue
            z.spawn_t = min(1.0, z.spawn_t + dt * 2.4)
            z.hit_flash = max(0, z.hit_flash - dt * 5)
            z.wobble += dt * 5.5
            z.bite_cd -= dt
            z.shoot_cd -= dt
            z.charge_cd -= dt
            target, best = None, float("inf")
            for p in alive:
                d = dist2(z.x, z.y, p.x, p.y)
                if d < best:
                    best, target = d, p
            if not target:
                continue
            dx, dy = target.x - z.x, target.y - z.y
            dlen = math.hypot(dx, dy) or 1
            z.angle = math.atan2(dy, dx)

            if z.kind == "exploder":
                if dlen < 62 and z.fuse < 0:
                    z.fuse = 0.63
                if z.fuse >= 0:
                    z.fuse -= dt
                    if z.fuse < 0:
                        self.explode(z.x, z.y, 95, 85, True)
                        self.kill_zombie(z, -1)
                        continue

            speed_now = z.speed
            if z.boss:
                if z.charge_t > 0:
                    z.charge_t -= dt
                    speed_now = z.speed * 5.2
                elif z.charge_cd <= 0 and 140 < dlen < 520:
                    z.charge_t = 0.7
                    z.charge_cd = rand(4.5, 6.5)
                    self.burst(z.x, z.y, RED, 14, 220, 4)
                    self.add_floater(z.x, z.y - 60, "¡EMBESTIDA!", RED, 1.2, True)
                frac = z.hp / z.max_hp
                if not z.spawned50 and frac < 0.5:
                    z.spawned50 = True
                    for _ in range(4):
                        self.spawn_zombie("runner" if random.random() < 0.5 else "normal")
                    self.push_feed(f"{z.boss_name} invoca zombis al perder media vida.")
                if not z.spawned25 and frac < 0.25:
                    z.spawned25 = True
                    for _ in range(5):
                        self.spawn_zombie("exploder")
                    self.push_feed(f"{z.boss_name} está enfurecido: ¡explosivos en la arena!")

            mvx, mvy = dx / dlen * speed_now, dy / dlen * speed_now
            if z.kind == "spitter":
                if dlen < 190:
                    mvx, mvy = -dx / dlen * speed_now * 0.7, -dy / dlen * speed_now * 0.7
                if z.shoot_cd <= 0 and dlen < 400:
                    z.shoot_cd = rand(1.8, 2.5)
                    self.acids.append(Acid(z.x + math.cos(z.angle) * 20, z.y + math.sin(z.angle) * 20,
                                           math.cos(z.angle) * 276, math.sin(z.angle) * 276))
                    SND.play("acid", 500, 0.1, "sine", 0.04, 900)
            if z.boss and self.wave >= 10 and z.shoot_cd <= 0 and dlen < 460:
                z.shoot_cd = rand(2.4, 3.2)
                for i in (-1, 0, 1):
                    a = z.angle + i * 0.22
                    self.acids.append(Acid(z.x + math.cos(a) * 40, z.y + math.sin(a) * 40,
                                           math.cos(a) * 252, math.sin(a) * 252))
                SND.play("acid", 400, 0.12, "sine", 0.05, 900)

            z.x += (mvx + z.vx) * dt
            z.y += (mvy + z.vy) * dt
            z.vx *= 0.86
            z.vy *= 0.86
            z.x = clamp(z.x, 26, W - 26)
            z.y = clamp(z.y, 26, H - 26)
            if dlen < z.radius + target.radius + 4 and z.bite_cd <= 0 and z.kind != "exploder":
                z.bite_cd = 0.62
                self.damage_player(target, z.bite)

        zs = [z for z in self.zombies if not z.dead]
        for i in range(len(zs)):
            for j in range(i + 1, len(zs)):
                a, b = zs[i], zs[j]
                dx, dy = b.x - a.x, b.y - a.y
                d2v = dx * dx + dy * dy
                min_d = a.radius + b.radius - 4
                if 0.01 < d2v < min_d * min_d:
                    d = math.sqrt(d2v)
                    push = (min_d - d) / d * 0.5
                    a.x -= dx * push * 0.5
                    a.y -= dy * push * 0.5
                    b.x += dx * push * 0.5
                    b.y += dy * push * 0.5

        remove = set()
        for i, b in enumerate(self.bullets):
            b.x += b.vx * dt
            b.y += b.vy * dt
            b.life -= dt
            if b.life <= 0 or b.x < 8 or b.x > W - 8 or b.y < 8 or b.y > H - 8:
                if b.explosive > 0 and b.life <= 0:
                    self.explode(b.x, b.y, b.explosive + 25, b.dmg, False)
                remove.add(i)
                continue
            for z in self.zombies:
                if z.dead or z.zid in b.hit_ids:
                    continue
                if dist2(b.x, b.y, z.x, z.y) < (z.radius + b.r) ** 2:
                    b.hit_ids.add(z.zid)
                    if b.explosive > 0:
                        self.explode(b.x, b.y, b.explosive + 25, b.dmg, False)
                        remove.add(i)
                    else:
                        self.damage_zombie(z, b.dmg, b.owner, b.x - b.vx, b.y - b.vy, True, b.crit)
                    if not b.piercing:
                        remove.add(i)
                    break
        self.bullets = [b for i, b in enumerate(self.bullets) if i not in remove]

        keep = []
        for a in self.acids:
            a.x += a.vx * dt
            a.y += a.vy * dt
            a.life -= dt
            consumed = False
            if a.life > 0 and 10 < a.x < W - 10 and 10 < a.y < H - 10:
                for p in self.players:
                    if p.alive and dist2(a.x, a.y, p.x, p.y) < (p.radius + 6) ** 2:
                        self.damage_player(p, 12)
                        consumed = True
                        break
                if not consumed:
                    keep.append(a)
        self.acids = keep

        keep = []
        for pk in self.pickups:
            pk.t += dt
            picked = False
            for p in self.players:
                if p.alive and dist2(pk.x, pk.y, p.x, p.y) < 42 ** 2:
                    p.weapon = pk.weapon.copy()
                    p.weapons_got.append(pk.weapon.name)
                    self.burst(p.x, p.y, pk.weapon.color, 34, 260, 4)
                    self.add_floater(p.x, p.y - 46, pk.weapon.name.upper(), pk.weapon.color, 1.6, True)
                    SND.play("pickup", 784, 0.2, "square", 0.1)
                    self.show_banner(f"{p.name.upper()} OBTIENE {pk.weapon.name.upper()}", "Arma legendaria exclusiva. Nadie más podrá tenerla. Munición ilimitada.", pk.weapon.color, 4.0)
                    self.push_feed(f"{p.name} ha conseguido la única {pk.weapon.name}. ¡Enhorabuena!")
                    picked = True
                    break
            if not picked and pk.t < 26:
                keep.append(pk)
            elif not picked:
                self.push_feed(f"La {pk.weapon.name} se ha desvanecido en la niebla.")
        self.pickups = keep

        self.zombies = [z for z in self.zombies if not z.dead]

        for pt in self.particles:
            pt.x += pt.vx * dt
            pt.y += pt.vy * dt
            pt.vy += pt.grav * dt
            pt.vx *= 0.94
            pt.vy *= 0.94
            pt.life -= dt
        self.particles = [p for p in self.particles if p.life > 0]
        if len(self.particles) > 700:
            self.particles = self.particles[-700:]
        for f in self.floaters:
            f.y -= 42 * dt
            f.life -= dt
        self.floaters = [f for f in self.floaters if f.life > 0]

        if not any(p.alive for p in self.players) and not self.game_over:
            self.game_over = True
            self.all_dead_t = 0.0
            self.show_banner("FIN DE LA PARTIDA", "Todos los jugadores han caído. Guardando puntuaciones en el ranking…", RED, 4.0)

    def final_results(self):
        return sorted([{
            "name": p.name,
            "color": p.color,
            "score": p.score if p.alive else p.final_score,
            "kills": p.kills,
            "bosses": p.bosses,
            "weapons": list(p.weapons_got),
            "weapon": p.weapon.name,
            "alive": p.alive,
        } for p in self.players], key=lambda r: r["score"], reverse=True)

    def to_records(self, results):
        now = datetime.now().isoformat(timespec="seconds")
        return [{
            "playerName": r["name"],
            "mode": self.mode,
            "score": max(0, int(r["score"])),
            "waveReached": max(1, int(self.wave)),
            "zombiesKilled": int(r["kills"]),
            "bossesKilled": int(r["bosses"]),
            "weaponObtained": r["weapons"][-1] if r["weapons"] else (r["weapon"] if self.mode == "supervivencia" else None),
            "playersCount": self.cfg.count,
            "color": "#%02x%02x%02x" % r["color"],
            "note": "Superviviente de la arena" if r["alive"] else "Eliminado sin revivir",
            "createdAt": now,
        } for r in results]


# ----------------------------- DIBUJO -----------------------------
def build_background():
    surf = pygame.Surface((W, H))
    for y in range(H):
        t = y / H
        pygame.draw.line(surf, (int(31 - 18 * t), int(39 - 23 * t), int(27 - 15 * t)), (0, y), (W, y))
    cell = 50
    for x in range(0, W + 1, cell):
        color = (70, 95, 45) if x % 200 == 0 else (52, 70, 35)
        pygame.draw.line(surf, color, (x, 0), (x, H), 1)
    for y in range(0, H + 1, cell):
        color = (70, 95, 45) if y % 200 == 0 else (52, 70, 35)
        pygame.draw.line(surf, color, (0, y), (W, y), 1)
    for x in range(0, W + 1, cell):
        for y in range(0, H + 1, cell):
            pygame.draw.line(surf, (95, 130, 60), (x - 4, y), (x + 4, y), 1)
            pygame.draw.line(surf, (95, 130, 60), (x, y - 4), (x, y + 4), 1)
    for x in range(cell):
        text(surf, chr(65 + x), F_TINY, (130, 165, 85), x * cell + cell // 2, 18, center=True, shadow=False)
    for y in range(H // cell):
        text(surf, f"{y + 1:02d}", F_TINY, (130, 165, 85), 16, y * cell + cell // 2, center=True, shadow=False)
    pygame.draw.circle(surf, (80, 40, 40), (W // 2, H // 2), 150, 3)
    pygame.draw.circle(surf, (70, 100, 45), (W // 2, H // 2), 95, 2)
    return surf


BG_SURF = build_background()


def draw_world(game, shake_x, shake_y):
    world = pygame.Surface((W, H))
    world.blit(BG_SURF, (0, 0))
    for x, y, rot, length in game.decor:
        pts = [(x, y), (x + math.cos(rot) * length * 0.5, y + math.sin(rot) * length * 0.5),
               (x + math.cos(rot + 0.7) * length, y + math.sin(rot + 0.7) * length)]
        pygame.draw.lines(world, (10, 12, 9), False, pts, 2)
    for s in game.stains:
        st = pygame.Surface((int(s.r * 2.4), int(s.r * 1.6)), pygame.SRCALPHA)
        pygame.draw.ellipse(st, (74, 110, 20, s.alpha), st.get_rect())
        world.blit(st, (s.x - st.get_width() / 2, s.y - st.get_height() / 2))

    overlay = pygame.Surface((W, H), pygame.SRCALPHA)
    for p in game.players:
        if not p.alive:
            continue
        pts = [(p.x, p.y)]
        for i in range(13):
            a = p.angle - 0.32 + 0.64 * i / 12
            pts.append((p.x + math.cos(a) * 260, p.y + math.sin(a) * 260))
        pygame.draw.polygon(overlay, (*p.color, 28), pts)
    world.blit(overlay, (0, 0))

    for pk in game.pickups:
        pulse = 34 + math.sin(game.time * 8) * 4
        alpha = 110 if pk.t > 21 and int(game.time * 8) % 2 == 0 else 255
        s = pygame.Surface((130, 130), pygame.SRCALPHA)
        pygame.draw.circle(s, (*pk.weapon.color, alpha), (65, 65), int(pulse), 3)
        pygame.draw.circle(s, (0, 0, 0, int(alpha * 0.7)), (65, 65), 27)
        pygame.draw.rect(s, (*YELLOW, alpha), (50, 53, 30, 24), 2)
        world.blit(s, (pk.x - 65, pk.y - 65))
        text(world, pk.weapon.name.upper(), F_TINY, pk.weapon.color, pk.x, pk.y - 48, center=True)
        text(world, "1 JUGADOR · RECOGER", F_TINY, (254, 249, 195), pk.x, pk.y + 50, center=True)

    for z in game.zombies:
        draw_zombie(world, z)
    for a in game.acids:
        pygame.draw.circle(world, (74, 222, 128), (int(a.x), int(a.y)), 10)
        pygame.draw.circle(world, (187, 247, 208), (int(a.x), int(a.y)), 5)
    for b in game.bullets:
        pygame.draw.line(world, b.color, (b.x - b.vx * 0.018, b.y - b.vy * 0.018), (b.x, b.y), max(2, int(b.r)))
        pygame.draw.circle(world, b.color, (int(b.x), int(b.y)), int(b.r))
    for p in game.players:
        draw_player(world, p)
    for p in game.players:
        if p.alive:
            mouse_aim = len(game.players) == 1 or p.idx == 1
            target = INPUT.mouse if mouse_aim and INPUT.inside else None
            draw_reticle(world, p, target)
    for pt in game.particles:
        pygame.draw.circle(world, pt.color, (int(pt.x), int(pt.y)), max(1, int(pt.r)))
    for f in game.floaters:
        fnt = F_BIG if f.big else F_MED
        text(world, f.text, fnt, f.color, f.x, f.y, center=True)
    pygame.draw.rect(world, (63, 98, 18), (3, 3, W - 6, H - 6), 6)
    pygame.draw.rect(world, (239, 68, 68), (9, 9, W - 18, H - 18), 2)

    screen.fill(BG)
    screen.blit(world, (ARENA_X + shake_x, ARENA_Y + shake_y))


def draw_zombie(surf, z):
    scale = 0.4 + z.spawn_t * 0.6
    r = max(2, int(z.radius * scale))
    x, y = int(z.x), int(z.y)
    pygame.draw.ellipse(surf, (8, 10, 7), (x - r, y + int(r * 0.55), r * 2, int(r * 0.8)))
    wob = math.sin(z.wobble) * z.radius * 0.22
    for side in (-1, 1):
        a = z.angle + side * 0.55
        pygame.draw.circle(surf, z.dark, (int(x + math.cos(a) * z.radius), int(y + math.sin(a) * z.radius + wob * 0.3 * side)), max(2, int(r * 0.34)))
    body = (254, 249, 195) if z.hit_flash > 0.4 else z.color
    pygame.draw.circle(surf, body, (x, y), r)
    pygame.draw.circle(surf, z.dark, (x, y), int(r * 0.72))
    pygame.draw.circle(surf, body, (int(x - r * 0.12), int(y - r * 0.12)), int(r * 0.62))
    if z.kind in ("tank", "brute", "boss"):
        for i in range(6):
            a = i / 6 * math.tau + z.angle
            pygame.draw.polygon(surf, z.dark, [
                (x + math.cos(a) * z.radius * 0.95, y + math.sin(a) * z.radius * 0.95),
                (x + math.cos(a) * z.radius * 1.28, y + math.sin(a) * z.radius * 1.28),
                (x + math.cos(a + 0.35) * z.radius * 0.9, y + math.sin(a + 0.35) * z.radius * 0.9),
            ])
    if z.kind == "spitter":
        pygame.draw.circle(surf, (187, 247, 208), (int(x + math.cos(z.angle) * z.radius * 0.55), int(y + math.sin(z.angle) * z.radius * 0.55)), int(z.radius * 0.4))
    if z.kind == "exploder":
        blink = RED if z.fuse >= 0 and int(z.fuse * 20) % 2 == 0 else (253, 230, 138)
        pygame.draw.circle(surf, blink, (x, y), int(z.radius * 0.45))
        text(surf, "!", F_MED, (124, 45, 18), x, y, center=True, shadow=False)
    ex, ey = math.cos(z.angle), math.sin(z.angle)
    px, py = -ey, ex
    for side in (-1, 1):
        pygame.draw.circle(surf, (254, 240, 138), (int(x + ex * z.radius * 0.42 + px * z.radius * 0.3 * side), int(y + ey * z.radius * 0.42 + py * z.radius * 0.3 * side)), max(2, int(z.radius * 0.13)))
    pygame.draw.circle(surf, (26, 5, 5), (int(x + ex * z.radius * 0.62), int(y + ey * z.radius * 0.62)), max(2, int(z.radius * 0.2)))
    if z.hp < z.max_hp and not z.boss:
        wbar = z.radius * 2
        pygame.draw.rect(surf, (0, 0, 0), (x - wbar / 2, y - z.radius - 14, wbar, 5))
        pygame.draw.rect(surf, RED, (x - wbar / 2, y - z.radius - 14, wbar * max(0, z.hp / z.max_hp), 5))
    if z.boss:
        text(surf, z.boss_name, F_MED, (252, 165, 165), x, y - z.radius - 24, center=True)


def draw_player(surf, p):
    x, y = int(p.x), int(p.y)
    if not p.alive:
        pygame.draw.rect(surf, (87, 83, 78), (x - 13, y - 16, 26, 34), border_radius=10)
        text(surf, "RIP", F_SMALL, (41, 37, 36), x, y, center=True, shadow=False)
        text(surf, p.name, F_TINY, (168, 162, 158), x, y - 30, center=True)
        return
    pygame.draw.ellipse(surf, (8, 10, 7), (x - 16, y + 6, 36, 16))
    pygame.draw.circle(surf, p.color, (x, y), 23, 2)
    ca, sa = math.cos(p.angle), math.sin(p.angle)
    back = -p.recoil * 5
    base_x, base_y = x + ca * back, y + sa * back
    end_x, end_y = x + ca * (39 + back), y + sa * (39 + back)
    pygame.draw.line(surf, (17, 24, 39), (base_x, base_y), (end_x, end_y), 8)
    pygame.draw.line(surf, p.weapon.color, (x + ca * (30 + back), y + sa * (30 + back)), (end_x, end_y), 5)
    if p.muzzle > 0.05:
        s = pygame.Surface((44, 44), pygame.SRCALPHA)
        pygame.draw.circle(s, (*RARITY_COLORS[rarity_of(p.weapon)], int(255 * p.muzzle)), (22, 22), int(8 + p.muzzle * 8))
        surf.blit(s, (end_x - 22, end_y - 22))
    body = (255, 255, 255) if p.hit_flash > 0.4 else p.color
    pygame.draw.circle(surf, body, (x, y), p.radius)
    pygame.draw.circle(surf, p.dark, (x, y), int(p.radius * 0.66))
    pygame.draw.circle(surf, (15, 23, 42), (int(x + ca * 7), int(y + sa * 7)), 8)
    pygame.draw.circle(surf, p.color, (int(x + ca * 7 - 3), int(y + sa * 7 - 3)), 3)
    text(surf, p.name, F_SMALL, p.color, x, y - 45, center=True)
    pygame.draw.rect(surf, (0, 0, 0), (x - 20, y - 35, 40, 5))
    frac = max(0, p.hp / p.max_hp)
    pygame.draw.rect(surf, (74, 222, 128) if frac > 0.5 else YELLOW if frac > 0.25 else RED, (x - 20, y - 35, 40 * frac, 5))


def draw_reticle(surf, p, target):
    ca, sa = math.cos(p.angle), math.sin(p.angle)
    if target:
        rx = clamp(target[0], 22, W - 22)
        ry = clamp(target[1], 22, H - 22)
    else:
        rx, ry = p.x + ca * 126, p.y + sa * 126
    pygame.draw.line(surf, p.color, (p.x + ca * 30, p.y + sa * 30), (rx, ry), 1)
    pygame.draw.circle(surf, p.color, (int(rx), int(ry)), 15, 2)
    for dx1, dy1, dx2, dy2 in ((-24, 0, -9, 0), (9, 0, 24, 0), (0, -24, 0, -9), (0, 9, 0, 24)):
        pygame.draw.line(surf, p.color, (rx + dx1, ry + dy1), (rx + dx2, ry + dy2), 2)
    pygame.draw.circle(surf, p.color, (int(rx), int(ry)), 2)
    angle = round((math.degrees(p.angle) + 360) % 360)
    text(surf, f"P{p.idx + 1} · {angle}°", F_TINY, p.color, rx, ry - 30, center=True)


def draw_hud(game):
    for p in game.players:
        x = 20 if p.idx == 0 else 410
        rect = pygame.Rect(x, 12, 380, 82)
        pygame.draw.rect(screen, (15, 19, 14), rect, border_radius=14)
        pygame.draw.rect(screen, p.color if p.alive else (70, 70, 65), rect, 2, border_radius=14)
        pygame.draw.circle(screen, p.color, (x + 20, 32), 7)
        text(screen, p.name, F_MED, WHITE, x + 36, 20)
        status = "VIVO" if p.alive else "ELIMINADO"
        text(screen, status, F_TINY, LIME if p.alive else RED, x + 300, 24)
        score = p.score if p.alive else p.final_score
        text(screen, f"{score:,} pts".replace(",", "."), F_BIG, p.color if p.alive else (150, 150, 145), x + 18, 42)
        rar = rarity_of(p.weapon)
        weapon_line = f"{RARITY_LABEL[rar]} · {p.weapon.name} · {round(p.weapon.dmg)} daño · {(1000 / p.weapon.rate):.1f}/s · ∞"
        text(screen, weapon_line[:54], F_TINY, RARITY_COLORS[rar], x + 18, 74)
        if p.alive:
            frac = p.hp / p.max_hp
            draw_bar(screen, x + 210, 65, 150, 10, frac, (74, 222, 128) if frac > 0.5 else YELLOW if frac > 0.25 else RED)
            text(screen, f"{round(p.hp)}/100 PV", F_TINY, MUTED, x + 210, 46)
        else:
            text(screen, "Sin revivir · marcador congelado", F_TINY, RED, x + 210, 48)

    panel = pygame.Rect(810, 12, 450, 82)
    pygame.draw.rect(screen, (15, 19, 14), panel, border_radius=14)
    mode_color = LIME if game.mode == "arsenal" else ORANGE
    text(screen, f"{game.cfg.mode.upper()} · OLEADA {max(1, game.wave)}", F_MED, mode_color, 828, 22)
    text(screen, f"Zombis: {len(game.zombies) + len(game.queue)}", F_SMALL, WHITE, 828, 52)
    if game.mode == "supervivencia":
        total = int(game.time)
        text(screen, f"Tiempo: {total // 60}:{total % 60:02d}", F_SMALL, ORANGE, 1010, 52)
    else:
        text(screen, "J1: C/V + SHIFT · J2: ratón" if game.cfg.count == 2 else "Munición ∞", F_TINY, MUTED, 1010, 56)
    text(screen, "P / ESC: pausa · M: sonido", F_TINY, MUTED, 828, 76)

    if game.phase == "intermission":
        pygame.draw.rect(screen, (19, 48, 63), (20, 105, 1240, 40), border_radius=12)
        text(screen, f"OLEADA SUPERADA · Siguiente en {max(0, math.ceil(game.phase_t))} s · +25 PV", F_MED, (125, 211, 252), 640, 125, center=True)
    else:
        boss = next((z for z in game.zombies if z.boss and not z.dead), None)
        if boss:
            pygame.draw.rect(screen, (60, 12, 12), (20, 105, 1240, 40), border_radius=12)
            text(screen, boss.boss_name, F_MED, (252, 165, 165), 32, 113)
            draw_bar(screen, 400, 116, 840, 16, boss.hp / boss.max_hp, RED)
        else:
            mode_txt = "SUPERVIVENCIA: SOLO PISTOLA" if game.mode == "supervivencia" else f"ARSENAL · {game.cfg.count} JUGADOR{'ES' if game.cfg.count == 2 else ''}"
            text(screen, mode_txt, F_TINY, MUTED, 24, 116)

    text(screen, "CRÓNICA DE LA ARENA", F_TINY, (120, 135, 110), 22, 794)
    for i, msg in enumerate(game.feed[:3]):
        text(screen, msg[:150], F_TINY, LIME if i == 0 else MUTED, 22, 818 + i * 20)

    if game.banner:
        s = pygame.Surface((W, 150), pygame.SRCALPHA)
        s.fill((0, 0, 0, 175))
        screen.blit(s, (ARENA_X, ARENA_Y + 220))
        text(screen, game.banner["title"], F_BIG, game.banner["color"], SCREEN_W // 2, ARENA_Y + 262, center=True)
        text(screen, game.banner["sub"][:150], F_SMALL, WHITE, SCREEN_W // 2, ARENA_Y + 310, center=True)


# ----------------------------- PANTALLAS -----------------------------
def draw_intro(t):
    screen.fill((4, 6, 5))
    pygame.draw.circle(screen, (185, 210, 170), (1000, 150), 80)
    random.seed(7)
    for i in range(22):
        bw = random.randint(40, 100)
        bh = random.randint(80, 280)
        x = i * 65 - 20
        pygame.draw.rect(screen, (12, 18, 15), (x, SCREEN_H - 260 - bh, bw, bh + 260))
        for wy in range(SCREEN_H - 240 - bh, SCREEN_H - 280, 30):
            if (i + wy // 30) % 4 == 0:
                pygame.draw.rect(screen, (50, 75, 40), (x + 14, wy, 10, 14))
    random.seed()
    fog = pygame.Surface((SCREEN_W, SCREEN_H), pygame.SRCALPHA)
    for i in range(7):
        fx = int((i * 230 + t * (20 + i * 3)) % (SCREEN_W + 400)) - 200
        fy = 600 + int(math.sin(t * 0.8 + i) * 28)
        pygame.draw.circle(fog, (180, 220, 170, 24), (fx, fy), 150)
    screen.blit(fog, (0, 0))
    for i in range(4):
        local = (t * 0.22 + i * 0.23) % 1.0
        zy = 770 - local * 340
        zx = 170 + i * 310
        alpha = int(255 * min(1, local * 5) * min(1, (1 - local) * 4))
        s = pygame.Surface((150, 210), pygame.SRCALPHA)
        pygame.draw.circle(s, (15, 25, 16, alpha), (75, 45), 30)
        pygame.draw.polygon(s, (15, 25, 16, alpha), [(35, 210), (45, 85), (105, 85), (115, 210)])
        pygame.draw.polygon(s, (15, 25, 16, alpha), [(45, 100), (0, 60), (12, 45), (58, 80)])
        pygame.draw.polygon(s, (15, 25, 16, alpha), [(105, 100), (150, 60), (138, 45), (92, 80)])
        pygame.draw.circle(s, (190, 242, 100, alpha), (63, 42), 5)
        pygame.draw.circle(s, (190, 242, 100, alpha), (87, 42), 5)
        screen.blit(s, (zx - 75, zy - 100))
    if t % 4.2 > 3.95:
        flash = pygame.Surface((SCREEN_W, SCREEN_H), pygame.SRCALPHA)
        flash.fill((255, 255, 255, 110))
        screen.blit(flash, (0, 0))
    if t > 0.5:
        text(screen, "LA ARENA HA DESPERTADO", F_MED, (248, 113, 113), SCREEN_W // 2, 190, center=True)
    if t > 0.9:
        scale = min(1.0, 0.7 + (t - 0.9) * 0.9)
        title = F_TITLE.render("ZOMBIE ARENA", True, LIME)
        w, h = int(title.get_width() * scale), int(title.get_height() * scale)
        title = pygame.transform.smoothscale(title, (w, h))
        screen.blit(title, title.get_rect(center=(SCREEN_W // 2, 320)))
        text(screen, "ARSENAL · SUPERVIVENCIA", F_BIG, RED, SCREEN_W // 2, 405, center=True)
    if t > 1.5:
        text(screen, "Dos modos · Bosses · 7 armas legendarias · Récords por modo", F_MED, (230, 240, 220), SCREEN_W // 2, 470, center=True)
    if t > 2.2:
        text(screen, "ENTER o CLIC para entrar · se salta automáticamente", F_SMALL, (210, 220, 200), SCREEN_W // 2, 720, center=True)
    text(screen, "Python + Pygame", F_TINY, (120, 140, 110), SCREEN_W // 2, 840, center=True, shadow=False)


def draw_menu(state):
    screen.fill(BG)
    for i in range(30):
        pygame.draw.circle(screen, (18, 26, 17), ((i * 97) % SCREEN_W, 100 + (i * 53) % 700), 40 + (i % 4) * 14)
    text(screen, "ZOMBIE ARENA", F_HUGE, LIME, 40, 28)
    text(screen, "Elige modo, escribe tu nombre y pulsa ENTER para jugar", F_SMALL, MUTED, 44, 100)

    mp = pygame.mouse.get_pos()
    text(screen, "MODO DE JUEGO", F_MED, LIME, 44, 142)
    arsenal_rect = pygame.Rect(40, 176, 370, 132)
    surv_rect = pygame.Rect(430, 176, 370, 132)
    for rect, mode, label, color in ((arsenal_rect, "arsenal", "ARSENAL", LIME), (surv_rect, "supervivencia", "SUPERVIVENCIA", ORANGE)):
        selected = state["mode"] == mode
        pygame.draw.rect(screen, (25, 33, 22) if selected else (15, 20, 14), rect, border_radius=16)
        pygame.draw.rect(screen, color if selected else (65, 75, 60), rect, 3 if selected else 1, border_radius=16)
        text(screen, label, F_BIG, color, rect.x + 18, rect.y + 16)
        if mode == "arsenal":
            lines = ["1 o 2 jugadores · armas aleatorias", "Rarezas, críticos y bosses con", "1 de las 7 armas legendarias."]
        else:
            lines = ["Solitario · solo pistola", "Sin armas de ronda ni botín de boss.", "Aguanta todas las oleadas que puedas."]
        for i, line in enumerate(lines):
            text(screen, line, F_TINY, MUTED, rect.x + 20, rect.y + 62 + i * 21, shadow=False)
    text(screen, "Teclas 1 / 2 para cambiar de modo", F_TINY, (110, 125, 100), 44, 316, shadow=False)

    y = 350
    if state["mode"] == "arsenal":
        text(screen, "JUGADORES", F_MED, LIME, 44, y)
        b1 = pygame.Rect(40, y + 34, 180, 46)
        b2 = pygame.Rect(232, y + 34, 180, 46)
        draw_button(screen, b1, "1 JUGADOR (F1)", F_SMALL, mp, state["players"] == 1)
        draw_button(screen, b2, "2 JUGADORES (F2)", F_SMALL, mp, state["players"] == 2)
        state["buttons"]["p1"], state["buttons"]["p2"] = b1, b2
        y += 96
        if state["players"] == 2:
            text(screen, "CONTROLES DEL DÚO", F_MED, LIME, 44, y)
            c1 = pygame.Rect(40, y + 34, 370, 48)
            c2 = pygame.Rect(430, y + 34, 370, 48)
            draw_button(screen, c1, "2 TECLADOS + RATONES (F3)", F_SMALL, mp, state["control"] == "raton")
            draw_button(screen, c2, "CLÁSICO POR TECLAS (F4)", F_SMALL, mp, state["control"] == "teclas")
            state["buttons"]["c1"], state["buttons"]["c2"] = c1, c2
            y += 94
            if state["control"] == "raton":
                note = "Los ratones USB comparten un único puntero: ambos apuntan al mismo punto. P1 dispara con clic izquierdo y P2 con clic derecho. Cada uno se mueve con su teclado."
                for i in range(0, len(note), 95):
                    text(screen, note[i:i + 95], F_TINY, (250, 220, 140), 44, y + (i // 95) * 20, shadow=False)
                y += 62
    else:
        pygame.draw.rect(screen, (50, 31, 18), (40, y, 760, 58), border_radius=12)
        text(screen, "SUPERVIVENCIA: 1 jugador · solo pistola · sin armas de boss", F_MED, ORANGE, 58, y + 16)
        y += 80

    text(screen, "NOMBRE" + ("S" if state["players"] == 2 and state["mode"] == "arsenal" else ""), F_MED, LIME, 44, y)
    y += 32
    state["buttons"]["name0"] = pygame.Rect(40, y, 370 if state["mode"] == "arsenal" and state["players"] == 2 else 760, 54)
    name_rects = [state["buttons"]["name0"]]
    if state["mode"] == "arsenal" and state["players"] == 2:
        state["buttons"]["name1"] = pygame.Rect(430, y, 370, 54)
        name_rects.append(state["buttons"]["name1"])
    for i, rect in enumerate(name_rects):
        active = state["focus"] == i
        pygame.draw.rect(screen, (10, 14, 10), rect, border_radius=12)
        pygame.draw.rect(screen, LIME if active else (80, 95, 70), rect, 2, border_radius=12)
        shown = state["names"][i] + ("_" if active and int(pygame.time.get_ticks() / 500) % 2 == 0 else "")
        text(screen, shown or f"Jugador {i + 1}", F_MED, WHITE, rect.x + 16, rect.y + 14)
        text(screen, f"P{i + 1}", F_TINY, (56, 189, 248) if i == 0 else (248, 113, 113), rect.right - 34, rect.y + 20)
    y += 76

    start_rect = pygame.Rect(40, y, 760, 64)
    draw_button(screen, start_rect, "COMENZAR LA PARTIDA · ENTER", F_BIG, mp, True, base=(140, 24, 24), border=RED, fg=WHITE)
    state["buttons"]["start"] = start_rect
    y += 84

    if state["mode"] == "supervivencia":
        controls = ["WASD mover · RATÓN girar · CLIC IZQUIERDO disparar", "Solo pistola. Los bosses no sueltan armas."]
    elif state["players"] == 1:
        controls = ["WASD mover · RATÓN girar · CLIC IZQUIERDO disparar", "Arma nueva cada ronda. Las legendarias se conservan."]
    else:
        controls = ["J1: WASD + C/V girar + SHIFT disparar", "J2: FLECHAS mover + RATÓN girar y CLIC IZQUIERDO disparar"]
    for i, line in enumerate(controls):
        text(screen, line, F_TINY, MUTED, 44, y + i * 22, shadow=False)

    panel = pygame.Rect(850, 28, 400, 790)
    pygame.draw.rect(screen, (18, 16, 10), panel, border_radius=18)
    pygame.draw.rect(screen, (110, 90, 40), panel, 2, border_radius=18)
    text(screen, "HALL DE LA FAMA", F_BIG, YELLOW, 878, 50)
    mode_label = "ARSENAL" if state["mode"] == "arsenal" else "SUPERVIVENCIA"
    text(screen, f"Ranking: {mode_label}", F_SMALL, LIME if state["mode"] == "arsenal" else ORANGE, 878, 92)
    stats = mode_stats(state["records"], state["mode"])
    text(screen, f"Récord: {stats['best']:,} · Mejor oleada: {stats['wave']}".replace(",", "."), F_TINY, MUTED, 878, 120, shadow=False)
    rows = best_rows(state["records"], state["mode"], 11)
    if not rows:
        text(screen, "Aún no hay récords en este modo.", F_SMALL, WHITE, 878, 170)
        text(screen, "Sé el primero en grabar tu nombre.", F_TINY, MUTED, 878, 200, shadow=False)
    for i, r in enumerate(rows):
        yy = 158 + i * 57
        bg = (48, 42, 20) if i == 0 else (25, 25, 20)
        pygame.draw.rect(screen, bg, (866, yy, 368, 49), border_radius=10)
        text(screen, f"{i + 1}", F_MED, YELLOW if i == 0 else MUTED, 880, yy + 12)
        name = str(r.get("playerName", "Jugador"))[:17]
        text(screen, name, F_SMALL, WHITE, 918, yy + 6)
        text(screen, f"Oleada {r.get('waveReached', 1)} · {r.get('zombiesKilled', 0)} bajas", F_TINY, MUTED, 918, yy + 28, shadow=False)
        text(screen, f"{int(r.get('score', 0)):,}".replace(",", "."), F_MED, YELLOW if i == 0 else LIME, 1210, yy + 13)
    text(screen, "M: sonido · ENTER: jugar · ESC: salir", F_TINY, MUTED, 878, 800, shadow=False)


def draw_pause():
    overlay = pygame.Surface((W, H), pygame.SRCALPHA)
    overlay.fill((0, 0, 0, 190))
    screen.blit(overlay, (ARENA_X, ARENA_Y))
    text(screen, "PAUSA", F_HUGE, WHITE, SCREEN_W // 2, ARENA_Y + 170, center=True)
    text(screen, "La horda espera… pero no por mucho.", F_MED, MUTED, SCREEN_W // 2, ARENA_Y + 240, center=True)
    text(screen, "P / ESC: seguir · R: reiniciar · M: sonido", F_MED, LIME, SCREEN_W // 2, ARENA_Y + 300, center=True)
    text(screen, "ENTER: volver al menú", F_SMALL, WHITE, SCREEN_W // 2, ARENA_Y + 345, center=True)


def draw_game_over(game, saved):
    overlay = pygame.Surface((W, H), pygame.SRCALPHA)
    overlay.fill((0, 0, 0, 210))
    screen.blit(overlay, (ARENA_X, ARENA_Y))
    cx = SCREEN_W // 2
    title = f"AGUANTASTE {game.wave} OLEADAS" if game.mode == "supervivencia" else "FIN DE LA PARTIDA"
    text(screen, title, F_BIG, RED, cx, ARENA_Y + 55, center=True)
    text(screen, "Nadie revive. Tu marcador queda en el ranking del modo.", F_SMALL, MUTED, cx, ARENA_Y + 95, center=True)
    if saved == 1:
        text(screen, "Puntuación guardada en el Hall de la Fama", F_SMALL, LIME, cx, ARENA_Y + 125, center=True)
    elif saved == 2:
        text(screen, "No se pudo guardar el archivo de récords", F_SMALL, RED, cx, ARENA_Y + 125, center=True)
    for i, r in enumerate(game.results or []):
        yy = ARENA_Y + 165 + i * 84
        pygame.draw.rect(screen, (25, 29, 22), (cx - 300, yy, 600, 70), border_radius=14)
        pygame.draw.rect(screen, r["color"], (cx - 300, yy, 600, 70), 2, border_radius=14)
        text(screen, f"{i + 1}", F_BIG, YELLOW if i == 0 else MUTED, cx - 270, yy + 17)
        text(screen, r["name"], F_MED, WHITE, cx - 220, yy + 10)
        text(screen, f"{r['kills']} bajas · {r['bosses']} boss(es) · {r['weapon']}", F_TINY, MUTED, cx - 220, yy + 42, shadow=False)
        text(screen, f"{r['score']:,}".replace(",", "."), F_BIG, r["color"], cx + 280, yy + 17)
    text(screen, "R: revancha con la misma configuración · ENTER: menú y ranking", F_MED, LIME, cx, ARENA_Y + 500, center=True)


# ----------------------------- BUCLE PRINCIPAL -----------------------------
def main():
    state = {
        "scene": "intro",
        "intro_t": 0.0,
        "mode": "arsenal",
        "players": 1,
        "control": "raton",
        "names": ["Jugador 1", "Jugador 2"],
        "focus": None,
        "records": load_records(),
        "buttons": {},
    }
    game = None
    paused = False
    save_status = 0

    def start_game():
        nonlocal game, paused, save_status
        count = state["players"] if state["mode"] == "arsenal" else 1
        names = [(state["names"][i].strip()[:20] or f"Jugador {i + 1}") for i in range(count)]
        cfg = Config(state["mode"], names, count, state["control"] if count == 2 else "raton")
        game = Game(cfg)
        paused = False
        save_status = 0
        state["scene"] = "playing"
        INPUT.left = INPUT.right = False

    running = True
    while running:
        dt = min(0.05, clock.tick(FPS) / 1000.0)
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                running = False
            elif event.type == pygame.KEYDOWN:
                if event.key == pygame.K_m:
                    SND.muted = not SND.muted
                if state["scene"] == "intro":
                    if state["intro_t"] > 0.4:
                        state["scene"] = "menu"
                elif state["scene"] == "menu":
                    if state["focus"] is not None:
                        idx = state["focus"]
                        if event.key == pygame.K_BACKSPACE:
                            state["names"][idx] = state["names"][idx][:-1]
                        elif event.key in (pygame.K_RETURN, pygame.K_KP_ENTER, pygame.K_ESCAPE, pygame.K_TAB):
                            state["focus"] = None
                        elif event.unicode and event.unicode.isprintable() and len(state["names"][idx]) < 20:
                            state["names"][idx] += event.unicode
                    else:
                        if event.key == pygame.K_1:
                            state["mode"] = "arsenal"
                        elif event.key == pygame.K_2:
                            state["mode"] = "supervivencia"
                            state["players"] = 1
                        elif event.key == pygame.K_F1 and state["mode"] == "arsenal":
                            state["players"] = 1
                        elif event.key == pygame.K_F2 and state["mode"] == "arsenal":
                            state["players"] = 2
                        elif event.key == pygame.K_F3 and state["mode"] == "arsenal":
                            state["control"] = "raton"
                        elif event.key == pygame.K_F4 and state["mode"] == "arsenal":
                            state["control"] = "teclas"
                        elif event.key in (pygame.K_RETURN, pygame.K_KP_ENTER):
                            start_game()
                        elif event.key == pygame.K_ESCAPE:
                            running = False
                elif state["scene"] == "playing" and game:
                    if event.key in (pygame.K_p, pygame.K_ESCAPE):
                        paused = not paused
                    elif event.key == pygame.K_r:
                        start_game()
                    elif event.key == pygame.K_RETURN and paused:
                        state["scene"] = "menu"
                        state["records"] = load_records()
                        paused = False
                elif state["scene"] == "gameover" and game:
                    if event.key == pygame.K_r:
                        start_game()
                    elif event.key in (pygame.K_RETURN, pygame.K_KP_ENTER, pygame.K_ESCAPE):
                        state["scene"] = "menu"
                        state["records"] = load_records()
            elif event.type == pygame.MOUSEBUTTONDOWN:
                if state["scene"] == "intro":
                    if state["intro_t"] > 0.4:
                        state["scene"] = "menu"
                elif state["scene"] == "menu":
                    pos = event.pos
                    state["focus"] = None
                    for key, rect in state["buttons"].items():
                        if not rect.collidepoint(pos):
                            continue
                        if key == "p1" and state["mode"] == "arsenal":
                            state["players"] = 1
                        elif key == "p2" and state["mode"] == "arsenal":
                            state["players"] = 2
                        elif key == "c1":
                            state["control"] = "raton"
                        elif key == "c2":
                            state["control"] = "teclas"
                        elif key == "start":
                            start_game()
                        elif key == "name0":
                            state["focus"] = 0
                        elif key == "name1" and state["mode"] == "arsenal" and state["players"] == 2:
                            state["focus"] = 1
                    if arsenal_rect.collidepoint(pos):
                        state["mode"] = "arsenal"
                    elif surv_rect.collidepoint(pos):
                        state["mode"] = "supervivencia"
                        state["players"] = 1
                        state["focus"] = None

        if state["scene"] == "intro":
            state["intro_t"] += dt
            if state["intro_t"] > 6.5:
                state["scene"] = "menu"
            draw_intro(state["intro_t"])
        elif state["scene"] == "menu":
            draw_menu(state)
        elif state["scene"] in ("playing", "gameover") and game:
            mx, my = pygame.mouse.get_pos()
            local = (mx - ARENA_X, my - ARENA_Y)
            INPUT.mouse = local
            INPUT.inside = 0 <= local[0] <= W and 0 <= local[1] <= H
            if state["scene"] == "playing" and not paused:
                buttons = pygame.mouse.get_pressed(3)
                INPUT.left = bool(buttons[0]) and INPUT.inside
                INPUT.right = bool(buttons[2]) and INPUT.inside
                game.update(dt)
            else:
                INPUT.left = INPUT.right = False
            sx = random.uniform(-game.shake, game.shake) * 0.4 if game.shake > 0.2 else 0
            sy = random.uniform(-game.shake, game.shake) * 0.4 if game.shake > 0.2 else 0
            draw_world(game, sx, sy)
            draw_hud(game)
            if paused:
                draw_pause()
            if game.finished and state["scene"] == "playing":
                state["scene"] = "gameover"
                entries = game.to_records(game.results)
                state["records"] = load_records() + entries
                save_status = 1 if save_records(state["records"]) else 2
            if state["scene"] == "gameover":
                draw_game_over(game, save_status)
        pygame.display.flip()

    pygame.quit()


if __name__ == "__main__":
    main()
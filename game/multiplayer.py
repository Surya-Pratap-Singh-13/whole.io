import re
import secrets
import threading
import time
from dataclasses import dataclass, field

from .skins import VALID_SKINS

ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
MAX_ROOM_PLAYERS = 8
PLAYER_STALE_SECONDS = 15.0
ROOM_IDLE_SECONDS = 600.0
MAX_EATEN_LOG = 8000

MODE_DURATIONS = {
    'classic': 120.0,
    'blitz': 60.0,
    'endless': 0.0,
}

VALID_MODES = {'classic', 'blitz', 'endless'}
VALID_DIFFICULTIES = {'easy', 'normal', 'hard', 'extreme'}
VALID_MAPS = {'metro', 'cyberpunk', 'desert', 'medieval', 'dockyard'}
VALID_SKIN_STYLES = {'swirl', 'pulse', 'double', 'rainbow'}
HEX_COLOR_RE = re.compile(r'^#[0-9a-fA-F]{6}$')


class MultiplayerError(Exception):
    """Domain error raised for invalid multiplayer room actions."""

    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.message = message
        self.status = status


@dataclass
class RoomPlayer:
    client_id: str
    name: str
    skin: str
    custom_skin: dict | None = None
    is_host: bool = False
    ready: bool = False
    x: float = 1200.0
    y: float = 1200.0
    vx: float = 0.0
    vy: float = 0.0
    mass: float = 0.0
    radius: float = 24.0
    max_radius: float = 24.0
    score: int = 0
    objects_eaten: int = 0
    holes_eaten: int = 0
    alive: bool = True
    is_titan: bool = False
    spawn_index: int = 0
    joined_at: float = field(default_factory=time.monotonic)
    last_seen: float = field(default_factory=time.monotonic)

    def to_dict(self, now: float) -> dict:
        return {
            'id': self.client_id,
            'name': self.name,
            'skin': self.skin,
            'custom_skin': self.custom_skin,
            'is_host': self.is_host,
            'ready': self.ready,
            'connected': (now - self.last_seen) <= PLAYER_STALE_SECONDS,
            'x': round(self.x, 2),
            'y': round(self.y, 2),
            'vx': round(self.vx, 2),
            'vy': round(self.vy, 2),
            'mass': round(self.mass, 2),
            'radius': round(self.radius, 2),
            'max_radius': round(self.max_radius, 2),
            'score': self.score,
            'objects_eaten': self.objects_eaten,
            'holes_eaten': self.holes_eaten,
            'alive': self.alive,
            'is_titan': self.is_titan,
            'spawn_index': self.spawn_index,
            'age_ms': round(max(0.0, (now - self.last_seen) * 1000.0), 1),
        }


@dataclass
class MultiplayerRoom:
    code: str
    host_id: str
    mode: str
    difficulty: str
    map_id: str
    fill_bots: bool
    seed: int
    status: str = 'waiting'  # waiting | playing | finished
    created_at: float = field(default_factory=time.monotonic)
    updated_at: float = field(default_factory=time.monotonic)
    started_at: float = 0.0
    duration_seconds: float = 120.0
    players: dict[str, RoomPlayer] = field(default_factory=dict)
    bots: list[dict] = field(default_factory=list)
    bots_updated_at: float = 0.0
    event_seq: int = 0
    eaten_events: list[tuple[int, int, str]] = field(default_factory=list)
    eaten_set: set[int] = field(default_factory=set)
    elimination_events: list[tuple[int, dict]] = field(default_factory=list)
    next_spawn_index: int = 0

    def time_remaining(self, now: float) -> float:
        if self.status != 'playing':
            return 0.0 if self.status == 'finished' else self.duration_seconds
        if self.duration_seconds <= 0:
            return 0.0
        elapsed = max(0.0, now - self.started_at)
        return max(0.0, self.duration_seconds - elapsed)

    def refresh_lifecycle(self, now: float) -> None:
        if (
            self.status == 'playing'
            and self.duration_seconds > 0
            and (now - self.started_at) >= self.duration_seconds
        ):
            self.status = 'finished'
            self.updated_at = now

    def promote_host_if_needed(self, now: float) -> None:
        host = self.players.get(self.host_id)
        if host and (now - host.last_seen) <= PLAYER_STALE_SECONDS:
            return
        candidates = sorted(self.players.values(), key=lambda p: p.joined_at)
        for p in candidates:
            p.is_host = False
        active = [p for p in candidates if (now - p.last_seen) <= PLAYER_STALE_SECONDS]
        new_host = active[0] if active else (candidates[0] if candidates else None)
        if new_host:
            new_host.is_host = True
            new_host.ready = True
            self.host_id = new_host.client_id

    def to_dict(self, now: float, since_seq: int = 0) -> dict:
        self.refresh_lifecycle(now)
        self.promote_host_if_needed(now)

        ordered_players = sorted(
            self.players.values(),
            key=lambda p: (-p.score, p.joined_at) if self.status != 'waiting' else (0 if p.is_host else 1, p.joined_at),
        )
        eaten_delta = [
            {'obj_id': obj_id, 'by': by_id}
            for seq, obj_id, by_id in self.eaten_events
            if seq > since_seq
        ]
        elim_delta = [
            ev
            for seq, ev in self.elimination_events
            if seq > since_seq
        ]
        return {
            'code': self.code,
            'host_id': self.host_id,
            'mode': self.mode,
            'difficulty': self.difficulty,
            'map_id': self.map_id,
            'fill_bots': self.fill_bots,
            'seed': self.seed,
            'status': self.status,
            'duration_seconds': self.duration_seconds,
            'time_remaining': round(self.time_remaining(now), 2),
            'elapsed': round(max(0.0, now - self.started_at), 2) if self.started_at else 0.0,
            'max_players': MAX_ROOM_PLAYERS,
            'players': [p.to_dict(now) for p in ordered_players],
            'bots': self.bots,
            'bots_age_ms': round(max(0.0, (now - self.bots_updated_at) * 1000.0), 1) if self.bots_updated_at else 0.0,
            'event_seq': self.event_seq,
            'eaten_delta': eaten_delta,
            'eliminations': elim_delta,
        }


class RoomManager:
    """Thread-safe in-memory coordinator for real-time multiplayer rooms."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._rooms: dict[str, MultiplayerRoom] = {}

    def reset(self) -> None:
        with self._lock:
            self._rooms.clear()

    def _prune_stale_rooms(self, now: float) -> None:
        stale_codes = [
            code
            for code, room in self._rooms.items()
            if not room.players or (now - room.updated_at) > ROOM_IDLE_SECONDS
        ]
        for code in stale_codes:
            del self._rooms[code]

    def _generate_code(self) -> str:
        for _ in range(30):
            code = ''.join(secrets.choice(ROOM_CODE_ALPHABET) for _ in range(6))
            if code not in self._rooms:
                return code
        raise MultiplayerError('Could not allocate room code.', status=503)

    @staticmethod
    def _clean_name(name: str) -> str:
        cleaned = (name or '').strip()[:24]
        return cleaned or 'Void Walker'

    @staticmethod
    def _clean_skin(skin: str) -> str:
        return skin if skin in VALID_SKINS else 'cyan'

    @staticmethod
    def _clean_custom_skin(raw: dict | None) -> dict | None:
        if not isinstance(raw, dict):
            return None
        ring = str(raw.get('ring', '#38bdf8')).strip()
        inner = str(raw.get('inner', '#f472b6')).strip()
        pit = str(raw.get('pit', '#0f172a')).strip()
        glow = str(raw.get('glow', ring)).strip()
        style = str(raw.get('style', 'swirl')).strip()
        if not HEX_COLOR_RE.match(ring):
            ring = '#38bdf8'
        if not HEX_COLOR_RE.match(inner):
            inner = '#f472b6'
        if not HEX_COLOR_RE.match(pit):
            pit = '#0f172a'
        if not HEX_COLOR_RE.match(glow):
            glow = ring
        if style not in VALID_SKIN_STYLES:
            style = 'swirl'
        return {
            'ring': ring.lower(),
            'glow': glow.lower(),
            'inner': inner.lower(),
            'pit': pit.lower(),
            'style': style,
        }

    @staticmethod
    def _clean_client_id(client_id: str) -> str:
        cleaned = (client_id or '').strip()[:64]
        if len(cleaned) < 4:
            raise MultiplayerError('Valid client_id is required.', status=400)
        return cleaned

    def list_public_rooms(self) -> list[dict]:
        now = time.monotonic()
        with self._lock:
            self._prune_stale_rooms(now)
            summaries = []
            for room in sorted(self._rooms.values(), key=lambda r: -r.created_at):
                room.refresh_lifecycle(now)
                if room.status != 'waiting':
                    continue
                connected_count = sum(
                    1 for p in room.players.values() if (now - p.last_seen) <= PLAYER_STALE_SECONDS
                )
                if connected_count == 0:
                    continue
                host = room.players.get(room.host_id)
                summaries.append(
                    {
                        'code': room.code,
                        'host_name': host.name if host else 'Host',
                        'mode': room.mode,
                        'difficulty': room.difficulty,
                        'map_id': room.map_id,
                        'fill_bots': room.fill_bots,
                        'player_count': len(room.players),
                        'max_players': MAX_ROOM_PLAYERS,
                    }
                )
            return summaries[:20]

    def create_room(
        self,
        *,
        client_id: str,
        player_name: str,
        skin: str,
        custom_skin: dict | None = None,
        mode: str = 'classic',
        difficulty: str = 'normal',
        map_id: str = 'metro',
        fill_bots: bool = True,
    ) -> dict:
        cid = self._clean_client_id(client_id)
        name = self._clean_name(player_name)
        clean_skin = self._clean_skin(skin)
        clean_custom = self._clean_custom_skin(custom_skin) if clean_skin == 'custom' else None
        clean_mode = mode if mode in VALID_MODES else 'classic'
        clean_diff = difficulty if difficulty in VALID_DIFFICULTIES else 'normal'
        clean_map = map_id if map_id in VALID_MAPS else 'metro'
        now = time.monotonic()

        with self._lock:
            self._prune_stale_rooms(now)
            self._leave_other_rooms_locked(cid, now)
            code = self._generate_code()
            seed = secrets.randbelow(2**31 - 1) + 1
            host = RoomPlayer(
                client_id=cid,
                name=name,
                skin=clean_skin,
                custom_skin=clean_custom,
                is_host=True,
                ready=True,
                spawn_index=0,
                joined_at=now,
                last_seen=now,
            )
            room = MultiplayerRoom(
                code=code,
                host_id=cid,
                mode=clean_mode,
                difficulty=clean_diff,
                map_id=clean_map,
                fill_bots=bool(fill_bots),
                seed=seed,
                duration_seconds=MODE_DURATIONS[clean_mode],
                created_at=now,
                updated_at=now,
                players={cid: host},
                next_spawn_index=1,
            )
            self._rooms[code] = room
            return room.to_dict(now)

    def _leave_other_rooms_locked(self, client_id: str, now: float) -> None:
        empty_codes = []
        for code, room in self._rooms.items():
            if client_id in room.players:
                del room.players[client_id]
                room.updated_at = now
                if not room.players:
                    empty_codes.append(code)
                else:
                    room.promote_host_if_needed(now)
        for code in empty_codes:
            del self._rooms[code]

    def _get_room_locked(self, code: str) -> MultiplayerRoom:
        clean_code = (code or '').strip().upper()
        room = self._rooms.get(clean_code)
        if room is None:
            raise MultiplayerError('Room not found or expired.', status=404)
        return room

    def join_room(self, *, code: str, client_id: str, player_name: str, skin: str, custom_skin: dict | None = None) -> dict:
        cid = self._clean_client_id(client_id)
        name = self._clean_name(player_name)
        clean_skin = self._clean_skin(skin)
        clean_custom = self._clean_custom_skin(custom_skin) if clean_skin == 'custom' else None
        now = time.monotonic()

        with self._lock:
            self._prune_stale_rooms(now)
            room = self._get_room_locked(code)
            room.refresh_lifecycle(now)
            if cid in room.players:
                player = room.players[cid]
                player.name = name
                player.skin = clean_skin
                player.custom_skin = clean_custom
                player.last_seen = now
                room.updated_at = now
                return room.to_dict(now)

            if room.status == 'finished':
                raise MultiplayerError('That match has already ended.', status=409)
            if len(room.players) >= MAX_ROOM_PLAYERS:
                raise MultiplayerError('Room is full.', status=409)

            self._leave_other_rooms_locked(cid, now)
            player = RoomPlayer(
                client_id=cid,
                name=name,
                skin=clean_skin,
                custom_skin=clean_custom,
                is_host=False,
                ready=False,
                spawn_index=room.next_spawn_index,
                joined_at=now,
                last_seen=now,
            )
            room.next_spawn_index += 1
            room.players[cid] = player
            room.updated_at = now
            return room.to_dict(now)

    def get_room(self, *, code: str, client_id: str | None = None, since_seq: int = 0) -> dict:
        now = time.monotonic()
        with self._lock:
            self._prune_stale_rooms(now)
            room = self._get_room_locked(code)
            if client_id and client_id in room.players:
                room.players[client_id].last_seen = now
            return room.to_dict(now, since_seq=since_seq)

    def toggle_ready(
        self,
        *,
        code: str,
        client_id: str,
        ready: bool | None = None,
        skin: str | None = None,
        custom_skin: dict | None = None,
    ) -> dict:
        cid = self._clean_client_id(client_id)
        now = time.monotonic()
        with self._lock:
            room = self._get_room_locked(code)
            player = room.players.get(cid)
            if player is None:
                raise MultiplayerError('You are not in this room.', status=403)
            player.last_seen = now
            if ready is not None or skin is None:
                player.ready = (not player.ready) if ready is None else bool(ready)
            if skin is not None:
                player.skin = self._clean_skin(str(skin))
                player.custom_skin = self._clean_custom_skin(custom_skin) if player.skin == 'custom' else None
            room.updated_at = now
            return room.to_dict(now)

    def start_room(self, *, code: str, client_id: str) -> dict:
        cid = self._clean_client_id(client_id)
        now = time.monotonic()
        with self._lock:
            room = self._get_room_locked(code)
            room.promote_host_if_needed(now)
            if room.host_id != cid:
                raise MultiplayerError('Only the room host can start the match.', status=403)
            if room.status == 'playing':
                return room.to_dict(now)
            if room.status == 'finished':
                # Allow rematch in the same room with a fresh seed
                room.seed = secrets.randbelow(2**31 - 1) + 1
                room.eaten_events.clear()
                room.eaten_set.clear()
                room.elimination_events.clear()
                room.bots = []
                room.event_seq = 0
                for idx, p in enumerate(room.players.values()):
                    p.score = 0
                    p.mass = 0.0
                    p.radius = 24.0
                    p.max_radius = 24.0
                    p.objects_eaten = 0
                    p.holes_eaten = 0
                    p.alive = True
                    p.is_titan = False
                    p.spawn_index = idx
                room.next_spawn_index = len(room.players)

            room.status = 'playing'
            room.started_at = now
            room.updated_at = now
            for p in room.players.values():
                p.ready = True
            return room.to_dict(now)

    def finish_room(self, *, code: str, client_id: str) -> dict:
        cid = self._clean_client_id(client_id)
        now = time.monotonic()
        with self._lock:
            room = self._get_room_locked(code)
            if cid not in room.players:
                raise MultiplayerError('You are not in this room.', status=403)
            if room.host_id == cid or room.mode == 'endless':
                room.status = 'finished'
                room.updated_at = now
            return room.to_dict(now)

    def leave_room(self, *, code: str, client_id: str) -> dict:
        cid = self._clean_client_id(client_id)
        now = time.monotonic()
        with self._lock:
            room = self._rooms.get((code or '').strip().upper())
            if room is None:
                return {'left': True, 'room_closed': True}
            if cid in room.players:
                del room.players[cid]
                room.updated_at = now
            if not room.players:
                del self._rooms[room.code]
                return {'left': True, 'room_closed': True}
            room.promote_host_if_needed(now)
            return {'left': True, 'room_closed': False, 'room': room.to_dict(now)}

    def sync_player_state(self, *, code: str, client_id: str, payload: dict) -> dict:
        cid = self._clean_client_id(client_id)
        now = time.monotonic()
        with self._lock:
            room = self._get_room_locked(code)
            room.refresh_lifecycle(now)
            player = room.players.get(cid)
            if player is None:
                raise MultiplayerError('You are not in this room.', status=403)

            player.last_seen = now
            room.updated_at = now

            if 'skin' in payload and isinstance(payload.get('skin'), str):
                player.skin = self._clean_skin(payload['skin'])
                player.custom_skin = (
                    self._clean_custom_skin(payload.get('custom_skin'))
                    if player.skin == 'custom'
                    else None
                )

            if room.status == 'playing':
                for attr in ('x', 'y', 'vx', 'vy', 'mass', 'radius', 'max_radius'):
                    val = payload.get(attr)
                    if isinstance(val, (int, float)) and not isinstance(val, bool):
                        setattr(player, attr, float(val))
                for attr in ('score', 'objects_eaten', 'holes_eaten'):
                    val = payload.get(attr)
                    if isinstance(val, (int, float)) and not isinstance(val, bool):
                        setattr(player, attr, max(0, int(val)))
                if 'alive' in payload:
                    player.alive = bool(payload.get('alive'))
                if 'is_titan' in payload:
                    player.is_titan = bool(payload.get('is_titan'))

                newly_eaten = payload.get('newly_eaten_ids') or []
                if isinstance(newly_eaten, list):
                    for raw_id in newly_eaten[:200]:
                        if isinstance(raw_id, int) and raw_id not in room.eaten_set:
                            room.eaten_set.add(raw_id)
                            room.event_seq += 1
                            room.eaten_events.append((room.event_seq, raw_id, cid))
                    if len(room.eaten_events) > MAX_EATEN_LOG:
                        room.eaten_events = room.eaten_events[-MAX_EATEN_LOG:]

                eliminated = payload.get('eliminations') or []
                if isinstance(eliminated, list):
                    for ev in eliminated[:20]:
                        if not isinstance(ev, dict):
                            continue
                        target_id = str(ev.get('target_id', '')).strip()
                        if target_id and target_id in room.players:
                            room.event_seq += 1
                            room.elimination_events.append(
                                (
                                    room.event_seq,
                                    {
                                        'target_id': target_id,
                                        'killer_id': cid,
                                        'killer_name': player.name,
                                    },
                                )
                            )
                    if len(room.elimination_events) > 200:
                        room.elimination_events = room.elimination_events[-200:]

                # Host supplies authoritative bot states when bots are enabled
                if room.host_id == cid and isinstance(payload.get('bots'), list):
                    sanitized_bots = []
                    for bot in payload['bots'][:16]:
                        if not isinstance(bot, dict):
                            continue
                        sanitized_bots.append(
                            {
                                'id': str(bot.get('id', ''))[:32],
                                'name': str(bot.get('name', 'Bot'))[:24],
                                'skin': self._clean_skin(str(bot.get('skin', 'cyan'))),
                                'x': float(bot.get('x', 0.0)),
                                'y': float(bot.get('y', 0.0)),
                                'vx': float(bot.get('vx', 0.0)),
                                'vy': float(bot.get('vy', 0.0)),
                                'radius': float(bot.get('radius', 24.0)),
                                'score': max(0, int(bot.get('score', 0))),
                                'alive': bool(bot.get('alive', True)),
                                'is_titan': bool(bot.get('is_titan', False)),
                            }
                        )
                    room.bots = sanitized_bots
                    room.bots_updated_at = now

            try:
                since_seq = int(payload.get('since_seq', 0))
            except (TypeError, ValueError):
                since_seq = 0

            return room.to_dict(now, since_seq=since_seq)


room_manager = RoomManager()

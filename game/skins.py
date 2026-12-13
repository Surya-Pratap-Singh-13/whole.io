from __future__ import annotations

from datetime import date

RANKS = [
    {'id': 'bronze', 'name': 'Bronze', 'min_xp': 0, 'icon': '🥉'},
    {'id': 'silver', 'name': 'Silver', 'min_xp': 500, 'icon': '🥈'},
    {'id': 'gold', 'name': 'Gold', 'min_xp': 1500, 'icon': '🥇'},
    {'id': 'diamond', 'name': 'Diamond', 'min_xp': 3500, 'icon': '💎'},
    {'id': 'platinum', 'name': 'Platinum', 'min_xp': 6500, 'icon': '💠'},
    {'id': 'master', 'name': 'Master', 'min_xp': 11000, 'icon': '⚔️'},
    {'id': 'fire', 'name': 'Fire', 'min_xp': 17000, 'icon': '🔥'},
    {'id': 'star', 'name': 'Star', 'min_xp': 25000, 'icon': '⭐'},
    {'id': 'zen', 'name': 'Zen', 'min_xp': 36000, 'icon': '☯️'},
]

RANK_INDEX = {r['id']: idx for idx, r in enumerate(RANKS)}

SKIN_CATEGORIES = [
    {'id': 'all', 'label': 'All'},
    {'id': 'starter', 'label': 'Starter'},
    {'id': 'eating', 'label': 'Eating'},
    {'id': 'kills', 'label': 'Eliminations'},
    {'id': 'score', 'label': 'Score & Wins'},
    {'id': 'ranks', 'label': 'Ranks'},
    {'id': 'streaks', 'label': 'Games & Streaks'},
    {'id': 'holiday', 'label': 'Holiday & Secret'},
]

SKINS_CATALOG = [
    # Starter & Custom Forge (unlocked from start)
    {'id': 'cyan', 'name': 'Neon Cyan', 'category': 'starter', 'icon': '🔵', 'ring': '#22d3ee', 'glow': '#06b6d4', 'inner': '#38bdf8', 'pit': '#082f49', 'style': 'swirl', 'trail': 'neon', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'magma', 'name': 'Magma Core', 'category': 'starter', 'icon': '🟠', 'ring': '#fb923c', 'glow': '#ea580c', 'inner': '#facc15', 'pit': '#431407', 'style': 'pulse', 'trail': 'fire', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'toxic', 'name': 'Toxic Lime', 'category': 'starter', 'icon': '🟢', 'ring': '#a3e635', 'glow': '#65a30d', 'inner': '#4ade80', 'pit': '#1a2e05', 'style': 'swirl', 'trail': 'bubbles', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'gold', 'name': 'Royal Gold', 'category': 'starter', 'icon': '🟡', 'ring': '#facc15', 'glow': '#ca8a04', 'inner': '#fef08a', 'pit': '#422006', 'style': 'double', 'trail': 'stars', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'galaxy', 'name': 'Cosmic Violet', 'category': 'starter', 'icon': '🟣', 'ring': '#c084fc', 'glow': '#9333ea', 'inner': '#f472b6', 'pit': '#2e1065', 'style': 'swirl', 'trail': 'stars', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'crimson', 'name': 'Crimson Edge', 'category': 'starter', 'icon': '🔴', 'ring': '#fb7185', 'glow': '#e11d48', 'inner': '#f43f5e', 'pit': '#4c0519', 'style': 'double', 'trail': 'neon', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'frost', 'name': 'Glacier Frost', 'category': 'starter', 'icon': '❄️', 'ring': '#bae6fd', 'glow': '#38bdf8', 'inner': '#e0f2fe', 'pit': '#0c4a6e', 'style': 'pulse', 'trail': 'ice', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'obsidian', 'name': 'Obsidian Void', 'category': 'starter', 'icon': '⚫', 'ring': '#94a3b8', 'glow': '#475569', 'inner': '#e2e8f0', 'pit': '#020617', 'style': 'double', 'trail': 'smoke', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'cyber', 'name': 'Cyber Matrix', 'category': 'starter', 'icon': '💠', 'ring': '#00ff9d', 'glow': '#00d4ff', 'inner': '#d946ef', 'pit': '#042f2e', 'style': 'double', 'trail': 'lightning', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'prism', 'name': 'RGB Prism', 'category': 'starter', 'icon': '🌈', 'ring': '#f472b6', 'glow': '#22d3ee', 'inner': '#facc15', 'pit': '#1e1b4b', 'style': 'rainbow', 'trail': 'rainbow', 'tag': 'Animated', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'solar', 'name': 'Solar Flare', 'category': 'starter', 'icon': '☀️', 'ring': '#fde047', 'glow': '#f97316', 'inner': '#ef4444', 'pit': '#451a03', 'style': 'pulse', 'trail': 'fire', 'tag': 'Starter', 'unlock_text': 'Unlocked from start', 'is_starter': True},
    {'id': 'custom', 'name': 'Custom Forge', 'category': 'starter', 'icon': '🎨', 'ring': '#38bdf8', 'glow': '#a855f7', 'inner': '#f472b6', 'pit': '#0f172a', 'style': 'swirl', 'trail': 'neon', 'tag': 'Custom', 'unlock_text': 'Customize your own colors & style', 'is_starter': True},

    # 1. Consumption & Eating Challenges
    {'id': 'rat', 'name': 'Rat / Mouse', 'category': 'eating', 'icon': '🐭', 'ring': '#cbd5e1', 'glow': '#94a3b8', 'inner': '#f472b6', 'pit': '#334155', 'style': 'swirl', 'trail': 'smoke', 'tag': 'Eating', 'unlock_text': 'Eat 75 buildings in a single Classic mode game'},
    {'id': 'teeth', 'name': 'Teeth / Giant Worm', 'category': 'eating', 'icon': '🪱', 'ring': '#f8fafc', 'glow': '#fda4af', 'inner': '#e11d48', 'pit': '#4c0519', 'style': 'pulse', 'trail': 'spooky', 'tag': 'Eating', 'unlock_text': 'Eat 50 cars in Classic mode'},
    {'id': 'shark', 'name': 'Shark', 'category': 'eating', 'icon': '🦈', 'ring': '#60a5fa', 'glow': '#2563eb', 'inner': '#e0f2fe', 'pit': '#0f172a', 'style': 'double', 'trail': 'bubbles', 'tag': 'Eating', 'unlock_text': 'Eat 100 people in Classic mode'},
    {'id': 'whale', 'name': 'Whale', 'category': 'eating', 'icon': '🐋', 'ring': '#38bdf8', 'glow': '#0284c7', 'inner': '#bae6fd', 'pit': '#082f49', 'style': 'pulse', 'trail': 'bubbles', 'tag': 'Eating', 'unlock_text': 'Eat 15 police vehicles in Classic mode'},
    {'id': 'pirate', 'name': 'Pirate', 'category': 'eating', 'icon': '🏴‍☠️', 'ring': '#f59e0b', 'glow': '#dc2626', 'inner': '#f8fafc', 'pit': '#1c1917', 'style': 'double', 'trail': 'gold', 'tag': 'Map Challenge', 'unlock_text': 'Eat 50 ships or containers on the Dockyard map'},
    {'id': 'skull', 'name': 'Skull', 'category': 'eating', 'icon': '💀', 'ring': '#e2e8f0', 'glow': '#94a3b8', 'inner': '#475569', 'pit': '#09090b', 'style': 'pulse', 'trail': 'smoke', 'tag': 'Eating', 'unlock_text': 'Eat 100 tombstones or crosses'},
    {'id': 'terminator', 'name': 'Terminator', 'category': 'eating', 'icon': '🤖', 'ring': '#ef4444', 'glow': '#dc2626', 'inner': '#94a3b8', 'pit': '#18181b', 'style': 'double', 'trail': 'lightning', 'tag': 'Map Challenge', 'unlock_text': 'Eat 50 androids or drones on the Cyberpunk map'},
    {'id': 'red_hood', 'name': 'Red Hooded Man', 'category': 'eating', 'icon': '🧥', 'ring': '#dc2626', 'glow': '#991b1b', 'inner': '#fca5a5', 'pit': '#270707', 'style': 'swirl', 'trail': 'fire', 'tag': 'Map Challenge', 'unlock_text': 'Eat all police stations in a single match'},
    {'id': 'rabbit', 'name': 'Rabbit', 'category': 'eating', 'icon': '🐰', 'ring': '#f9a8d4', 'glow': '#ec4899', 'inner': '#fdf2f8', 'pit': '#500724', 'style': 'pulse', 'trail': 'stars', 'tag': 'Eating', 'unlock_text': 'Eat 12 zoo animals total (or play 50 games)'},

    # 2. Elimination (Hole-Eating) Challenges
    {'id': 'black_hole', 'name': 'Black Hole', 'category': 'kills', 'icon': '🕳️', 'ring': '#6366f1', 'glow': '#4f46e5', 'inner': '#a855f7', 'pit': '#000000', 'style': 'swirl', 'trail': 'smoke', 'tag': 'Elimination', 'unlock_text': 'Kill 10 holes in a single Classic mode game'},
    {'id': 'squirrel', 'name': 'Squirrel', 'category': 'kills', 'icon': '🐿️', 'ring': '#d97706', 'glow': '#b45309', 'inner': '#fde68a', 'pit': '#451a03', 'style': 'swirl', 'trail': 'stars', 'tag': 'Elimination', 'unlock_text': 'Kill 10 holes in a single Blitz / Battle match'},
    {'id': 'zombie', 'name': 'Zombie', 'category': 'kills', 'icon': '🧟', 'ring': '#84cc16', 'glow': '#4d7c0f', 'inner': '#bef264', 'pit': '#1a2e05', 'style': 'pulse', 'trail': 'spooky', 'tag': 'Streak', 'unlock_text': 'Get a 10-kill streak without dying'},
    {'id': 'hairy_monster', 'name': 'Hairy Monster', 'category': 'kills', 'icon': '👾', 'ring': '#a855f7', 'glow': '#7e22ce', 'inner': '#22d3ee', 'pit': '#2e1065', 'style': 'pulse', 'trail': 'spooky', 'tag': 'Elimination', 'unlock_text': 'Kill 100 holes total in Classic mode'},
    {'id': 'octopus', 'name': 'Octopus', 'category': 'kills', 'icon': '🐙', 'ring': '#ec4899', 'glow': '#db2777', 'inner': '#f472b6', 'pit': '#4a044e', 'style': 'swirl', 'trail': 'bubbles', 'tag': 'Elimination', 'unlock_text': 'Kill 200 holes total in Classic mode'},
    {'id': 'monstrous', 'name': 'Monstrous', 'category': 'kills', 'icon': '👹', 'ring': '#dc2626', 'glow': '#ea580c', 'inner': '#facc15', 'pit': '#450a0a', 'style': 'double', 'trail': 'fire', 'tag': 'Elimination', 'unlock_text': 'Kill 500 holes total in Classic mode'},

    # 3. Score, Win & Special Condition Challenges
    {'id': 'godzilla', 'name': 'Swamp Monster', 'category': 'score', 'icon': '🦖', 'ring': '#10b981', 'glow': '#059669', 'inner': '#a3e635', 'pit': '#022c22', 'style': 'pulse', 'trail': 'bubbles', 'tag': 'Pacifist', 'unlock_text': 'Finish 1st place in Classic mode with 0 hole kills'},
    {'id': 'cauldron', 'name': 'Kettle / Cauldron', 'category': 'score', 'icon': '🪄', 'ring': '#22c55e', 'glow': '#16a34a', 'inner': '#c084fc', 'pit': '#14532d', 'style': 'swirl', 'trail': 'bubbles', 'tag': 'Score', 'unlock_text': 'Reach a score of 1,000 in Classic mode'},
    {'id': 'cloud_rainbow', 'name': 'Rainbow / Cloud', 'category': 'score', 'icon': '☁️', 'ring': '#f8fafc', 'glow': '#38bdf8', 'inner': '#f472b6', 'pit': '#1e3a8a', 'style': 'rainbow', 'trail': 'rainbow', 'tag': 'Score', 'unlock_text': 'Reach a score of 2,000 in Classic mode'},
    {'id': 'panda', 'name': 'Panda', 'category': 'score', 'icon': '🐼', 'ring': '#f8fafc', 'glow': '#94a3b8', 'inner': '#22c55e', 'pit': '#09090b', 'style': 'double', 'trail': 'smoke', 'tag': 'High Score', 'unlock_text': 'Reach a score of 100,000 in Classic mode'},
    {'id': 'pig', 'name': 'Pig', 'category': 'score', 'icon': '🐷', 'ring': '#f472b6', 'glow': '#ec4899', 'inner': '#fbcfe8', 'pit': '#500724', 'style': 'pulse', 'trail': 'hearts', 'tag': 'Titan', 'unlock_text': 'Reach maximum Tier 4 (Titan) size 3 times in Classic mode'},
    {'id': 'doge', 'name': 'Doge', 'category': 'score', 'icon': '🐕', 'ring': '#fbbf24', 'glow': '#f59e0b', 'inner': '#fef3c7', 'pit': '#451a03', 'style': 'swirl', 'trail': 'stars', 'tag': 'Challenge', 'unlock_text': 'Win 1st place in Classic mode without eating any animals'},
    {'id': 'venom', 'name': 'Venom', 'category': 'score', 'icon': '🕷️', 'ring': '#e2e8f0', 'glow': '#64748b', 'inner': '#0f172a', 'pit': '#020617', 'style': 'double', 'trail': 'smoke', 'tag': 'Challenge', 'unlock_text': 'Win 1st place without eating any humans'},
    {'id': 'spiderman', 'name': 'Spider-Man', 'category': 'score', 'icon': '🕸️', 'ring': '#ef4444', 'glow': '#2563eb', 'inner': '#3b82f6', 'pit': '#1e1b4b', 'style': 'double', 'trail': 'lightning', 'tag': 'Rivalry', 'unlock_text': 'Swallow a Venom hole and win 1st place in the same match'},
    {'id': 'gangnam', 'name': 'Gangnam Style', 'category': 'score', 'icon': '🕺', 'ring': '#22d3ee', 'glow': '#f43f5e', 'inner': '#facc15', 'pit': '#1e1b4b', 'style': 'rainbow', 'trail': 'confetti', 'tag': 'Map Win', 'unlock_text': 'Win 1st place on the Cyberpunk map'},

    # 4. Rank Progression Skins
    {'id': 'white_cat', 'name': 'White Cat', 'category': 'ranks', 'icon': '🐱', 'ring': '#f8fafc', 'glow': '#cbd5e1', 'inner': '#fbcfe8', 'pit': '#334155', 'style': 'swirl', 'trail': 'stars', 'tag': 'Silver Rank', 'unlock_text': 'Reach Silver Rank (500 XP) or win 1st place 20 times'},
    {'id': 'gold_cat', 'name': 'Golden Cat', 'category': 'ranks', 'icon': '🐈', 'ring': '#fbbf24', 'glow': '#d97706', 'inner': '#fef08a', 'pit': '#451a03', 'style': 'pulse', 'trail': 'gold', 'tag': 'Gold Rank', 'unlock_text': 'Reach Gold Rank (1,500 XP)'},
    {'id': 'black_cat', 'name': 'Black Cat', 'category': 'ranks', 'icon': '🐈‍⬛', 'ring': '#64748b', 'glow': '#a855f7', 'inner': '#facc15', 'pit': '#020617', 'style': 'double', 'trail': 'smoke', 'tag': 'Diamond Rank', 'unlock_text': 'Reach Diamond Rank (3,500 XP)'},
    {'id': 'bat', 'name': 'Bat', 'category': 'ranks', 'icon': '🦇', 'ring': '#818cf8', 'glow': '#4f46e5', 'inner': '#c084fc', 'pit': '#1e1b4b', 'style': 'swirl', 'trail': 'spooky', 'tag': 'Platinum Rank', 'unlock_text': 'Reach Platinum Rank (6,500 XP)'},
    {'id': 'fire_bat', 'name': 'Fire / Devil Bat', 'category': 'ranks', 'icon': '😈', 'ring': '#f97316', 'glow': '#dc2626', 'inner': '#fde047', 'pit': '#450a0a', 'style': 'pulse', 'trail': 'fire', 'tag': 'Master Rank', 'unlock_text': 'Reach Master Rank (11,000 XP)'},
    {'id': 'volcano', 'name': 'Volcano Crater', 'category': 'ranks', 'icon': '🌋', 'ring': '#ea580c', 'glow': '#facc15', 'inner': '#ef4444', 'pit': '#270707', 'style': 'pulse', 'trail': 'fire', 'tag': 'Fire Rank', 'unlock_text': 'Reach Fire Rank (17,000 XP)'},
    {'id': 'huggy', 'name': 'Huggy Wuggy', 'category': 'ranks', 'icon': '🧸', 'ring': '#3b82f6', 'glow': '#1d4ed8', 'inner': '#facc15', 'pit': '#172554', 'style': 'double', 'trail': 'lightning', 'tag': 'Star Rank', 'unlock_text': 'Reach Star Rank (25,000 XP)'},
    {'id': 'sumo', 'name': 'Sumo', 'category': 'ranks', 'icon': '🥋', 'ring': '#fb7185', 'glow': '#f43f5e', 'inner': '#fde68a', 'pit': '#27272a', 'style': 'double', 'trail': 'gold', 'tag': 'Zen Rank', 'unlock_text': 'Reach Zen Rank (36,000 XP)'},

    # 5. Games Played & Daily Streaks
    {'id': 'heart', 'name': 'Heart', 'category': 'streaks', 'icon': '❤️', 'ring': '#fb7185', 'glow': '#f43f5e', 'inner': '#fda4af', 'pit': '#4c0519', 'style': 'pulse', 'trail': 'hearts', 'tag': 'Daily Streak', 'unlock_text': 'Play 2 consecutive days'},
    {'id': 'fidget', 'name': 'Fidget Spinner', 'category': 'streaks', 'icon': '🌀', 'ring': '#22d3ee', 'glow': '#ec4899', 'inner': '#facc15', 'pit': '#0f172a', 'style': 'double', 'trail': 'confetti', 'tag': '7-Day Streak', 'unlock_text': 'Play 7 consecutive days (1+ match daily)'},
    {'id': 'hippo', 'name': 'Hippo', 'category': 'streaks', 'icon': '🦛', 'ring': '#94a3b8', 'glow': '#64748b', 'inner': '#cbd5e1', 'pit': '#1e293b', 'style': 'swirl', 'trail': 'bubbles', 'tag': 'Games Played', 'unlock_text': 'Play 20 matches'},
    {'id': 'pennywise', 'name': 'Pennywise', 'category': 'streaks', 'icon': '🤡', 'ring': '#ef4444', 'glow': '#f97316', 'inner': '#f8fafc', 'pit': '#270707', 'style': 'pulse', 'trail': 'confetti', 'tag': 'Marathon', 'unlock_text': 'Play 27 matches in a single day'},
    {'id': 'mummy', 'name': 'Mummy', 'category': 'streaks', 'icon': '🧻', 'ring': '#fef3c7', 'glow': '#d97706', 'inner': '#fde68a', 'pit': '#292524', 'style': 'swirl', 'trail': 'smoke', 'tag': 'Games / Tombstones', 'unlock_text': 'Play 30 matches (or eat 200 tombstones)'},
    {'id': 'squid_worker', 'name': 'Squid Worker', 'category': 'streaks', 'icon': '🔺', 'ring': '#f43f5e', 'glow': '#e11d48', 'inner': '#10b981', 'pit': '#09090b', 'style': 'double', 'trail': 'neon', 'tag': 'Games Played', 'unlock_text': 'Play 46 matches'},
    {'id': 'police', 'name': 'Police', 'category': 'streaks', 'icon': '👮', 'ring': '#3b82f6', 'glow': '#ef4444', 'inner': '#f8fafc', 'pit': '#0f172a', 'style': 'double', 'trail': 'lightning', 'tag': 'Veteran', 'unlock_text': 'Play 100 matches'},
    {'id': 'eyeless', 'name': 'Eyeless Monster', 'category': 'streaks', 'icon': '👁️', 'ring': '#a855f7', 'glow': '#4c1d95', 'inner': '#ef4444', 'pit': '#020617', 'style': 'pulse', 'trail': 'spooky', 'tag': 'Legend', 'unlock_text': 'Play 250 matches'},
    {'id': 'unicorn', 'name': 'Unicorn', 'category': 'streaks', 'icon': '🦄', 'ring': '#f472b6', 'glow': '#38bdf8', 'inner': '#fde047', 'pit': '#3b0764', 'style': 'rainbow', 'trail': 'stars', 'tag': 'Mythic', 'unlock_text': 'Play 500 matches'},

    # 6. Limited-Time / Holiday & Secret Completionist Skins
    {'id': 'lagoon', 'name': 'Black Lagoon', 'category': 'holiday', 'icon': '🐊', 'ring': '#2dd4bf', 'glow': '#0d9488', 'inner': '#84cc16', 'pit': '#042f2e', 'style': 'swirl', 'trail': 'bubbles', 'tag': 'Halloween', 'unlock_text': 'Eat 50 ghosts'},
    {'id': 'frankenstein', 'name': 'Frankenstein', 'category': 'holiday', 'icon': '⚡', 'ring': '#4ade80', 'glow': '#16a34a', 'inner': '#facc15', 'pit': '#14532d', 'style': 'double', 'trail': 'lightning', 'tag': 'Halloween', 'unlock_text': 'Eat 75 zombies'},
    {'id': 'dracula', 'name': 'Dracula', 'category': 'holiday', 'icon': '🧛', 'ring': '#dc2626', 'glow': '#7f1d1d', 'inner': '#c084fc', 'pit': '#18181b', 'style': 'pulse', 'trail': 'spooky', 'tag': 'Halloween', 'unlock_text': 'Eat 120 pumpkins'},
    {'id': 'hole_in_one', 'name': 'One For Hole, Hole In One', 'category': 'holiday', 'icon': '🏆', 'ring': '#fde047', 'glow': '#22d3ee', 'inner': '#f472b6', 'pit': '#1e1b4b', 'style': 'rainbow', 'trail': 'confetti', 'tag': 'Secret Mastery', 'unlock_text': 'Unlock every standard skin & play 1+ match with each', 'is_secret': True},
]

SKIN_CATALOG_MAP = {s['id']: s for s in SKINS_CATALOG}
SKIN_CHOICES = [(s['id'], s['name']) for s in SKINS_CATALOG]
VALID_SKINS = {s['id'] for s in SKINS_CATALOG}
STANDARD_SKIN_IDS = [s['id'] for s in SKINS_CATALOG if s['id'] not in ('custom', 'hole_in_one')]


def default_stats_dict() -> dict:
    return {
        'rank_xp': 0,
        'games_played': 0,
        'total_wins': 0,
        'classic_best_score': 0,
        'classic_max_buildings': 0,
        'classic_cars_eaten': 0,
        'classic_humans_eaten': 0,
        'classic_police_eaten': 0,
        'dockyard_ships_eaten': 0,
        'total_tombstones_eaten': 0,
        'cyber_androids_eaten': 0,
        'ate_all_police_stations': 0,
        'total_animals_eaten': 0,
        'classic_max_kills': 0,
        'blitz_max_kills': 0,
        'best_kill_streak': 0,
        'classic_holes_eaten': 0,
        'classic_pacifist_wins': 0,
        'classic_max_size_count': 0,
        'classic_no_animal_wins': 0,
        'no_human_wins': 0,
        'killed_venom_and_won': 0,
        'cyberpunk_wins': 0,
        'total_ghosts_eaten': 0,
        'total_zombies_eaten': 0,
        'total_pumpkins_eaten': 0,
        'last_play_date': '',
        'current_streak': 0,
        'max_daily_streak': 0,
        'today_date': '',
        'games_today': 0,
        'max_games_single_day': 0,
        'skins_played': [],
    }


def _int_val(raw: dict, key: str) -> int:
    try:
        return max(0, int(raw.get(key, 0) or 0))
    except (TypeError, ValueError):
        return 0


def normalize_stats_dict(raw: dict | None) -> dict:
    base = default_stats_dict()
    if not isinstance(raw, dict):
        return base
    for k, default_v in base.items():
        if isinstance(default_v, int):
            base[k] = _int_val(raw, k)
        elif isinstance(default_v, str):
            base[k] = str(raw.get(k, '') or '')[:16]
        elif isinstance(default_v, list):
            items = raw.get(k) or []
            if isinstance(items, list):
                base[k] = sorted({str(x) for x in items if str(x) in VALID_SKINS})
    return base


def compute_rank_info(rank_xp: int) -> dict:
    xp = max(0, int(rank_xp))
    current_idx = 0
    for idx, rank in enumerate(RANKS):
        if xp >= rank['min_xp']:
            current_idx = idx
    cur = RANKS[current_idx]
    nxt = RANKS[current_idx + 1] if current_idx + 1 < len(RANKS) else None
    if nxt:
        span = max(1, nxt['min_xp'] - cur['min_xp'])
        pct = round(min(100.0, max(0.0, ((xp - cur['min_xp']) / span) * 100.0)), 1)
    else:
        pct = 100.0
    return {
        'id': cur['id'],
        'name': cur['name'],
        'icon': cur['icon'],
        'index': current_idx,
        'xp': xp,
        'next_name': nxt['name'] if nxt else None,
        'next_xp': nxt['min_xp'] if nxt else None,
        'progress_pct': pct,
    }


def _skin_unlock_rule(skin_id: str, s: dict, rank_idx: int) -> tuple[bool, int, int]:
    """Return (unlocked, current_progress, target) for a given skin ID."""
    rules: dict[str, tuple[bool, int, int]] = {
        'rat': (s['classic_max_buildings'] >= 75, s['classic_max_buildings'], 75),
        'teeth': (s['classic_cars_eaten'] >= 50, s['classic_cars_eaten'], 50),
        'shark': (s['classic_humans_eaten'] >= 100, s['classic_humans_eaten'], 100),
        'whale': (s['classic_police_eaten'] >= 15, s['classic_police_eaten'], 15),
        'pirate': (s['dockyard_ships_eaten'] >= 50, s['dockyard_ships_eaten'], 50),
        'skull': (s['total_tombstones_eaten'] >= 100, s['total_tombstones_eaten'], 100),
        'terminator': (s['cyber_androids_eaten'] >= 50, s['cyber_androids_eaten'], 50),
        'red_hood': (s['ate_all_police_stations'] >= 1, s['ate_all_police_stations'], 1),
        'rabbit': (
            s['total_animals_eaten'] >= 12 or s['games_played'] >= 50,
            min(12, s['total_animals_eaten']),
            12,
        ),
        'black_hole': (s['classic_max_kills'] >= 10, s['classic_max_kills'], 10),
        'squirrel': (s['blitz_max_kills'] >= 10, s['blitz_max_kills'], 10),
        'zombie': (s['best_kill_streak'] >= 10, s['best_kill_streak'], 10),
        'hairy_monster': (s['classic_holes_eaten'] >= 100, s['classic_holes_eaten'], 100),
        'octopus': (s['classic_holes_eaten'] >= 200, s['classic_holes_eaten'], 200),
        'monstrous': (s['classic_holes_eaten'] >= 500, s['classic_holes_eaten'], 500),
        'godzilla': (s['classic_pacifist_wins'] >= 1, s['classic_pacifist_wins'], 1),
        'cauldron': (s['classic_best_score'] >= 1000, s['classic_best_score'], 1000),
        'cloud_rainbow': (s['classic_best_score'] >= 2000, s['classic_best_score'], 2000),
        'panda': (s['classic_best_score'] >= 100000, s['classic_best_score'], 100000),
        'pig': (s['classic_max_size_count'] >= 3, s['classic_max_size_count'], 3),
        'doge': (s['classic_no_animal_wins'] >= 1, s['classic_no_animal_wins'], 1),
        'venom': (s['no_human_wins'] >= 1, s['no_human_wins'], 1),
        'spiderman': (s['killed_venom_and_won'] >= 1, s['killed_venom_and_won'], 1),
        'gangnam': (s['cyberpunk_wins'] >= 1, s['cyberpunk_wins'], 1),
        'white_cat': (
            rank_idx >= RANK_INDEX['silver'] or s['total_wins'] >= 20,
            min(500, s['rank_xp']),
            500,
        ),
        'gold_cat': (rank_idx >= RANK_INDEX['gold'], min(1500, s['rank_xp']), 1500),
        'black_cat': (rank_idx >= RANK_INDEX['diamond'], min(3500, s['rank_xp']), 3500),
        'bat': (rank_idx >= RANK_INDEX['platinum'], min(6500, s['rank_xp']), 6500),
        'fire_bat': (rank_idx >= RANK_INDEX['master'], min(11000, s['rank_xp']), 11000),
        'volcano': (rank_idx >= RANK_INDEX['fire'], min(17000, s['rank_xp']), 17000),
        'huggy': (rank_idx >= RANK_INDEX['star'], min(25000, s['rank_xp']), 25000),
        'sumo': (rank_idx >= RANK_INDEX['zen'], min(36000, s['rank_xp']), 36000),
        'heart': (s['max_daily_streak'] >= 2, s['max_daily_streak'], 2),
        'fidget': (s['max_daily_streak'] >= 7, s['max_daily_streak'], 7),
        'hippo': (s['games_played'] >= 20, s['games_played'], 20),
        'pennywise': (s['max_games_single_day'] >= 27, s['max_games_single_day'], 27),
        'mummy': (
            s['games_played'] >= 30 or s['total_tombstones_eaten'] >= 200,
            min(30, s['games_played']),
            30,
        ),
        'squid_worker': (s['games_played'] >= 46, s['games_played'], 46),
        'police': (s['games_played'] >= 100, s['games_played'], 100),
        'eyeless': (s['games_played'] >= 250, s['games_played'], 250),
        'unicorn': (s['games_played'] >= 500, s['games_played'], 500),
        'lagoon': (s['total_ghosts_eaten'] >= 50, s['total_ghosts_eaten'], 50),
        'frankenstein': (s['total_zombies_eaten'] >= 75, s['total_zombies_eaten'], 75),
        'dracula': (s['total_pumpkins_eaten'] >= 120, s['total_pumpkins_eaten'], 120),
    }
    return rules.get(skin_id, (False, 0, 1))


def evaluate_skin_progress(raw_stats: dict | None) -> dict:
    s = normalize_stats_dict(raw_stats)
    rank_info = compute_rank_info(s['rank_xp'])
    rank_idx = rank_info['index']
    played_set = set(s['skins_played'])

    unlocked_map: dict[str, dict] = {}
    for skin in SKINS_CATALOG:
        sid = skin['id']
        if skin.get('is_starter'):
            unlocked_map[sid] = {
                'unlocked': True,
                'progress': 1,
                'target': 1,
                'played_match': sid in played_set,
            }
        elif sid == 'hole_in_one':
            continue
        else:
            unlocked, prog, target = _skin_unlock_rule(sid, s, rank_idx)
            unlocked_map[sid] = {
                'unlocked': unlocked,
                'progress': min(prog, target),
                'target': target,
                'played_match': sid in played_set,
            }

    # Secret completionist skin: unlock all standard skins & play at least 1 match with each
    standard_completed = sum(
        1
        for sid in STANDARD_SKIN_IDS
        if unlocked_map.get(sid, {}).get('unlocked') and sid in played_set
    )
    standard_total = len(STANDARD_SKIN_IDS)
    unlocked_map['hole_in_one'] = {
        'unlocked': standard_completed >= standard_total,
        'progress': standard_completed,
        'target': standard_total,
        'played_match': 'hole_in_one' in played_set,
    }

    unlocked_ids = [sid for sid, info in unlocked_map.items() if info['unlocked']]
    return {
        'stats': s,
        'rank': rank_info,
        'skins': unlocked_map,
        'unlocked_ids': unlocked_ids,
        'unlocked_count': len(unlocked_ids),
        'total_count': len(SKINS_CATALOG),
    }


def apply_match_to_stats(raw_stats: dict | None, match: dict, today: date | None = None) -> tuple[dict, list[str]]:
    """Update persistent player stats from a completed match and return (new_eval, newly_unlocked_ids)."""
    prev_eval = evaluate_skin_progress(raw_stats)
    prev_unlocked = set(prev_eval['unlocked_ids'])
    s = normalize_stats_dict(raw_stats)

    mode = str(match.get('mode', 'classic')).strip()
    map_id = str(match.get('map_id', 'metro')).strip()
    skin_used = str(match.get('skin', 'cyan')).strip()
    score = max(0, int(match.get('score', 0) or 0))
    holes_eaten = max(0, int(match.get('holes_eaten', 0) or 0))
    rank_pos = max(1, int(match.get('rank', 1) or 1))
    is_win = bool(match.get('is_win', rank_pos == 1))

    buildings_eaten = max(0, int(match.get('buildings_eaten', 0) or 0))
    cars_eaten = max(0, int(match.get('cars_eaten', 0) or 0))
    humans_eaten = max(0, int(match.get('humans_eaten', 0) or 0))
    police_eaten = max(0, int(match.get('police_eaten', 0) or 0))
    ships_eaten = max(0, int(match.get('ships_eaten', 0) or 0))
    tombstones_eaten = max(0, int(match.get('tombstones_eaten', 0) or 0))
    androids_eaten = max(0, int(match.get('androids_eaten', 0) or 0))
    animals_eaten = max(0, int(match.get('animals_eaten', 0) or 0))
    ghosts_eaten = max(0, int(match.get('ghosts_eaten', 0) or 0))
    zombies_eaten = max(0, int(match.get('zombies_eaten', 0) or 0))
    pumpkins_eaten = max(0, int(match.get('pumpkins_eaten', 0) or 0))
    max_kill_streak = max(0, int(match.get('max_kill_streak', 0) or 0))
    reached_max_size = bool(match.get('reached_max_size', False))
    ate_all_police_stations = bool(match.get('ate_all_police_stations', False))
    killed_venom = bool(match.get('killed_venom', False))

    # Daily streak & games-today tracking
    cur_day = today or date.today()
    cur_iso = cur_day.isoformat()
    if s['last_play_date'] != cur_iso:
        if s['last_play_date']:
            try:
                prev_day = date.fromisoformat(s['last_play_date'])
                delta = (cur_day - prev_day).days
                s['current_streak'] = (s['current_streak'] + 1) if delta == 1 else 1
            except ValueError:
                s['current_streak'] = 1
        else:
            s['current_streak'] = 1
        s['last_play_date'] = cur_iso
    s['max_daily_streak'] = max(s['max_daily_streak'], s['current_streak'])

    if s['today_date'] != cur_iso:
        s['today_date'] = cur_iso
        s['games_today'] = 1
    else:
        s['games_today'] += 1
    s['max_games_single_day'] = max(s['max_games_single_day'], s['games_today'])

    # Match counters & Rank XP
    s['games_played'] += 1
    if is_win:
        s['total_wins'] += 1

    xp_gain = 40 + min(600, score // 15) + (120 if is_win else 0) + holes_eaten * 25
    s['rank_xp'] += xp_gain

    # Track skins played (only if skin was already unlocked at match start or is starter)
    if skin_used in VALID_SKINS and skin_used in prev_unlocked:
        played = set(s['skins_played'])
        played.add(skin_used)
        s['skins_played'] = sorted(played)

    # Consumption & mode-specific challenges
    if mode == 'classic':
        s['classic_best_score'] = max(s['classic_best_score'], score)
        s['classic_max_buildings'] = max(s['classic_max_buildings'], buildings_eaten)
        s['classic_cars_eaten'] += cars_eaten
        s['classic_humans_eaten'] += humans_eaten
        s['classic_police_eaten'] += police_eaten
        s['classic_max_kills'] = max(s['classic_max_kills'], holes_eaten)
        s['classic_holes_eaten'] += holes_eaten
        if reached_max_size:
            s['classic_max_size_count'] += 1
        if is_win and holes_eaten == 0:
            s['classic_pacifist_wins'] += 1
        if is_win and animals_eaten == 0:
            s['classic_no_animal_wins'] += 1
    elif mode == 'blitz':
        s['blitz_max_kills'] = max(s['blitz_max_kills'], holes_eaten)

    if map_id == 'dockyard':
        s['dockyard_ships_eaten'] += ships_eaten
    if map_id == 'cyberpunk':
        s['cyber_androids_eaten'] += androids_eaten
        if is_win:
            s['cyberpunk_wins'] += 1

    if ate_all_police_stations:
        s['ate_all_police_stations'] += 1
    if is_win and humans_eaten == 0:
        s['no_human_wins'] += 1
    if is_win and killed_venom:
        s['killed_venom_and_won'] += 1

    s['best_kill_streak'] = max(s['best_kill_streak'], max_kill_streak)
    s['total_tombstones_eaten'] += tombstones_eaten
    s['total_animals_eaten'] += animals_eaten
    s['total_ghosts_eaten'] += ghosts_eaten
    s['total_zombies_eaten'] += zombies_eaten
    s['total_pumpkins_eaten'] += pumpkins_eaten

    new_eval = evaluate_skin_progress(s)
    newly_unlocked = [sid for sid in new_eval['unlocked_ids'] if sid not in prev_unlocked]
    return new_eval, newly_unlocked

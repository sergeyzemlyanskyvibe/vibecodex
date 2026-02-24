# Fallout RPG - Browser Turn-Based RPG

A Fallout 1/2 inspired browser-based turn-based RPG with server-authoritative architecture, AI-powered narrative generation, and 2D tactical combat.

## Tech Stack

- **Backend**: Node.js 22 + Express + TypeScript + better-sqlite3
- **Frontend**: React 19 + TypeScript + Ant Design 6 + Vite 7
- **AI Narrative**: OpenAI GPT-4o (with template fallback)
- **Testing**: Vitest

## Prerequisites

- **Node.js 22** (via [nvm](https://github.com/nvm-sh/nvm))
- **npm** (comes with Node.js)
- **OpenAI API key** (optional, templates work without it)

## Quick Start

### 1. Clone and configure

```bash
cd vibecodex

# Copy and edit environment config
cp .env.example .env
# Edit .env and set your OPENAI_API_KEY (or leave empty for template-only mode)
```

### 2. Install dependencies

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 3. Run the backend

```bash
cd backend
npm run dev
# Server starts on http://localhost:3001
```

### 4. Run the frontend

```bash
cd frontend
npm run dev
# Opens on http://localhost:5173
```

### 5. Play

Open http://localhost:5173 in your browser. Create a character and enter the wasteland.

## Running Tests

```bash
cd backend
npm test          # Run all tests once
npm run test:watch  # Run tests in watch mode
npm run typecheck   # TypeScript type checking
```

### Test Summary (77 tests across 7 files)

| Category | File | Tests |
|----------|------|-------|
| Unit | `tests/rules/special.test.ts` | 10 |
| Unit | `tests/rules/skills.test.ts` | 10 |
| Unit | `tests/rules/checks.test.ts` | 9 |
| Unit | `tests/rules/combat.test.ts` | 8 |
| Regression | `tests/rules/seed-regression.test.ts` | 16 |
| Integration | `tests/integration/api.test.ts` | 23 |
| Scenario | `tests/integration/scenario.test.ts` | 1 (210 turns) |

## Project Structure

```
vibecodex/
├── .env                    # Environment configuration
├── README.md               # This file
├── docs/
│   ├── TZ_fallout_rpg_v0.1.mdef      # Technical specification
│   ├── PROMPT_claude_anthropic_start_development.md
│   └── testing_gaps.md     # Known testing gaps
├── backend/
│   ├── src/
│   │   ├── index.ts        # Entry point
│   │   ├── app.ts          # Express app setup
│   │   ├── config.ts       # Configuration (env vars)
│   │   ├── db/
│   │   │   ├── database.ts # DB init, migrations
│   │   │   └── migrations/ # Schema migrations
│   │   ├── models/         # Data models (character, campaign, combat, quest, world)
│   │   ├── rules/          # Game rules engine (SPECIAL, skills, checks, combat, RNG)
│   │   ├── gm/             # GM pipeline (scene generation, combat engine, templates)
│   │   ├── narrative/      # OpenAI integration
│   │   └── routes/         # Express routes (actions, characters, combat, world, etc.)
│   ├── tests/
│   │   ├── rules/          # Unit tests for rules engine
│   │   └── integration/    # API + scenario tests
│   └── data/               # SQLite database files (auto-created)
└── frontend/
    └── src/
        ├── App.tsx         # Router setup
        ├── api/client.ts   # API client
        ├── types/game.ts   # TypeScript types
        └── pages/          # React pages (MainMenu, CharacterCreation, GameScreen, CombatScreen)
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | (empty) | OpenAI API key for narrative generation |
| `OPENAI_MODEL` | `gpt-4o` | OpenAI model to use |
| `OPENAI_MAX_TOKENS` | `4096` | Max tokens per generation |
| `OPENAI_TIMEOUT_MS` | `15000` | OpenAI request timeout |
| `DB_PATH` | `./data/game.db` | SQLite database path |
| `PORT` | `3001` | Backend server port |
| `GAME_SEED` | `42` | Default RNG seed for campaigns |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/characters` | Create character + campaign |
| GET | `/characters/:campaignId` | Get character details |
| POST | `/characters/:campaignId/skills` | Allocate skill points |
| POST | `/actions` | Process player action |
| POST | `/actions/scene` | Generate new scene |
| GET | `/world/state` | Get full world state |
| POST | `/combat/start` | Start combat encounter |
| POST | `/combat/actions` | Execute combat action |
| POST | `/combat/flee` | Flee from combat |
| GET | `/combat/state` | Get combat state |
| GET | `/quests/active` | Get active quests |
| GET | `/log` | Get event log |
| GET | `/saves` | List save slots |
| POST | `/saves/:slotId/save` | Save game |
| POST | `/saves/:slotId/load` | Load game |
| GET | `/health` | Health check |

## Game Features

- **Character Creation**: SPECIAL stats (40-point pool), 18 skills, 3 tag skills, 17 traits
- **Narrative Engine**: AI-generated scenes and action outcomes with template fallback
- **2D Tactical Combat**: 12x12 grid, AP-based turns, 8 enemy templates, aimed shots
- **Quest System**: Main quest + procedural side quests with stage progression
- **Faction Reputation**: 8 factions with dynamic reputation affecting events
- **World Exploration**: Discoverable locations, biome system
- **Save/Load**: 3 save slots with full state persistence
- **Level-Up**: Skill point allocation on level-up (Fallout XP formula)

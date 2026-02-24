# Testing Gaps

## What IS tested (77 tests, 7 files)

### Unit Tests (53 tests)
- **SPECIAL system**: validation, allocation, derived stats formulas
- **Skills**: base values, tag bonuses, 18-skill coverage, validation
- **Checks**: d100 roll-under, stat checks, difficulty modifiers, crit/fumble thresholds
- **Combat mechanics**: attack resolution, damage bounds, armor DT/DR, initiative, AP costs
- **Seed regression (16 tests)**: RNG determinism, check reproducibility, derived stats pinning, XP/progression formulas, skill calculation verification

### Integration Tests (23 tests)
- Full vertical slice: character creation → world state → action → event log
- Idempotency (duplicate action-id rejection)
- Save/load system (3 slots)
- Combat lifecycle: start → move → attack → flee/end → state check
- Game loop: XP consequences, skill point availability, combat trigger from narrative, faction/world state
- Validation (invalid SPECIAL, empty inputs)

### Scenario Test (1 test, 210 turns)
- 200+ consecutive game turns without soft-lock
- Includes 2 forced combat encounters (start + flee + recover)
- Verifies game state consistency after full run

## Known Gaps

### No Frontend Tests
- Zero test coverage for React components
- No UI interaction tests (character creation form, combat grid, level-up modal)
- No navigation/routing tests
- **Mitigation**: Frontend is a thin client; all game logic is server-authoritative

### No OpenAI Integration Tests
- OpenAI calls are mocked/disabled in all tests
- No tests for real LLM response parsing and validation
- No tests for malformed LLM output handling
- **Mitigation**: Zod schema validation on LLM responses; template fallback on any failure

### No Load/Performance Tests
- No p95 latency benchmarks
- No concurrent user simulation
- No memory leak detection over long sessions
- **Mitigation**: SQLite WAL mode for read concurrency; single-user MVP

### Limited Quest Progression Coverage
- Quest stage advancement tested only via integration (side effect of actions)
- No dedicated unit tests for `maybeAdvanceQuest` logic
- No tests for quest completion XP rewards

### No Trait Modifier Regression
- Trait effects (Gifted, Skilled, etc.) tested in existing special/skills tests
- No dedicated regression tests pinning exact trait modifier values

### No World Node Discovery Tests
- Node discovery is probabilistic (30% on explore)
- Tested only indirectly via world state endpoint in integration tests

### No Inventory System Tests
- Starter inventory (Knife, Stimpak, Caps) is created but not independently tested
- No tests for item use, equip/unequip, or inventory management

### No Error Recovery Tests
- No tests for database corruption recovery
- No tests for mid-transaction failure handling
- **Mitigation**: SQLite transactions are atomic; WAL provides crash recovery

## Recommendations for Future Testing

1. Add Vitest to frontend with `@testing-library/react` for component tests
2. Add a dedicated quest progression unit test suite
3. Add performance benchmarks using `vitest.bench`
4. Add an OpenAI integration test with a mock HTTP server
5. Add trait modifier regression tests (pin all 17 trait effects)

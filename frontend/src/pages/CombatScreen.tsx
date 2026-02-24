import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button, Typography, Tag, Progress, Spin, message, Tooltip, Space,
} from 'antd';
import {
  ThunderboltOutlined, HeartOutlined,
  ArrowLeftOutlined, StopOutlined,
} from '@ant-design/icons';
import {
  combatAction, fleeCombat, getCombatState as fetchCombatState,
} from '../api/client.ts';
import type {
  CombatState, CombatParticipant, CombatActionType, CombatLogEntry,
} from '../types/game.ts';
import { AP_COSTS } from '../types/game.ts';

const { Title, Text } = Typography;

const CELL_SIZE = 48;

type SelectedAction = 'move' | 'attack' | 'aimedAttack' | null;

export default function CombatScreen() {
  const { campaignId, encounterId } = useParams<{ campaignId: string; encounterId: string }>();
  const navigate = useNavigate();

  const [state, setState] = useState<CombatState | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [selectedAction, setSelectedAction] = useState<SelectedAction>(null);
  const [combatLog, setCombatLog] = useState<CombatLogEntry[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const actionCounter = useRef(0);

  const loadState = useCallback(async () => {
    if (!campaignId) return;
    try {
      const data = await fetchCombatState(campaignId);
      if (data.active === false) {
        navigate(`/game/${campaignId}`);
        return;
      }
      setState(data as CombatState);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to load combat');
    } finally {
      setLoading(false);
    }
  }, [campaignId, navigate]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [combatLog]);

  const player = state?.participants.find(p => p.isPlayer);

  async function handleGridClick(x: number, y: number) {
    if (!state || !campaignId || !encounterId || acting) return;
    if (!state.isPlayerTurn) return;

    // Find what's at the clicked position
    const clickedParticipant = state.participants.find(
      p => p.position.x === x && p.position.y === y && p.hp > 0
    );

    if (selectedAction === 'move' && !clickedParticipant) {
      await doAction('move', undefined, { x, y });
    } else if ((selectedAction === 'attack' || selectedAction === 'aimedAttack') && clickedParticipant && !clickedParticipant.isPlayer) {
      await doAction(selectedAction, clickedParticipant.id);
    } else if (!selectedAction && clickedParticipant && !clickedParticipant.isPlayer) {
      // Quick attack on click
      await doAction('attack', clickedParticipant.id);
    }
  }

  async function doAction(actionType: CombatActionType, targetId?: string, targetPosition?: { x: number; y: number }) {
    if (!campaignId || !encounterId || acting) return;
    setActing(true);
    actionCounter.current++;
    const actionId = `combat-${Date.now()}-${actionCounter.current}`;

    try {
      const result = await combatAction({
        actionId,
        campaignId,
        encounterId,
        actionType,
        targetId,
        targetPosition,
      });

      // Append log entries
      const newLogs: CombatLogEntry[] = [];
      if (result.playerAction) newLogs.push(result.playerAction);
      if (result.npcActions) newLogs.push(...result.npcActions);
      setCombatLog(prev => [...prev, ...newLogs]);

      setState(result.state);
      setSelectedAction(null);

      if (result.combatEnded) {
        if (result.endResult === 'victory') {
          message.success(`Victory! ${result.xpGained ? `+${result.xpGained} XP` : ''}`);
        } else if (result.endResult === 'defeat') {
          message.error('You have been defeated...');
        }
      }
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActing(false);
    }
  }

  async function handleFlee() {
    if (!campaignId || !encounterId || acting) return;
    setActing(true);
    try {
      const result = await fleeCombat(campaignId, encounterId);
      setCombatLog(prev => [...prev, { actor: 'Player', action: 'flee', result: 'You fled from combat!' }]);
      setState(result.state);
      message.info('You fled from combat');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to flee');
    } finally {
      setActing(false);
    }
  }

  function handleEndReturn() {
    navigate(`/game/${campaignId}`);
  }

  if (loading || !state) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" tip="Entering combat..." />
      </div>
    );
  }

  const isEnded = state.status !== 'active';
  const gridW = state.gridWidth;
  const gridH = state.gridHeight;

  // Build grid cell lookup
  const participantMap = new Map<string, CombatParticipant>();
  for (const p of state.participants) {
    if (p.hp > 0) {
      participantMap.set(`${p.position.x},${p.position.y}`, p);
    }
  }

  // Calculate player move range for highlighting
  const moveRange = new Set<string>();
  if (selectedAction === 'move' && player && player.ap > 0) {
    const maxDist = Math.floor(player.ap / AP_COSTS.move);
    for (let dx = -maxDist; dx <= maxDist; dx++) {
      for (let dy = -maxDist; dy <= maxDist; dy++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy)); // Chebyshev
        if (dist <= maxDist && dist > 0) {
          const nx = player.position.x + dx;
          const ny = player.position.y + dy;
          if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH) {
            if (!participantMap.has(`${nx},${ny}`)) {
              moveRange.add(`${nx},${ny}`);
            }
          }
        }
      }
    }
  }

  // Attack range highlighting
  const attackRange = new Set<string>();
  if ((selectedAction === 'attack' || selectedAction === 'aimedAttack') && player) {
    const weaponRange = player.weapon?.range || 1;
    for (const p of state.participants) {
      if (!p.isPlayer && p.hp > 0) {
        const dist = Math.max(Math.abs(p.position.x - player.position.x), Math.abs(p.position.y - player.position.y));
        if (dist <= weaponRange) {
          attackRange.add(`${p.position.x},${p.position.y}`);
        }
      }
    }
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--color-bg)' }}>
      {/* Top bar */}
      <div style={{
        padding: '8px 16px',
        background: 'var(--color-surface)',
        borderBottom: '2px solid var(--color-red)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <Title level={4} style={{ margin: 0, fontFamily: 'var(--font-mono)', color: 'var(--color-red)' }}>
          COMBAT — Round {state.roundNumber}
        </Title>
        <Space>
          {state.isPlayerTurn && !isEnded && (
            <Tag color="green" style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>YOUR TURN</Tag>
          )}
          {!state.isPlayerTurn && !isEnded && (
            <Tag color="orange" style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>ENEMY TURN</Tag>
          )}
          {isEnded && (
            <Tag color={state.status === 'victory' ? 'green' : 'red'} style={{ fontFamily: 'var(--font-mono)', fontSize: 14 }}>
              {state.status.toUpperCase()}
            </Tag>
          )}
        </Space>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Left: Participants */}
        <div style={{
          width: 220,
          borderRight: '1px solid var(--color-border)',
          padding: 12,
          overflow: 'auto',
          background: 'var(--color-surface)',
        }}>
          <Text style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-green)', fontSize: 12, display: 'block', marginBottom: 8 }}>
            COMBATANTS
          </Text>
          {state.participants.map(p => (
            <div key={p.id} style={{
              padding: 8,
              marginBottom: 8,
              background: p.hp <= 0 ? 'rgba(255,0,0,0.05)' : p.isPlayer ? 'rgba(0,255,65,0.08)' : 'rgba(255,176,0,0.06)',
              border: `1px solid ${p.isPlayer ? 'var(--color-green)' : p.hp <= 0 ? '#333' : 'var(--color-amber)'}`,
              borderRadius: 4,
              opacity: p.hp <= 0 ? 0.4 : 1,
            }}>
              <Text style={{
                fontFamily: 'var(--font-mono)', fontSize: 12,
                color: p.isPlayer ? 'var(--color-green)' : 'var(--color-amber)',
                display: 'block',
              }}>
                {p.isPlayer ? '★ ' : ''}{p.name}
              </Text>
              <div style={{ marginTop: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10 }}>
                  <span><HeartOutlined style={{ color: 'var(--color-red)' }} /> {p.hp}/{p.maxHp}</span>
                  <span><ThunderboltOutlined style={{ color: 'var(--color-amber)' }} /> {p.ap}/{p.maxAp}</span>
                </div>
                <Progress
                  percent={Math.round((p.hp / p.maxHp) * 100)}
                  showInfo={false}
                  strokeColor={p.hp / p.maxHp > 0.5 ? 'var(--color-green)' : p.hp / p.maxHp > 0.25 ? 'var(--color-amber)' : 'var(--color-red)'}
                  trailColor="var(--color-bg)"
                  size="small"
                />
              </div>
              {p.weapon && (
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-dim)' }}>
                  {p.weapon.name} ({p.weapon.damage.min}-{p.weapon.damage.max})
                </Text>
              )}
            </div>
          ))}
        </div>

        {/* Center: Grid */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 16,
          }}>
            <div style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${gridW}, ${CELL_SIZE}px)`,
              gridTemplateRows: `repeat(${gridH}, ${CELL_SIZE}px)`,
              gap: 1,
              background: 'var(--color-border)',
              border: '2px solid var(--color-border)',
            }}>
              {Array.from({ length: gridH }, (_, y) =>
                Array.from({ length: gridW }, (_, x) => {
                  const key = `${x},${y}`;
                  const occupant = participantMap.get(key);
                  const isMove = moveRange.has(key);
                  const isAttack = attackRange.has(key);
                  let bg = 'var(--color-bg)';
                  let cursor = 'default';

                  if (isMove) {
                    bg = 'rgba(0,255,65,0.12)';
                    cursor = 'pointer';
                  }
                  if (isAttack && occupant) {
                    bg = 'rgba(255,68,68,0.2)';
                    cursor = 'crosshair';
                  }
                  if (occupant?.isPlayer) {
                    bg = 'rgba(0,255,65,0.15)';
                  } else if (occupant && !occupant.isPlayer) {
                    bg = 'rgba(255,176,0,0.15)';
                  }

                  return (
                    <div
                      key={key}
                      onClick={() => handleGridClick(x, y)}
                      style={{
                        width: CELL_SIZE,
                        height: CELL_SIZE,
                        background: bg,
                        cursor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                        transition: 'background 0.1s',
                      }}
                      onMouseEnter={e => {
                        if (isMove || isAttack) (e.currentTarget.style.background = isAttack ? 'rgba(255,68,68,0.35)' : 'rgba(0,255,65,0.25)');
                      }}
                      onMouseLeave={e => {
                        if (isMove) e.currentTarget.style.background = 'rgba(0,255,65,0.12)';
                        if (isAttack && occupant) e.currentTarget.style.background = 'rgba(255,176,0,0.15)';
                      }}
                    >
                      {occupant && (
                        <Tooltip title={`${occupant.name} — HP: ${occupant.hp}/${occupant.maxHp} AP: ${occupant.ap}`}>
                          <div style={{
                            width: CELL_SIZE - 8,
                            height: CELL_SIZE - 8,
                            borderRadius: '50%',
                            background: occupant.isPlayer
                              ? 'var(--color-green)'
                              : 'var(--color-amber)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: 'var(--font-mono)',
                            fontSize: 11,
                            fontWeight: 700,
                            color: '#000',
                            border: `2px solid ${occupant.isPlayer ? '#0a0' : '#c80'}`,
                            boxShadow: state.currentActorId === occupant.id
                              ? `0 0 8px ${occupant.isPlayer ? 'var(--color-green)' : 'var(--color-amber)'}`
                              : 'none',
                          }}>
                            {occupant.isPlayer ? '★' : occupant.name.charAt(0)}
                          </div>
                        </Tooltip>
                      )}
                      {/* Dead marker */}
                      {!occupant && state.participants.some(p => p.hp <= 0 && p.position.x === x && p.position.y === y) && (
                        <Text style={{ color: '#555', fontSize: 16 }}>✕</Text>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Action bar */}
          <div style={{
            padding: '10px 16px',
            borderTop: '2px solid var(--color-border)',
            background: 'var(--color-surface)',
            display: 'flex',
            justifyContent: 'center',
            gap: 8,
            flexWrap: 'wrap',
          }}>
            {!isEnded && state.isPlayerTurn && player && (
              <>
                <ActionButton
                  label="Move"
                  apCost={AP_COSTS.move}
                  playerAp={player.ap}
                  active={selectedAction === 'move'}
                  disabled={acting || player.ap < AP_COSTS.move}
                  onClick={() => setSelectedAction(selectedAction === 'move' ? null : 'move')}
                />
                <ActionButton
                  label="Attack"
                  apCost={AP_COSTS.attack}
                  playerAp={player.ap}
                  active={selectedAction === 'attack'}
                  disabled={acting || player.ap < AP_COSTS.attack}
                  onClick={() => setSelectedAction(selectedAction === 'attack' ? null : 'attack')}
                />
                <ActionButton
                  label="Aimed Shot"
                  apCost={AP_COSTS.aimedAttack}
                  playerAp={player.ap}
                  active={selectedAction === 'aimedAttack'}
                  disabled={acting || player.ap < AP_COSTS.aimedAttack}
                  onClick={() => setSelectedAction(selectedAction === 'aimedAttack' ? null : 'aimedAttack')}
                />
                <ActionButton
                  label="Defend"
                  apCost={AP_COSTS.defend}
                  playerAp={player.ap}
                  active={false}
                  disabled={acting || player.ap < AP_COSTS.defend}
                  onClick={() => doAction('defend')}
                />
                <ActionButton
                  label="Use Item"
                  apCost={AP_COSTS.useItem}
                  playerAp={player.ap}
                  active={false}
                  disabled={acting || player.ap < AP_COSTS.useItem}
                  onClick={() => doAction('useItem')}
                />
                <Button
                  danger
                  size="small"
                  icon={<StopOutlined />}
                  disabled={acting}
                  onClick={handleFlee}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}
                >
                  Flee
                </Button>
              </>
            )}
            {isEnded && (
              <Button
                type="primary"
                size="large"
                icon={<ArrowLeftOutlined />}
                onClick={handleEndReturn}
              >
                Return to Wasteland
              </Button>
            )}
            {acting && <Spin size="small" />}
          </div>
        </div>

        {/* Right: Combat log */}
        <div style={{
          width: 280,
          borderLeft: '1px solid var(--color-border)',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--color-surface)',
        }}>
          <div style={{
            padding: '8px 12px',
            borderBottom: '1px solid var(--color-border)',
          }}>
            <Text style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-green)', fontSize: 12 }}>
              COMBAT LOG
            </Text>
          </div>
          <div
            ref={logRef}
            style={{
              flex: 1,
              overflow: 'auto',
              padding: 8,
            }}
          >
            {combatLog.map((entry, i) => (
              <div key={i} style={{
                padding: '4px 0',
                borderBottom: '1px solid rgba(61,61,42,0.3)',
                fontSize: 12,
              }}>
                <Text style={{
                  fontFamily: 'var(--font-mono)',
                  color: entry.actor === 'System' ? 'var(--color-amber)'
                    : entry.action === 'move' ? 'var(--color-text-dim)'
                    : entry.result.includes('Hit') ? 'var(--color-red)'
                    : entry.result.includes('Missed') ? 'var(--color-text-dim)'
                    : 'var(--color-text)',
                  fontSize: 11,
                  lineHeight: 1.4,
                  display: 'block',
                }}>
                  {entry.result}
                </Text>
              </div>
            ))}
            {combatLog.length === 0 && (
              <Text style={{ color: 'var(--color-text-dim)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                Combat begins...
              </Text>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActionButton({ label, apCost, playerAp, active, disabled, onClick }: {
  label: string;
  apCost: number;
  playerAp: number;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip title={`Cost: ${apCost} AP`}>
      <Button
        size="small"
        type={active ? 'primary' : 'default'}
        disabled={disabled}
        onClick={onClick}
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          borderColor: active ? 'var(--color-green)' : undefined,
        }}
      >
        {label}
        <Tag
          color={playerAp >= apCost ? 'blue' : 'red'}
          style={{ marginLeft: 4, fontSize: 9, padding: '0 4px' }}
        >
          {apCost}AP
        </Tag>
      </Button>
    </Tooltip>
  );
}

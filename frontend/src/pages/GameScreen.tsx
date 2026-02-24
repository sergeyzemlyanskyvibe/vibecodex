import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Row, Col, Card, Button, Typography, Tag, Progress, List,
  Collapse, Spin, message, Modal, Input, Tooltip,
} from 'antd';
import {
  HeartOutlined, ThunderboltOutlined,
  BookOutlined, TeamOutlined, SaveOutlined, HomeOutlined,
  EnvironmentOutlined, ReloadOutlined, FireOutlined, RiseOutlined,
} from '@ant-design/icons';
import {
  getWorldState, performAction, generateScene,
  getSaveSlots, saveGame, startCombat,
  getCharacter, allocateSkillPoints,
} from '../api/client.ts';
import type {
  Character, Campaign, SpecialStats, SkillEntry,
  AvailableAction, Quest, EventLogEntry, FactionRelation, SaveSlot,
} from '../types/game.ts';
import { SKILL_LABELS } from '../types/game.ts';

const { Title, Text, Paragraph } = Typography;

interface WorldState {
  campaign: Campaign;
  character: Character;
  stats: SpecialStats;
  skills: SkillEntry[];
  factions: FactionRelation[];
  activeQuests: Quest[];
  recentEvents: EventLogEntry[];
  discoveredNodes: { id: string; name: string; biome: string; discoveredAt: string }[];
}

export default function GameScreen() {
  const { campaignId } = useParams<{ campaignId: string }>();
  const navigate = useNavigate();

  const [world, setWorld] = useState<WorldState | null>(null);
  const [actions, setActions] = useState<AvailableAction[]>([]);
  const [narrative, setNarrative] = useState('');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [slots, setSlots] = useState<SaveSlot[]>([]);
  const [saveName, setSaveName] = useState('');
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [skillPointsAvailable, setSkillPointsAvailable] = useState(0);
  const [skillAllocation, setSkillAllocation] = useState<Record<string, number>>({});
  const [allocating, setAllocating] = useState(false);

  const narrativeRef = useRef<HTMLDivElement>(null);
  const actionCounter = useRef(0);

  const loadWorld = useCallback(async () => {
    if (!campaignId) return;
    try {
      const data = await getWorldState(campaignId);
      setWorld(data);

      // Check for available skill points (level-up)
      if (data.character) {
        try {
          const charData = await getCharacter(campaignId);
          if (charData.skillPointsAvailable > 0) {
            setSkillPointsAvailable(charData.skillPointsAvailable);
          }
        } catch { /* ignore */ }
      }

      // If we don't have actions yet, generate a scene
      if (actions.length === 0 && !narrative) {
        const scene = await generateScene(campaignId);
        setNarrative(scene.narrative);
        setActions(scene.availableActions);
      }
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to load world');
    } finally {
      setLoading(false);
    }
  }, [campaignId, actions.length, narrative]);

  useEffect(() => {
    loadWorld();
  }, [loadWorld]);

  useEffect(() => {
    if (narrativeRef.current) {
      narrativeRef.current.scrollTop = narrativeRef.current.scrollHeight;
    }
  }, [narrative]);

  async function handleAction(action: AvailableAction) {
    if (!campaignId || acting) return;
    setActing(true);
    actionCounter.current += 1;
    const actionId = `${campaignId}-${Date.now()}-${actionCounter.current}`;

    try {
      const result = await performAction({
        actionId,
        campaignId,
        actionType: action.type,
        params: { selectedAction: action },
      });

      // Combat trigger — navigate to combat screen
      if (result.consequences?.combatEncounterId) {
        navigate(`/combat/${campaignId}/${result.consequences.combatEncounterId}`);
        return;
      }

      setNarrative(prev => prev + '\n\n---\n\n' + result.narrative);
      setActions(result.availableActions);

      // Notifications
      if (result.consequences?.xpGained) {
        message.success(`+${result.consequences.xpGained} XP`);
      }
      if (result.check) {
        const checkMsg = `${result.check.result.toUpperCase()} (rolled ${result.check.roll} vs ${result.check.target})`;
        message.info(checkMsg);
      }
      if (result.consequences?.reputationChanges) {
        for (const rc of result.consequences.reputationChanges) {
          message.info(`${rc.faction}: ${rc.delta > 0 ? '+' : ''}${rc.delta} reputation`);
        }
      }
      if (result.consequences?.hpChange) {
        message.warning(`HP ${result.consequences.hpChange > 0 ? '+' : ''}${result.consequences.hpChange}`);
      }

      // Refresh world state
      const data = await getWorldState(campaignId);
      setWorld(data);

      // Check for level-up (unspent skill points)
      try {
        const charData = await getCharacter(campaignId);
        if (charData.skillPointsAvailable > 0) {
          setSkillPointsAvailable(charData.skillPointsAvailable);
          message.success(`Level up! You have ${charData.skillPointsAvailable} skill points to allocate.`);
        }
      } catch { /* ignore */ }
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActing(false);
    }
  }

  async function handleNewScene() {
    if (!campaignId || acting) return;
    setActing(true);
    try {
      const scene = await generateScene(campaignId);
      setNarrative(prev => prev + '\n\n===\n\n' + scene.narrative);
      setActions(scene.availableActions);
      const data = await getWorldState(campaignId);
      setWorld(data);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to generate scene');
    } finally {
      setActing(false);
    }
  }

  async function handleStartCombat() {
    if (!campaignId || acting) return;
    setActing(true);
    try {
      const result = await startCombat(campaignId);
      navigate(`/combat/${campaignId}/${result.encounterId}`);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to start combat');
    } finally {
      setActing(false);
    }
  }

  function openLevelUp() {
    setSkillAllocation({});
    setLevelUpOpen(true);
  }

  async function handleAllocateSkills() {
    if (!campaignId) return;
    const total = Object.values(skillAllocation).reduce((s, v) => s + v, 0);
    if (total <= 0) {
      message.warning('Allocate at least 1 skill point');
      return;
    }
    setAllocating(true);
    try {
      const result = await allocateSkillPoints(campaignId, skillAllocation);
      setSkillPointsAvailable(result.skillPointsAvailable);
      message.success(`Allocated ${total} skill points!`);
      setLevelUpOpen(false);
      setSkillAllocation({});
      // Refresh world state for updated skills
      const data = await getWorldState(campaignId);
      setWorld(data);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Allocation failed');
    } finally {
      setAllocating(false);
    }
  }

  function updateSkillAlloc(skillName: string, delta: number) {
    setSkillAllocation(prev => {
      const current = prev[skillName] || 0;
      const newVal = Math.max(0, current + delta);
      const totalOther = Object.entries(prev)
        .filter(([k]) => k !== skillName)
        .reduce((s, [, v]) => s + v, 0);
      if (totalOther + newVal > skillPointsAvailable) return prev;
      return { ...prev, [skillName]: newVal };
    });
  }

  async function openSaveModal() {
    setSaveModalOpen(true);
    try {
      const data = await getSaveSlots();
      setSlots(data.slots);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to load slots');
    }
  }

  async function handleSave(slotNumber: number) {
    if (!campaignId) return;
    try {
      await saveGame(slotNumber, campaignId, saveName || undefined);
      message.success(`Saved to slot ${slotNumber}`);
      setSaveModalOpen(false);
      setSaveName('');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Save failed');
    }
  }

  if (loading || !world) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" tip="Loading wasteland..." />
      </div>
    );
  }

  const { campaign, character, stats, skills, factions, activeQuests } = world;

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Top bar */}
      <div style={{
        padding: '8px 16px',
        background: 'var(--color-surface)',
        borderBottom: '1px solid var(--color-border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Title level={4} style={{
            margin: 0,
            fontFamily: 'var(--font-mono)',
            color: 'var(--color-green)',
          }}>
            {character.name}
          </Title>
          <Tag color="green">Lvl {character.level}</Tag>
          <Tag color="blue">Turn {campaign.turnNumber}</Tag>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {skillPointsAvailable > 0 && (
            <Button
              icon={<RiseOutlined />}
              onClick={openLevelUp}
              size="small"
              type="primary"
              style={{ background: 'var(--color-amber)', borderColor: 'var(--color-amber)', color: '#000' }}
            >
              Level Up! ({skillPointsAvailable} pts)
            </Button>
          )}
          <Button icon={<SaveOutlined />} onClick={openSaveModal} size="small">Save</Button>
          <Button icon={<HomeOutlined />} onClick={() => navigate('/')} size="small">Menu</Button>
        </div>
      </div>

      {/* Main content */}
      <Row style={{ flex: 1, overflow: 'hidden' }}>
        {/* Left sidebar: Character info */}
        <Col
          xs={0} md={6}
          style={{
            height: '100%',
            overflow: 'auto',
            borderRight: '1px solid var(--color-border)',
            padding: 12,
          }}
        >
          {/* HP/AP bars */}
          <Card size="small" title="VITALS" style={{ marginBottom: 12 }}>
            <div style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  <HeartOutlined style={{ color: 'var(--color-red)' }} /> HP
                </Text>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {character.hp}/{character.maxHp}
                </Text>
              </div>
              <Progress
                percent={Math.round((character.hp / character.maxHp) * 100)}
                showInfo={false}
                strokeColor="var(--color-red)"
                trailColor="var(--color-bg)"
                size="small"
              />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  <ThunderboltOutlined style={{ color: 'var(--color-amber)' }} /> AP
                </Text>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {character.ap}/{character.maxAp}
                </Text>
              </div>
              <Progress
                percent={Math.round((character.ap / character.maxAp) * 100)}
                showInfo={false}
                strokeColor="var(--color-amber)"
                trailColor="var(--color-bg)"
                size="small"
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--color-text-dim)' }}>
                XP: {character.xp} &nbsp;|&nbsp; AC: {character.ac} &nbsp;|&nbsp; Crit: {character.critChance}%
              </Text>
            </div>
          </Card>

          {/* SPECIAL stats */}
          <Card size="small" title="S.P.E.C.I.A.L." style={{ marginBottom: 12 }}>
            {stats && (['strength', 'perception', 'endurance', 'charisma', 'intelligence', 'agility', 'luck'] as const).map(key => (
              <div key={key} style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '2px 0',
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
              }}>
                <Text style={{ color: 'var(--color-amber)', textTransform: 'uppercase' }}>
                  {key.slice(0, 3)}
                </Text>
                <Text style={{ color: 'var(--color-green)' }}>
                  {stats[key as keyof SpecialStats]}
                </Text>
              </div>
            ))}
          </Card>

          {/* Skills */}
          <Collapse
            size="small"
            items={[{
              key: 'skills',
              label: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-green)' }}>SKILLS</span>,
              children: (
                <div>
                  {skills.map(s => (
                    <div key={s.skillName} style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '2px 0',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                    }}>
                      <Text style={{ color: s.tagBonus > 0 ? 'var(--color-green)' : 'var(--color-text-dim)' }}>
                        {SKILL_LABELS[s.skillName] || s.skillName}
                      </Text>
                      <Text style={{ color: 'var(--color-green)' }}>{s.effectiveValue}%</Text>
                    </div>
                  ))}
                </div>
              ),
            }]}
            style={{ background: 'var(--color-surface)' }}
          />
        </Col>

        {/* Center: Narrative + Actions */}
        <Col
          xs={24} md={12}
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Narrative area */}
          <div
            ref={narrativeRef}
            style={{
              flex: 1,
              overflow: 'auto',
              padding: 20,
              background: 'var(--color-bg)',
            }}
          >
            {narrative.split(/\n\n(?:---|\=\=\=)\n\n/).map((section, i) => (
              <div key={i} style={{ marginBottom: 16 }}>
                {i > 0 && (
                  <div style={{
                    borderTop: '1px solid var(--color-border)',
                    margin: '16px 0',
                  }} />
                )}
                <Paragraph style={{
                  color: 'var(--color-text)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 14,
                  lineHeight: 1.8,
                  whiteSpace: 'pre-wrap',
                  margin: 0,
                }}>
                  {section.trim()}
                </Paragraph>
              </div>
            ))}
            {acting && (
              <div style={{ textAlign: 'center', padding: 16 }}>
                <Spin tip="The wasteland responds..." />
              </div>
            )}
          </div>

          {/* Actions panel */}
          <div style={{
            padding: 12,
            borderTop: '2px solid var(--color-border)',
            background: 'var(--color-surface)',
          }}>
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              justifyContent: 'center',
            }}>
              {actions.map(action => (
                <Tooltip
                  key={action.id}
                  title={
                    <div>
                      {action.description && <div>{action.description}</div>}
                      {action.requiresCheck && (
                        <div style={{ marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                          Check: {action.requiresCheck.skill || action.requiresCheck.stat}
                          {' '}(DC {action.requiresCheck.difficulty})
                        </div>
                      )}
                    </div>
                  }
                >
                  <Button
                    onClick={() => handleAction(action)}
                    disabled={acting}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      height: 'auto',
                      padding: '6px 16px',
                      whiteSpace: 'normal',
                      textAlign: 'left',
                    }}
                  >
                    {action.label}
                    {action.requiresCheck && (
                      <Tag
                        color="blue"
                        style={{ marginLeft: 8, fontSize: 10 }}
                      >
                        {action.requiresCheck.skill || action.requiresCheck.stat}
                      </Tag>
                    )}
                  </Button>
                </Tooltip>
              ))}
              <Button
                icon={<ReloadOutlined />}
                onClick={handleNewScene}
                disabled={acting}
                style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}
              >
                New Scene
              </Button>
              <Button
                icon={<FireOutlined />}
                onClick={handleStartCombat}
                disabled={acting}
                danger
                style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}
              >
                Fight!
              </Button>
            </div>
          </div>
        </Col>

        {/* Right sidebar: Quests, Factions, Log */}
        <Col
          xs={0} md={6}
          style={{
            height: '100%',
            overflow: 'auto',
            borderLeft: '1px solid var(--color-border)',
            padding: 12,
          }}
        >
          {/* Quests */}
          <Card
            size="small"
            title={<><BookOutlined /> QUESTS</>}
            style={{ marginBottom: 12 }}
          >
            {activeQuests.length === 0 ? (
              <Text style={{ color: 'var(--color-text-dim)', fontSize: 12 }}>No active quests</Text>
            ) : (
              activeQuests.map(quest => (
                <div key={quest.id} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      color: quest.type === 'main' ? 'var(--color-amber)' : 'var(--color-green)',
                    }}>
                      {quest.name}
                    </Text>
                    <Tag color={quest.type === 'main' ? 'gold' : 'green'} style={{ fontSize: 10 }}>
                      {quest.type}
                    </Tag>
                  </div>
                  <Text style={{ fontSize: 11, color: 'var(--color-text-dim)' }}>
                    {quest.description}
                  </Text>
                  {quest.stages?.filter(s => s.status === 'active').map(stage => (
                    <div key={stage.id} style={{ paddingLeft: 8, marginTop: 2 }}>
                      <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-dim)' }}>
                        {'>'} {stage.name}
                      </Text>
                    </div>
                  ))}
                </div>
              ))
            )}
          </Card>

          {/* Factions */}
          <Card
            size="small"
            title={<><TeamOutlined /> FACTIONS</>}
            style={{ marginBottom: 12 }}
          >
            {factions
              .filter(f => f.status !== 'unknown')
              .map(f => (
                <div key={f.factionName} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '3px 0',
                  borderBottom: '1px solid var(--color-border)',
                }}>
                  <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                    {f.factionName}
                  </Text>
                  <Tag
                    color={f.reputation > 0 ? 'green' : f.reputation < 0 ? 'red' : 'default'}
                    style={{ fontSize: 10 }}
                  >
                    {f.reputation > 0 ? '+' : ''}{f.reputation}
                  </Tag>
                </div>
              ))}
            {factions.filter(f => f.status !== 'unknown').length === 0 && (
              <Text style={{ color: 'var(--color-text-dim)', fontSize: 12 }}>No known factions</Text>
            )}
          </Card>

          {/* Map nodes */}
          <Card
            size="small"
            title={<><EnvironmentOutlined /> LOCATIONS</>}
            style={{ marginBottom: 12 }}
          >
            {world.discoveredNodes.map(node => (
              <div key={node.id} style={{ padding: '2px 0' }}>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--color-text)' }}>
                  {node.name}
                </Text>
                <Text style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--color-text-dim)', marginLeft: 6 }}>
                  [{node.biome}]
                </Text>
              </div>
            ))}
          </Card>

          {/* Recent events */}
          <Collapse
            size="small"
            items={[{
              key: 'log',
              label: <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-green)' }}>EVENT LOG</span>,
              children: (
                <div style={{ maxHeight: 200, overflow: 'auto' }}>
                  {world.recentEvents.map(ev => (
                    <div key={ev.id} style={{
                      padding: '4px 0',
                      borderBottom: '1px solid var(--color-border)',
                    }}>
                      <Tag style={{ fontSize: 9 }}>{ev.eventType}</Tag>
                      <Text style={{ fontSize: 11, color: 'var(--color-text-dim)' }}>
                        {ev.description.slice(0, 80)}{ev.description.length > 80 ? '...' : ''}
                      </Text>
                    </div>
                  ))}
                </div>
              ),
            }]}
            style={{ background: 'var(--color-surface)' }}
          />
        </Col>
      </Row>

      {/* Save Modal */}
      <Modal
        title="SAVE GAME"
        open={saveModalOpen}
        onCancel={() => setSaveModalOpen(false)}
        footer={null}
        width={400}
      >
        <div style={{ marginBottom: 16 }}>
          <Text style={{ color: 'var(--color-text-dim)', fontSize: 12, display: 'block', marginBottom: 4 }}>
            Save name (optional)
          </Text>
          <Input
            value={saveName}
            onChange={e => setSaveName(e.target.value)}
            placeholder={`${character.name} - Turn ${campaign.turnNumber}`}
          />
        </div>
        <List
          dataSource={slots}
          renderItem={(slot) => (
            <List.Item
              style={{ cursor: 'pointer', borderColor: 'var(--color-border)' }}
              onClick={() => handleSave(slot.slotNumber)}
            >
              <List.Item.Meta
                title={
                  <span style={{ color: 'var(--color-green)', fontFamily: 'var(--font-mono)' }}>
                    Slot {slot.slotNumber}: {slot.name || '— Empty —'}
                  </span>
                }
                description={
                  slot.savedAt
                    ? <span style={{ color: 'var(--color-text-dim)' }}>
                        Saved: {new Date(slot.savedAt).toLocaleString()}
                      </span>
                    : <span style={{ color: 'var(--color-text-dim)' }}>Empty slot</span>
                }
              />
            </List.Item>
          )}
        />
      </Modal>

      {/* Level-Up Skill Allocation Modal */}
      <Modal
        title={
          <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-amber)' }}>
            <RiseOutlined /> LEVEL UP — Allocate Skill Points
          </span>
        }
        open={levelUpOpen}
        onCancel={() => setLevelUpOpen(false)}
        onOk={handleAllocateSkills}
        okText={`Confirm (${Object.values(skillAllocation).reduce((s, v) => s + v, 0)}/${skillPointsAvailable})`}
        okButtonProps={{ disabled: allocating || Object.values(skillAllocation).reduce((s, v) => s + v, 0) === 0 }}
        cancelButtonProps={{ disabled: allocating }}
        width={500}
      >
        <div style={{ marginBottom: 12 }}>
          <Text style={{
            fontFamily: 'var(--font-mono)',
            color: 'var(--color-green)',
            fontSize: 14,
          }}>
            Points remaining: {skillPointsAvailable - Object.values(skillAllocation).reduce((s, v) => s + v, 0)}
          </Text>
        </div>
        <div style={{ maxHeight: 400, overflow: 'auto' }}>
          {skills.map(skill => {
            const alloc = skillAllocation[skill.skillName] || 0;
            const remaining = skillPointsAvailable - Object.values(skillAllocation).reduce((s, v) => s + v, 0);
            return (
              <div key={skill.skillName} style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6px 0',
                borderBottom: '1px solid var(--color-border)',
              }}>
                <Text style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  color: skill.tagBonus > 0 ? 'var(--color-green)' : 'var(--color-text)',
                  width: 140,
                }}>
                  {SKILL_LABELS[skill.skillName] || skill.skillName}
                </Text>
                <Text style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  color: 'var(--color-text-dim)',
                  width: 50,
                  textAlign: 'center',
                }}>
                  {skill.effectiveValue + alloc}%
                </Text>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  <Button
                    size="small"
                    disabled={alloc <= 0}
                    onClick={() => updateSkillAlloc(skill.skillName, -1)}
                    style={{ width: 28, padding: 0, fontFamily: 'var(--font-mono)' }}
                  >
                    -
                  </Button>
                  <Text style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 13,
                    color: alloc > 0 ? 'var(--color-amber)' : 'var(--color-text-dim)',
                    width: 30,
                    textAlign: 'center',
                  }}>
                    {alloc > 0 ? `+${alloc}` : '0'}
                  </Text>
                  <Button
                    size="small"
                    disabled={remaining <= 0}
                    onClick={() => updateSkillAlloc(skill.skillName, 1)}
                    style={{ width: 28, padding: 0, fontFamily: 'var(--font-mono)' }}
                  >
                    +
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

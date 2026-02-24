import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button, Card, Input, Row, Col, Typography, Tag, Tooltip,
  Divider, message, Space,
} from 'antd';
import { MinusOutlined, PlusOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { createCharacter } from '../api/client.ts';
import {
  type SpecialStats,
  SKILL_LABELS, TRAIT_INFO, ALL_SKILLS, ALL_TRAITS,
} from '../types/game.ts';

const { Title, Text } = Typography;

const SPECIAL_POOL = 40;
const SPECIAL_MIN = 1;
const SPECIAL_MAX = 10;
const MAX_TRAITS = 2;
const TAG_COUNT = 3;

const SPECIAL_KEYS: (keyof SpecialStats)[] = [
  'strength', 'perception', 'endurance', 'charisma',
  'intelligence', 'agility', 'luck',
];

const SPECIAL_ABBR: Record<string, string> = {
  strength: 'STR', perception: 'PER', endurance: 'END',
  charisma: 'CHR', intelligence: 'INT', agility: 'AGL', luck: 'LCK',
};

const SPECIAL_DESC: Record<string, string> = {
  strength: 'Raw physical strength. Affects melee damage and carry weight.',
  perception: 'Awareness and senses. Affects ranged accuracy and detection.',
  endurance: 'Stamina and toughness. Affects HP and resistances.',
  charisma: 'Personal magnetism. Affects NPC reactions and party size.',
  intelligence: 'Mental acuity. Affects skill points per level and dialogue.',
  agility: 'Quickness and dexterity. Affects action points and AC.',
  luck: 'Fortune. Affects critical chance and random encounters.',
};

const SKILL_BASE_FORMULAS: Record<string, (s: SpecialStats) => number> = {
  smallGuns: (s) => 5 + 4 * s.agility,
  bigGuns: (s) => 2 * s.agility,
  energyWeapons: (s) => 2 * s.agility,
  unarmed: (s) => 30 + 2 * (s.agility + s.strength),
  meleeWeapons: (s) => 20 + 2 * (s.agility + s.strength),
  throwing: (s) => 4 * s.agility,
  firstAid: (s) => 2 * (s.perception + s.intelligence),
  doctor: (s) => 5 + s.perception + s.intelligence,
  sneak: (s) => 5 + 3 * s.agility,
  lockpick: (s) => 10 + s.perception + s.agility,
  steal: (s) => 3 * s.agility,
  traps: (s) => 10 + s.perception + s.agility,
  science: (s) => 4 * s.intelligence,
  repair: (s) => 3 * s.intelligence,
  speech: (s) => 5 * s.charisma,
  barter: (s) => 4 * s.charisma,
  gambling: (s) => 5 * s.luck,
  outdoorsman: (s) => 2 * (s.endurance + s.intelligence),
};

function getDefaultSpecial(): SpecialStats {
  return { strength: 5, perception: 5, endurance: 5, charisma: 5, intelligence: 6, agility: 6, luck: 8 };
}

export default function CharacterCreation() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [special, setSpecial] = useState<SpecialStats>(getDefaultSpecial);
  const [tagSkills, setTagSkills] = useState<string[]>([]);
  const [traits, setTraits] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const pointsUsed = useMemo(() =>
    SPECIAL_KEYS.reduce((sum, k) => sum + special[k], 0),
    [special]
  );
  const pointsRemaining = SPECIAL_POOL - pointsUsed;

  function adjustStat(key: keyof SpecialStats, delta: number) {
    setSpecial(prev => {
      const newVal = prev[key] + delta;
      if (newVal < SPECIAL_MIN || newVal > SPECIAL_MAX) return prev;
      const newTotal = pointsUsed + delta;
      if (newTotal > SPECIAL_POOL) return prev;
      return { ...prev, [key]: newVal };
    });
  }

  function toggleTag(skill: string) {
    setTagSkills(prev =>
      prev.includes(skill)
        ? prev.filter(s => s !== skill)
        : prev.length < TAG_COUNT ? [...prev, skill] : prev
    );
  }

  function toggleTrait(trait: string) {
    setTraits(prev =>
      prev.includes(trait)
        ? prev.filter(t => t !== trait)
        : prev.length < MAX_TRAITS ? [...prev, trait] : prev
    );
  }

  const derivedStats = useMemo(() => ({
    hp: 15 + special.strength + 2 * special.endurance,
    ap: Math.floor(special.agility / 2) + 5,
    ac: special.agility,
    meleeDmg: Math.max(1, special.strength - 5),
    carryWeight: 25 + 15 * special.strength,
    sequence: 2 * special.perception,
    critChance: special.luck,
  }), [special]);

  const canSubmit = name.trim() && tagSkills.length === TAG_COUNT && pointsRemaining === 0;

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const data = await createCharacter({
        characterName: name.trim(),
        campaignName: campaignName.trim() || undefined,
        special: { ...special },
        tagSkills: tagSkills as [string, string, string],
        traits,
      });
      navigate(`/game/${data.campaign.id}`);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to create character');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px' }}>
      <Button
        type="text"
        icon={<ArrowLeftOutlined />}
        onClick={() => navigate('/')}
        style={{ color: 'var(--color-text-dim)', marginBottom: 16 }}
      >
        Back
      </Button>

      <Title level={2} style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-green)', textAlign: 'center' }}>
        CHARACTER CREATION
      </Title>

      <Row gutter={[16, 16]}>
        {/* Left column: Name + SPECIAL */}
        <Col xs={24} md={8}>
          <Card title="IDENTITY" size="small">
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <div>
                <Text style={{ color: 'var(--color-text-dim)', fontSize: 12 }}>Character Name</Text>
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Vault Dweller"
                  maxLength={30}
                />
              </div>
              <div>
                <Text style={{ color: 'var(--color-text-dim)', fontSize: 12 }}>Campaign Name (optional)</Text>
                <Input
                  value={campaignName}
                  onChange={e => setCampaignName(e.target.value)}
                  placeholder="My Wasteland Adventure"
                  maxLength={40}
                />
              </div>
            </Space>
          </Card>

          <Card
            title="S.P.E.C.I.A.L."
            size="small"
            style={{ marginTop: 16 }}
            extra={
              <Tag color={pointsRemaining === 0 ? 'green' : 'orange'} style={{ fontWeight: 700 }}>
                {pointsRemaining} pts
              </Tag>
            }
          >
            {SPECIAL_KEYS.map(key => (
              <Tooltip key={key} title={SPECIAL_DESC[key]} placement="right">
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  borderBottom: '1px solid var(--color-border)',
                }}>
                  <Text style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-amber)', width: 40 }}>
                    {SPECIAL_ABBR[key]}
                  </Text>
                  <Space size="small">
                    <Button
                      size="small"
                      icon={<MinusOutlined />}
                      disabled={special[key] <= SPECIAL_MIN}
                      onClick={() => adjustStat(key, -1)}
                    />
                    <Text style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 18,
                      fontWeight: 700,
                      color: 'var(--color-green)',
                      width: 28,
                      textAlign: 'center',
                      display: 'inline-block',
                    }}>
                      {special[key]}
                    </Text>
                    <Button
                      size="small"
                      icon={<PlusOutlined />}
                      disabled={special[key] >= SPECIAL_MAX || pointsRemaining <= 0}
                      onClick={() => adjustStat(key, 1)}
                    />
                  </Space>
                </div>
              </Tooltip>
            ))}
          </Card>

          <Card title="DERIVED STATS" size="small" style={{ marginTop: 16 }}>
            {[
              ['Hit Points', derivedStats.hp],
              ['Action Points', derivedStats.ap],
              ['Armor Class', derivedStats.ac],
              ['Melee Damage', derivedStats.meleeDmg],
              ['Carry Weight', `${derivedStats.carryWeight} lbs`],
              ['Sequence', derivedStats.sequence],
              ['Crit Chance', `${derivedStats.critChance}%`],
            ].map(([label, value]) => (
              <div key={label as string} style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '3px 0',
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
              }}>
                <Text style={{ color: 'var(--color-text-dim)' }}>{label}</Text>
                <Text style={{ color: 'var(--color-green)' }}>{value}</Text>
              </div>
            ))}
          </Card>
        </Col>

        {/* Middle column: Skills */}
        <Col xs={24} md={8}>
          <Card
            title="TAG SKILLS"
            size="small"
            extra={
              <Tag color={tagSkills.length === TAG_COUNT ? 'green' : 'orange'}>
                {tagSkills.length}/{TAG_COUNT}
              </Tag>
            }
          >
            <Text style={{ color: 'var(--color-text-dim)', fontSize: 12, display: 'block', marginBottom: 8 }}>
              Choose {TAG_COUNT} skills to specialize in (+20 bonus)
            </Text>
            {ALL_SKILLS.map(skill => {
              const baseVal = SKILL_BASE_FORMULAS[skill]?.(special) ?? 0;
              const isTagged = tagSkills.includes(skill);
              const effective = baseVal + (isTagged ? 20 : 0);
              return (
                <div
                  key={skill}
                  onClick={() => toggleTag(skill)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '5px 8px',
                    cursor: 'pointer',
                    background: isTagged ? 'rgba(0,255,65,0.08)' : 'transparent',
                    borderLeft: isTagged ? '3px solid var(--color-green)' : '3px solid transparent',
                    borderBottom: '1px solid var(--color-border)',
                    transition: 'all 0.15s',
                  }}
                >
                  <Text style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 13,
                    color: isTagged ? 'var(--color-green)' : 'var(--color-text)',
                  }}>
                    {SKILL_LABELS[skill] || skill}
                  </Text>
                  <Text style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 13,
                    color: isTagged ? 'var(--color-green)' : 'var(--color-text-dim)',
                  }}>
                    {effective}%
                  </Text>
                </div>
              );
            })}
          </Card>
        </Col>

        {/* Right column: Traits + Submit */}
        <Col xs={24} md={8}>
          <Card
            title="TRAITS"
            size="small"
            extra={
              <Tag color={traits.length <= MAX_TRAITS ? 'green' : 'red'}>
                {traits.length}/{MAX_TRAITS}
              </Tag>
            }
          >
            <Text style={{ color: 'var(--color-text-dim)', fontSize: 12, display: 'block', marginBottom: 8 }}>
              Optional: choose up to {MAX_TRAITS} traits (permanent)
            </Text>
            {ALL_TRAITS.map(trait => {
              const info = TRAIT_INFO[trait];
              const isSelected = traits.includes(trait);
              return (
                <div
                  key={trait}
                  onClick={() => toggleTrait(trait)}
                  style={{
                    padding: '6px 8px',
                    cursor: 'pointer',
                    background: isSelected ? 'rgba(255,176,0,0.08)' : 'transparent',
                    borderLeft: isSelected ? '3px solid var(--color-amber)' : '3px solid transparent',
                    borderBottom: '1px solid var(--color-border)',
                    transition: 'all 0.15s',
                  }}
                >
                  <Text style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 13,
                    color: isSelected ? 'var(--color-amber)' : 'var(--color-text)',
                    display: 'block',
                  }}>
                    {info?.label || trait}
                  </Text>
                  <Text style={{ fontSize: 11, color: 'var(--color-text-dim)' }}>
                    {info?.description}
                  </Text>
                </div>
              );
            })}
          </Card>

          <Divider />

          <Button
            type="primary"
            size="large"
            block
            loading={submitting}
            disabled={!canSubmit}
            onClick={handleSubmit}
          >
            BEGIN ADVENTURE
          </Button>
          {!canSubmit && (
            <Text style={{
              color: 'var(--color-text-dim)',
              fontSize: 12,
              display: 'block',
              textAlign: 'center',
              marginTop: 8,
            }}>
              {!name.trim() && 'Enter a character name. '}
              {pointsRemaining !== 0 && `Allocate all SPECIAL points (${pointsRemaining} remaining). `}
              {tagSkills.length !== TAG_COUNT && `Select ${TAG_COUNT} tag skills (${tagSkills.length} selected). `}
            </Text>
          )}
        </Col>
      </Row>
    </div>
  );
}

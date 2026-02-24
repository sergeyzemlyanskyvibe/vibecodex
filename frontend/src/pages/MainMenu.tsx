import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Typography, Space, Modal, List, Spin, message } from 'antd';
import { PlusOutlined, FolderOpenOutlined } from '@ant-design/icons';
import { getSaveSlots, loadGame } from '../api/client.ts';
import type { SaveSlot } from '../types/game.ts';

const { Title, Text } = Typography;

export default function MainMenu() {
  const navigate = useNavigate();
  const [loadModalOpen, setLoadModalOpen] = useState(false);
  const [slots, setSlots] = useState<SaveSlot[]>([]);
  const [loading, setLoading] = useState(false);

  async function openLoadModal() {
    setLoadModalOpen(true);
    setLoading(true);
    try {
      const data = await getSaveSlots();
      setSlots(data.slots);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to load save slots');
    } finally {
      setLoading(false);
    }
  }

  async function handleLoad(slot: SaveSlot) {
    if (!slot.campaignId) return;
    setLoading(true);
    try {
      const data = await loadGame(slot.slotNumber);
      setLoadModalOpen(false);
      navigate(`/game/${data.campaignId}`);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : 'Failed to load game');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: 32,
    }}>
      <Title style={{
        fontFamily: 'var(--font-mono)',
        color: 'var(--color-green)',
        fontSize: 48,
        textShadow: '0 0 20px rgba(0, 255, 65, 0.3)',
        marginBottom: 8,
      }}>
        VIBECODEX
      </Title>
      <Text style={{
        color: 'var(--color-text-dim)',
        fontFamily: 'var(--font-mono)',
        fontSize: 14,
        marginBottom: 64,
      }}>
        A Post-Nuclear Role Playing Game
      </Text>

      <Space direction="vertical" size="large" style={{ width: 280 }}>
        <Button
          type="primary"
          size="large"
          block
          icon={<PlusOutlined />}
          onClick={() => navigate('/create')}
        >
          New Game
        </Button>
        <Button
          size="large"
          block
          icon={<FolderOpenOutlined />}
          onClick={openLoadModal}
        >
          Load Game
        </Button>
      </Space>

      <Modal
        title="LOAD GAME"
        open={loadModalOpen}
        onCancel={() => setLoadModalOpen(false)}
        footer={null}
        width={480}
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin size="large" />
          </div>
        ) : (
          <List
            dataSource={slots}
            renderItem={(slot) => (
              <List.Item
                style={{
                  cursor: slot.campaignId ? 'pointer' : 'default',
                  opacity: slot.campaignId ? 1 : 0.4,
                  borderColor: 'var(--color-border)',
                }}
                onClick={() => handleLoad(slot)}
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
                      : <span style={{ color: 'var(--color-text-dim)' }}>No save data</span>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
}

import { Routes, Route } from 'react-router-dom';
import MainMenu from './pages/MainMenu.tsx';
import CharacterCreation from './pages/CharacterCreation.tsx';
import GameScreen from './pages/GameScreen.tsx';
import CombatScreen from './pages/CombatScreen.tsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MainMenu />} />
      <Route path="/create" element={<CharacterCreation />} />
      <Route path="/game/:campaignId" element={<GameScreen />} />
      <Route path="/combat/:campaignId/:encounterId" element={<CombatScreen />} />
    </Routes>
  );
}

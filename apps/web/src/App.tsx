import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './pages/HomePage';
import { GamesPage } from './pages/GamesPage';
import { GameDetailsPage } from './pages/GameDetailsPage';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { JoinRoomPage } from './pages/JoinRoomPage';
import { RoomLobbyPage } from './pages/RoomLobbyPage';
import { ConfigureGamePage } from './pages/ConfigureGamePage';
import { OnlineTambola, warmGames } from './games/lazyGames';
import { SpectatorPage } from './pages/SpectatorPage';
import { ResultsPage } from './pages/ResultsPage';
import { FairnessPage } from './pages/FairnessPage';
import { SoloGamesPage } from './games/SoloGamesPage';
import { OfflinePage, OfflineStatusPage } from './pages/FeaturePages';
import { AccountPage, BadgesPage, HistoryPage, PlayerPage, ProfilePage, RanksPage } from './pages/PlayerPages';
import { SettingsPage } from './pages/SettingsPage';
import { StatsPage } from './pages/StatsPage';
import {
  AboutPage,
  ContactPage,
  FairPlayPolicyPage,
  FaqPage,
  HelpCenterPage,
  HowToPlayPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/InfoPages';
import { useAppStore } from './state/useAppStore';
import { useProgress } from './state/useProgress';

/** Only the people who run the site ever load this */
const AdminPage = lazy(() => import('./pages/AdminPage'));

const queryClient = new QueryClient();

export const App: React.FC = () => {
  const hydrate = useAppStore((s) => s.hydrate);
  const setOnline = useAppStore((s) => s.setOnline);
  const setInstallPrompt = useAppStore((s) => s.setInstallPrompt);

  useEffect(() => {
    const catchUp = () => void hydrate().then(() => useProgress.getState().sync());
    catchUp();
    void warmGames();
    const onOnline = () => {
      setOnline(true);
      catchUp();
    };
    const onOffline = () => setOnline(false);
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as never);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, [hydrate, setOnline, setInstallPrompt]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
        <Routes>
          <Route path="/spectate/:spectatorCode" element={<SpectatorPage />} />
          <Route element={<AppShell />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/games/:gameId" element={<GameDetailsPage />} />
            <Route path="/how-to-play" element={<HowToPlayPage />} />
            <Route path="/rooms/create" element={<CreateRoomPage />} />
            <Route path="/rooms/join" element={<JoinRoomPage />} />
            <Route path="/join/:roomCode" element={<JoinRoomPage />} />
            <Route path="/rooms/:roomCode" element={<RoomLobbyPage />} />
            <Route path="/rooms/:roomCode/ready" element={<RoomLobbyPage />} />
            <Route path="/rooms/:roomCode/configure" element={<ConfigureGamePage />} />
            <Route path="/rooms/:roomCode/host" element={<Suspense fallback={null}><OnlineTambola /></Suspense>} />
            <Route path="/rooms/:roomCode/play" element={<Suspense fallback={null}><OnlineTambola /></Suspense>} />
            <Route path="/results/:gameId" element={<ResultsPage />} />
            <Route path="/fairness" element={<FairnessPage />} />
            <Route path="/fairness/:gameId" element={<FairnessPage />} />
            <Route path="/solo" element={<SoloGamesPage />} />
            <Route path="/solo/:gameId" element={<SoloGamesPage />} />
            <Route path="/offline" element={<OfflinePage />} />
            <Route path="/offline-status" element={<OfflineStatusPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/badges" element={<BadgesPage />} />
            <Route path="/achievements" element={<Navigate to="/badges" replace />} />
            <Route path="/ranks" element={<RanksPage />} />
            <Route path="/players/:username" element={<PlayerPage />} />
            <Route path="/signup" element={<AccountPage key="signup" start="signup" />} />
            <Route path="/login" element={<AccountPage key="login" start="login" />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/fair-play" element={<FairPlayPolicyPage />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/admin" element={<Suspense fallback={null}><AdminPage /></Suspense>} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

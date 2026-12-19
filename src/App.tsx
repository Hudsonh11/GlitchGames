import { Helmet } from "react-helmet-async";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { GameProvider } from "@/contexts/GameContext";
import { I18nProvider } from "@/contexts/I18nContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Profile from "./pages/Profile";
import Leaderboard from "./pages/Leaderboard";
import Rewards from "./pages/Rewards";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import Game from "./pages/Game";
import Recovery from "./pages/Recovery";
import ResetPassword from "./pages/ResetPassword";
import Social from "./pages/Social";
import SupportDesk from "./pages/SupportDesk";
import AgentHub from "@/components/support/AgentHub";
import NotFound from "./pages/NotFound";
import Legal from "./pages/Legal";
import SupportBot from "@/components/SupportBot";
import OnlineStatus from "@/components/OnlineStatus";
import KeyboardShortcuts from "@/components/KeyboardShortcuts";
import CookieConsent from "@/components/CookieConsent";
import BackToTop from "@/components/BackToTop";
import InstallPrompt from "@/components/InstallPrompt";
import OnboardingTour from "@/components/OnboardingTour";
import CommandPalette from "@/components/CommandPalette";
import GLineAnimation from "@/components/GLineAnimation";
import PageMascot from "@/components/PageMascot";
import BootLoader from "@/components/BootLoader";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <Helmet><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet" /></Helmet>
    <BrowserRouter>
      <GameProvider>
        <I18nProvider>
          <TooltipProvider>
            <Toaster />
          <Sonner />
          <OnlineStatus />
          <KeyboardShortcuts />
          <CommandPalette />
          <main>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/rewards" element={<Rewards />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/game/:id" element={<Game />} />
              <Route path="/recovery" element={<Recovery />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/social" element={<Social />} />
              <Route path="/support" element={<SupportDesk />} />
              <Route path="/legal" element={<Legal />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <GLineAnimation />
          <PageMascot />
          <BootLoader />
          <SupportBot />
          <AgentHub />
          <CookieConsent />
          <BackToTop />
          <InstallPrompt />
          <OnboardingTour />
          </TooltipProvider>
        </I18nProvider>
      </GameProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;

import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import ChangelogModal from '@/components/ChangelogModal';
import brandLogo from '@/assets/glitch-games-logo.png.asset.json';

const Footer = () => (
  <footer className="border-t border-border/50 bg-card/30 backdrop-blur-sm mt-16">
    <div className="container mx-auto max-w-6xl px-4 py-12">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-4">
            <img src={brandLogo.url} alt="Glitch Games logo" width={40} height={40} className="h-10 w-10 object-contain" />
            <span className="font-display font-bold">Glitch Games</span>
          </div>
          <p className="text-sm text-muted-foreground">Your next favourite game is one click away.</p>
        </div>
        <div>
          <h4 className="font-display font-bold text-sm mb-3">Play</h4>
          <div className="space-y-2 text-sm text-muted-foreground">
            <Link to="/" className="block hover:text-foreground transition-colors">All Games</Link>
            <Link to="/leaderboard" className="block hover:text-foreground transition-colors">Leaderboard</Link>
            <Link to="/rewards" className="block hover:text-foreground transition-colors">Rewards</Link>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-sm mb-3">Account</h4>
          <div className="space-y-2 text-sm text-muted-foreground">
            <Link to="/profile" className="block hover:text-foreground transition-colors">Profile</Link>
            <Link to="/settings" className="block hover:text-foreground transition-colors">Settings</Link>
            <Link to="/login" className="block hover:text-foreground transition-colors">Login</Link>
          </div>
        </div>
        <div>
          <h4 className="font-display font-bold text-sm mb-3">More</h4>
          <div className="space-y-2 text-sm text-muted-foreground">
            <Link to="/legal" className="block hover:text-foreground transition-colors">Legal & Privacy</Link>
            <Link to="/legal#subscriptions" className="block hover:text-foreground transition-colors">Subscription Terms</Link>
            <ChangelogModal />
            <p className="text-xs">v2.5.0</p>
          </div>
        </div>
      </div>
      <div className="border-t border-border/50 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">© 2026 Glitch Games. All rights reserved.</p>
        <p className="text-xs text-muted-foreground flex items-center gap-1">Made with <Heart className="w-3 h-3 text-destructive fill-destructive" /> by the Glitch Team</p>
      </div>
    </div>
  </footer>
);

export default Footer;

import { Link } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import { Zap, Coins, Gem, Crown, Sparkles, Gift, Shield, Star, LifeBuoy, Loader2, Check, Palette, Award, Rocket, Trophy, Headphones, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import UltraCard from './UltraCard';
import UltraBadge from './UltraBadge';
import { PlusStatus } from '@/hooks/usePlusStatus';
import plusIcon from '@/assets/glitch-plus-icon.png.asset.json';
import { useGame } from '@/contexts/GameContext';

interface Props {
  status: PlusStatus;
}

const PERKS = [
  { icon: Coins,     color: 'text-warning',   text: '2,000 coins on activation' },
  { icon: Gem,       color: 'text-secondary', text: '100 gems on activation' },
  { icon: Sparkles,  color: 'text-primary',   text: 'Access to Plus-exclusive games' },
  { icon: Zap,       color: 'text-success',   text: '2× XP boost on every game' },
  { icon: Gift,      color: 'text-secondary', text: 'Weekly loot crate (1,000 coins + 25 gems)' },
  { icon: Star,      color: 'text-warning',   text: 'Exclusive "Plus" title + animated border' },
  { icon: Shield,    color: 'text-primary',   text: 'Free Streak Freeze refill weekly' },
  { icon: LifeBuoy,  color: 'text-success',   text: 'Priority support flag' },
  // 3 new benefits
  { icon: Palette,   color: 'text-primary',   text: 'Exclusive Plus avatar frame' },
  { icon: Award,     color: 'text-warning',   text: '25% bonus coins on every game win' },
  { icon: Rocket,    color: 'text-secondary', text: 'Skip the daily-reward cooldown once a week' },
  { icon: Trophy,    color: 'text-warning',   text: 'Ranked leaderboard Plus highlight + season badge' },
  { icon: Headphones,color: 'text-success',   text: 'Early access to new games before public release' },
];

function startOfWeekISO() {
  const d = new Date();
  const day = d.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().split('T')[0];
}

const PlusSubscriptionCard: React.FC<Props> = ({ status }) => {
  const { toast } = useToast();
  const { user: gameUser } = useGame();
  const isAdmin = !!gameUser?.isAdmin;
  const [loading, setLoading] = useState(false);
  const [claimingLoot, setClaimingLoot] = useState(false);
  const [lootClaimed, setLootClaimed] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  useEffect(() => {
    if (!userId || !status.isActive) return;
    const weekStart = startOfWeekISO();
    supabase
      .from('plus_loot_claims')
      .select('id')
      .eq('user_id', userId)
      .eq('week_start', weekStart)
      .maybeSingle()
      .then(({ data }) => setLootClaimed(!!data));
  }, [userId, status.isActive]);

  const startCheckout = async () => {
    setLoading(true);
    if (isAdmin) {
      // Admins skip Stripe: go straight to the processing + celebration flow.
      window.location.href = '/rewards?plus=success&admin=1';
      return;
    }
    const { data, error } = await supabase.functions.invoke('create-plus-checkout', {
      body: { returnUrl: window.location.origin },
    });
    if (error || !data?.url) {
      let msg = data?.error;
      try { msg = msg || (await (error as any)?.context?.json?.())?.error; } catch { /* ignore */ }
      toast({ title: 'Could not start checkout', description: msg || 'Please sign in and try again.', variant: 'destructive' });
      setLoading(false);
      return;
    }
    window.location.href = data.url;
  };

  const [portalLoading, setPortalLoading] = useState(false);
  const openPortal = async () => {
    setPortalLoading(true);
    const { data, error } = await supabase.functions.invoke('plus-customer-portal', {
      body: { returnUrl: window.location.origin },
    });
    if (error || !data?.url) {
      let msg = data?.error;
      try { msg = msg || (await (error as any)?.context?.json?.())?.error; } catch { /* ignore */ }
      toast({ title: 'Could not open subscription settings', description: msg || 'Please try again.', variant: 'destructive' });
      setPortalLoading(false);
      return;
    }
    window.location.href = data.url;
  };

  const claimLoot = async () => {
    if (!userId) return;
    setClaimingLoot(true);
    try {
      const weekStart = startOfWeekISO();
      const { error } = await supabase.from('plus_loot_claims').insert({
        user_id: userId,
        week_start: weekStart,
        coins_awarded: 1000,
        gems_awarded: 25,
      });
      if (error) throw error;
      // award currency
      const { data: profile } = await supabase
        .from('profiles')
        .select('coins, gems')
        .eq('user_id', userId)
        .single();
      if (profile) {
        await supabase
          .from('profiles')
          .update({ coins: (profile.coins ?? 0) + 1000, gems: (profile.gems ?? 0) + 25 })
          .eq('user_id', userId);
      }
      setLootClaimed(true);
      toast({ title: '🎁 Weekly loot claimed!', description: '+1,000 coins and +25 gems added to your account.' });
    } catch (e) {
      toast({ title: 'Claim failed', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setClaimingLoot(false);
    }
  };

  const renewalSoon = status.isActive && status.daysRemaining <= 3;

  return (
    <UltraCard
      variant="premium"
      glow
      className="p-6 relative overflow-hidden border-2 border-primary/40"
    >
      <div className="absolute inset-0 -z-10 opacity-20 bg-[conic-gradient(from_0deg,hsl(var(--primary)),hsl(var(--secondary)),hsl(var(--warning)),hsl(var(--primary)))]" />

      <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <img src={plusIcon.url} alt="Glitch Games Plus" className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-neon-cyan" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-gradient truncate">
                Glitch Games Plus
              </h3>
              {status.isActive && (
                <UltraBadge variant="legendary" size="sm">ACTIVE</UltraBadge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              £5.99 / month · Renews automatically · Cancel anytime
            </p>
          </div>
        </div>
        {status.isActive && (
          <div className="text-right shrink-0">
            <p className="text-xs text-muted-foreground">Renews in</p>
            <p className="font-display text-lg font-bold">
              {status.daysRemaining} day{status.daysRemaining === 1 ? '' : 's'}
            </p>
          </div>
        )}
      </div>

      {!status.isActive && (
        <p className="text-sm text-muted-foreground mb-4">
          Monthly subscription that renews automatically. You get fresh coins and gems every
          month, and you can cancel anytime — perks stay until the end of the paid month.
        </p>
      )}

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
        {PERKS.map((perk, i) => {
          const Icon = perk.icon;
          return (
            <li key={i} className="flex items-center gap-2 text-sm">
              {status.isActive ? (
                <Check className="w-4 h-4 text-success shrink-0" />
              ) : (
                <Icon className={`w-4 h-4 ${perk.color} shrink-0`} />
              )}
              <span className={status.isActive ? 'text-foreground' : 'text-muted-foreground'}>
                {perk.text}
              </span>
            </li>
          );
        })}
      </ul>

      {status.isActive && (
        <Button
          variant="outline"
          size="sm"
          className="w-full mb-3"
          onClick={claimLoot}
          disabled={claimingLoot || lootClaimed}
        >
          {claimingLoot ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Claiming…</>
          ) : lootClaimed ? (
            <><Check className="w-4 h-4 mr-2" /> Weekly loot claimed</>
          ) : (
            <><Gift className="w-4 h-4 mr-2" /> Claim Weekly Loot Crate</>
          )}
        </Button>
      )}

      {status.isActive && !isAdmin && (
        <Button variant="ghost" size="sm" className="w-full mb-3" onClick={openPortal} disabled={portalLoading}>
          {portalLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Opening…</> : <><Settings className="w-4 h-4 mr-2" /> Manage Subscription</>}
        </Button>
      )}


      {!status.isActive && (
        <Button
          variant="gaming"
          size="lg"
          className="w-full"
          onClick={startCheckout}
          disabled={loading}
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Redirecting…</>
          ) : (
            <><Zap className="w-4 h-4 mr-2" /> {isAdmin ? 'Activate Plus (Admin — free)' : 'Subscribe — £5.99/month'}</>
          )}
        </Button>
      )}
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Renews at £5.99/month until cancelled. <Link to="/legal#subscriptions" className="text-primary hover:underline">Subscription terms</Link> · <Link to="/legal#privacy" className="text-primary hover:underline">Privacy</Link></p>
    </UltraCard>
  );
};

export default PlusSubscriptionCard;

import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Seo from '@/components/Seo';

const sections = [
  { id: 'terms', title: 'Terms of service', intro: 'The ground rules for a fair, friendly arcade.', items: [
    ['Using Glitch Games', 'Glitch Games provides browser games, player accounts, progression, leaderboards and social features. Some games require an active Plus membership. Use the service lawfully and follow the rules shown in each game. If you are not legally able to enter a subscription agreement, ask a parent or guardian to handle purchases.'],
    ['Your account', 'Keep your password private and use an email address you can access. Do not share accounts, impersonate another player or attempt to access someone else’s account. Use Forgot password for recovery and contact support if you suspect unauthorised access.'],
    ['Fair play and community', 'Do not cheat, exploit rewards, manipulate scores, harass people, send unlawful content or interfere with the service. Moderators may investigate reports and restrict accounts or remove abusive content. Contact support if you believe a restriction is mistaken.'],
    ['Virtual rewards and content', 'Coins, gems, XP and cosmetics are in-game benefits, not money or an investment. They have no cash redemption through Glitch Games. Do not sell accounts or virtual balances. Game rules, availability and rewards may change; paid benefits remain subject to your applicable consumer rights.'],
    ['Availability and your rights', 'We aim to keep the arcade available, but maintenance, browser limitations and internet problems can interrupt play. Save progress through your account where supported. Nothing here removes mandatory consumer rights or excludes liability where the law does not permit it.']
  ] },
  { id: 'privacy', title: 'Privacy policy', intro: 'What the site uses, why it uses it, and your choices.', items: [
    ['Account and gameplay information', 'Lovable Cloud provides account sign-in and stores information needed for your account and features you use: your email, username, profile, progress, scores, virtual balances, achievements, social connections and membership records. We use these to authenticate you, sync progress, run competitions and deliver purchased benefits. Public profile and leaderboard information can be seen by other players; do not put private information in your username.'],
    ['Messages, support and microphone access', 'Messages and support requests are used to provide the features you choose. Accepted friends receive your private messages; authorised support staff can access support requests. Pixel AI sends the messages you submit to an AI service to generate replies, so do not include passwords, card details or sensitive personal information. Live voice support requests microphone permission and uses a browser voice connection. This notice does not promise call recording or a particular retention period for conversations.'],
    ['Payments', 'Stripe receives the payment and billing information you enter in its hosted checkout and customer portal. Glitch Games uses subscription identifiers and verified payment status to manage access and benefits. Stripe’s own privacy policy explains how it handles the information it receives.'],
    ['Basic visitor analytics', 'We count basic visit statistics for every visitor, whatever you choose on our cookie banner: pages visited, time on page, page speed and errors. This uses no cookies and does not identify you. Lovable’s analytics uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. It also records where visitors came from, their country, browser, operating system and device type.'],
    ['Click tracking and retention', 'We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. Our current notice saves an acknowledgement in your browser; it is not an analytics opt-out. Detailed analytics data is kept for 90 days and daily summaries for a year. Lovable collects this data for us. Lovable’s privacy policy explains how it handles it.'],
    ['Other services your browser contacts', 'The site loads fonts from Google Fonts, avatar images from DiceBear, some game artwork from Unsplash and hosted media from external asset hosts. Loading these makes a request from your browser to the relevant provider. Live calls also use Google STUN servers to help establish the connection. Their own policies govern information received by those services; this page does not guarantee their retention periods or international processing locations.'],
    ['Storage, security and your choices', 'Your browser saves preferences such as theme, language, audio, notification choices and some local game state. Signed-in progress is also stored in Lovable Cloud. Use Settings to export account information or request account deletion, and support to ask about access, correction or other privacy rights available where you live. We retain account information as needed to run the service; legal, billing or dispute obligations may require some records to remain. We do not publish a fixed retention schedule for every record.']
  ] },
  { id: 'cookies', title: 'Cookies & device storage', intro: 'A clear distinction between hosting cookies and saved preferences.', items: [
    ['Necessary hosting cookie', 'Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.'],
    ['Browser storage', 'The app uses browser storage for sign-in state, preferences, the notice acknowledgement and local game data where supported. These are not all cookies. Clearing site data can sign you out and erase locally saved settings or progress that has not synced.'],
    ['Analytics and your notice choice', 'Lovable’s analytics does not use cookies. Closing or acknowledging the current storage notice only saves that acknowledgement; it does not disable analytics. A Global Privacy Control signal prevents clicks and other actions from being recorded.'],
    ['Installed app and updates', 'You can keep a home-screen shortcut where your browser supports it. Older installed versions may have cached files. We are retiring the old offline cache for this release so returning browsers can fetch the updated site; installation does not guarantee offline play.']
  ] },
  { id: 'subscriptions', title: 'Plus subscription & billing', intro: 'Know the price, renewal and cancellation terms before subscribing.', items: [
    ['Price and automatic renewal', 'Glitch Games Plus costs £5.99 per month and renews automatically until cancelled. Stripe checkout shows the amount and billing details before you confirm. The current plan includes monthly grants of 2,000 coins and 100 gems and access to Plus-exclusive games; the Plus screen lists other available perks.'],
    ['Manage or cancel', 'Use Manage Subscription on the Plus card to open the Stripe customer portal, where you can manage billing and cancel renewal. Cancellation normally takes effect at the end of the current paid period, with benefits continuing until that period ends. Account deletion is not a substitute for cancelling billing: cancel your subscription before deleting your account.'],
    ['Verification and expiry', 'Benefits are activated only after payment or authorised free activation is verified by the server. If a payment is unsuccessful or membership expires, membership-only access and ongoing perks stop. You can purchase again later. Administrators may receive authorised free access or grant membership; this is separate from a paid Stripe subscription.'],
    ['Refunds and billing problems', 'Contact support for a duplicate charge, missing benefit or refund request and provide the transaction date and receipt reference, never your full card number. Refund eligibility depends on the circumstances and applicable law; this page does not promise an automatic refund or override statutory cancellation rights.'],
    ['Changes and receipts', 'Check Stripe receipts and your customer portal for billing dates and amounts. Any future price or plan change must be communicated before it applies where required by law. Virtual rewards are not redeemable for cash.']
  ] },
];

export default function Legal() {
  const { hash } = useLocation();
  useEffect(() => {
    const id = hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [hash]);
  return <div className="min-h-screen bg-background">
    <Seo title="Legal & Privacy — Glitch Games" description="Terms, privacy, device storage and Plus subscription information for Glitch Games." path="/legal" />
    <Navbar />
    <div className="container mx-auto max-w-6xl px-4 pt-28 pb-12">
      <header className="mb-10 max-w-2xl">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary"><ShieldCheck className="h-4 w-4" /> Play with confidence</div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-4">Legal & privacy</h1>
        <p className="text-muted-foreground leading-relaxed">Clear information about your account, your data and Glitch Games Plus. Last updated 19 December 2026.</p>
      </header>
      <div className="mb-8 rounded-2xl border border-border bg-card px-5 py-4 text-sm flex flex-wrap gap-x-6 gap-y-2"><span className="font-medium">Operator: Hudson’s Apps</span><a href="mailto:Hudsonhadley57@gmail.com" className="text-primary break-all hover:underline">Hudsonhadley57@gmail.com</a></div>
      <div className="grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Legal sections" className="lg:sticky lg:top-24 self-start rounded-2xl border border-border bg-card p-3">
          {sections.map(s => <a key={s.id} href={`#${s.id}`} className="flex items-center justify-between rounded-xl px-3 py-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{s.title}<ArrowUpRight className="h-4 w-4 shrink-0" /></a>)}
          <p className="border-t border-border mt-2 px-3 pt-4 pb-2 text-xs leading-relaxed text-muted-foreground">Operated by Hudson’s Apps. Questions? Open the assistant and choose Talk to Live Support.</p>
        </nav>
        <div className="space-y-6 min-w-0">
          {sections.map(s => <section key={s.id} id={s.id} className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-8">
            <h2 className="font-display text-2xl font-bold mb-2">{s.title}</h2><p className="text-muted-foreground mb-7 text-sm">{s.intro}</p>
            <div className="space-y-6">{s.items.map(([title, text]) => <div key={title}><h3 className="font-semibold mb-2">{title}</h3><p className="text-sm leading-7 text-muted-foreground">{text}</p></div>)}</div>
            {s.id === 'privacy' && <div className="mt-6 flex flex-wrap gap-4 text-sm text-primary"><a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer">Lovable’s privacy policy ↗</a><a href="https://stripe.com/privacy" target="_blank" rel="noreferrer">Stripe’s privacy policy ↗</a></div>}
          </section>)}
          <div className="rounded-2xl border border-border bg-muted/30 p-5 text-sm leading-relaxed text-muted-foreground">These pages explain the current service; they are not a certification of legal compliance. Privacy and consumer rules differ by country. <Link to="/" className="text-primary hover:underline">Back to games</Link></div>
        </div>
      </div>
    </div><Footer />
  </div>;
}

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CookieConsent = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('cookieConsent');
    if (consent) return;
    const timer = window.setTimeout(() => setShow(true), 2000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!show) return null;

  const accept = () => {
    localStorage.setItem('cookieConsent', 'accepted');
    setShow(false);
  };

  return (
    <div className="storage-notice fixed bottom-20 left-4 right-4 md:bottom-6 md:left-24 md:right-auto md:max-w-md z-[60] animate-in slide-in-from-bottom-4 fade-in duration-500">
      <div className="p-4 rounded-2xl bg-card border border-border shadow-2xl backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <Cookie className="w-5 h-5 text-warning shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium mb-1">Cookies & saved preferences</p>
            <p className="text-xs text-muted-foreground mb-3">
              We use necessary hosting cookies and browser storage for sign-in, settings and local progress. This notice does not change analytics tracking.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="gaming" onClick={accept}>Got it</Button>
              <Button size="sm" variant="outline" asChild><Link to="/legal#cookies">Learn more</Link></Button>
              <Button size="sm" variant="ghost" aria-label="Dismiss storage notice" onClick={accept}>
                <X className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CookieConsent;

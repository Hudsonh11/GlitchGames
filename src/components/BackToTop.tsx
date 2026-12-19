import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

const BackToTop = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="back-to-top fixed bottom-20 right-4 sm:bottom-24 sm:right-6 z-40 rounded-full h-10 w-10 shadow-lg border-primary/30 hover:border-primary/60 bg-card/85 backdrop-blur animate-in fade-in"
    >
      <ArrowUp className="w-4 h-4" />
    </Button>
  );
};

export default BackToTop;

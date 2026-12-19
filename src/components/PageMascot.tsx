import { forwardRef } from "react";
import { useLocation } from "react-router-dom";
import MascotAnimation from "@/components/MascotAnimation";

const KNOWN = new Set(["home","login","profile","leaderboard","rewards","settings","admin","recovery","reset-password","social","support","legal"]);

/** A small mascot on every page (never on game screens so it can't block play). */
const PageMascot = forwardRef<HTMLDivElement>((_, ref) => {
  const { pathname } = useLocation();
  if (pathname.startsWith("/game/")) return null;
  const seg = pathname.split("/")[1] || "home";
  const slot = `page:${KNOWN.has(seg) ? seg : "not-found"}`;
  return (
    <div ref={ref} className="page-mascot fixed bottom-4 left-4 sm:left-6 z-30 opacity-85 pointer-events-none select-none animate-fade-in">
      <MascotAnimation key={slot} slot={slot} size={52} className="sm:!h-16 sm:!w-16 [&_img]:object-center" />
    </div>
  );
});
PageMascot.displayName = "PageMascot";
export default PageMascot;

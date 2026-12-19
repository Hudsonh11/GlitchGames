# Project conventions
- Theme palettes are defined in the central theme engine, which derives every surface and contrast token for the selected appearance mode; this keeps theme changes consistent throughout the app.
- Shared visual styling uses global semantic tokens and existing forwardRef controls; this preserves theming and animation compatibility.
- The homepage prioritizes featured play and the game library, with secondary discovery sections behind the existing expansion control; this keeps games easy to reach.
- Payment overlays only enter success after server verification; client-owned, cleaned-up timers sequence the tick, clipped vector character and dismissal without changing payment grants.

- City Wreck 3D uses PlayCanvas rendering with a fixed-step cannon-es world; React only receives throttled HUD snapshots so physics stays independent of UI renders.
- City Wreck dev previews expose window.__game with getState, sim, fire, setWeapon, setVehicle and setGraphicsMode; reuse these for deterministic software-renderer checks.

- All game routes use GameFullscreenFrame for native fullscreen with a viewport fallback, keeping children mounted so toggling preserves play state.
- Visible site branding imports owner-provided CDN asset pointers; the browser favicon is a separately sized local PNG.

- The retired app-shell worker is replaced at /sw.js for a cleanup release; do not re-register it or cache unversioned assets, so returning users can receive current releases.

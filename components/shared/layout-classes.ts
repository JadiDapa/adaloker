/** Classes for a mobile toolbar that should pin right under the top app bar
 * while the page scrolls (e.g. the board's search + status chips). */
export const STICKY_UNDER_TOP_BAR =
  "sticky top-[calc(var(--top-bar-h)+env(safe-area-inset-top))] z-30 -mx-4 bg-background/85 px-4 supports-backdrop-filter:backdrop-blur-xl md:-mx-6 md:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none";

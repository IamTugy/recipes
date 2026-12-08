// What is fixed at the bottom of the screen, stacked: the phone's tab bar, the running timers and the cooking bar
// each publish their height as a CSS variable (0 when absent). A toast sits a little above all of them.
export const ABOVE_BOTTOM_BARS =
  'calc(var(--tab-bar-height, 0px) + var(--timer-panel-height, 0px) + var(--cook-dock-bar-height, 0px) + 1rem)'

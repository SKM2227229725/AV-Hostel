/**
 * AV Hostel Design System Tokens
 * Aligned with UI/UX, Brand & Responsive Requirements (§7.1, §7.2, §7.3)
 */

export const THEME_COLORS = {
  // Core Brand Direction (SRS §7.1)
  canvas: '#FFFFFF',          // Base / Canvas: Main page background and content surfaces
  navy: '#0B1F3A',            // Navy / Text: Headings, primary text, navigation and important labels
  brandBlue: '#1769AA',       // Brand Blue: Primary buttons, links, active states and key accents
  secondaryBlue: '#2F80C3',   // Secondary Blue: Secondary actions, icons and hover states
  lightBlue: '#EAF3FB',       // Light Blue: Quiet highlight areas, chips and selected filters
  blueTint: '#F5F9FD',        // Blue Tint: Subtle card/section backgrounds
  border: '#D8E3EF',          // Border: Input borders, separators and card outlines
  bodyText: '#20344D',        // Body Text: Paragraphs and supporting information

  // Surface aliases for backward compatibility
  surfaceBase: '#FFFFFF',
  surfaceSoft: '#F5F9FD',
  surfaceMuted: '#EAF3FB',
  surfaceBorder: '#D8E3EF',
  surfaceBorderSubtle: 'rgba(216, 227, 239, 0.6)',

  // Legacy aliases mapped cleanly to new palette
  forest: '#0B1F3A',
  forestDark: '#0B1F3A',
  forestLight: '#1769AA',
  forestSurface: '#EAF3FB',
  lime: '#1769AA',
  limeHover: '#13568C',
  limeMuted: '#EAF3FB',
  limeDark: '#0B1F3A',

  // Text aliases
  textMain: '#0B1F3A',
  textMuted: '#20344D',
  textSubtle: '#5A7184',
  textInverse: '#FFFFFF',
} as const;

export const THEME_RADII = {
  sm: 'rounded-md',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  card: 'rounded-xl',
  cardSm: 'rounded-lg',
  frame: 'rounded-xl',
  pill: 'rounded-full',
} as const;

export const TYPOGRAPHY = {
  heading: 'clamp(1.875rem, 3.5vw + 1rem, 3.5rem)',     // 30px - 56px
  subheading: 'clamp(1rem, 1.25vw + 0.75rem, 1.5rem)',  // 16px - 24px
  description: 'clamp(0.875rem, 0.4vw + 0.75rem, 1rem)',// 14px - 16px
} as const;

export const colors = {
  bgPage: '#0B0F19',
  bgCard: '#1A2332',
  bgCardHover: '#1E2A3A',
  border: '#1E2A3A',
  borderHover: '#00D4FF',

  cyan: '#00D4FF',
  green: '#00E676',
  amber: '#FFB300',
  red: '#FF5252',
  blue: '#448AFF',

  textPrimary: '#E8EDF5',
  textSecondary: '#8899AA',
  textMuted: '#4A5A6A',

  sidebarBg: '#0F1623',
  sidebarBorder: '#1A2332',
  topbarBg: '#0F1623',
} as const

export type ColorKey = keyof typeof colors

export const riskColors: Record<string, string> = {
  safe: colors.green,
  low: colors.blue,
  medium: colors.amber,
  high: colors.red,
}

export const chartColors = {
  clean: colors.green,
  poison: colors.red,
  neutral: colors.cyan,
  series: [colors.cyan, colors.green, colors.amber, colors.red, colors.blue, '#B36AFF'],
}

/**
 * «طالب العلم»'s own colours, named by what they mark. They were literals in the screens; the
 * values are the same, so nothing on screen changes.
 */
export const TALIB_COLORS = {
  /** White marks on a coloured badge or button. */
  onBadge: '#FFFFFF',
  /** The gold of a test that is open, the medal and the stars. */
  gold: {
    card: '#FCF1D9',
    border: '#E2B84C',
    ink: '#5A3E00',
    button: '#8A5A00',
    light: '#F3D27A',
    lightInk: '#3E2E05',
    medalBorder: '#B8912F',
    starStroke: '#B8862A',
    starFill: '#E2B84C',
    lockRing: '#E9C766',
    certLight: '#FFF6D8',
    certInk: '#7A5200',
  },
  /** A verse's place on the dark cards. */
  verseDark: '#4CC79A',
  /** The test's levels, easy to hardest. */
  levels: { light: ['#0B7A5A', '#8A5F0C', '#A33A2C', '#6B2E7A'], dark: ['#4CC79A', '#D9AE55', '#F0938A', '#CF9BE0'] },
  /** The calm green card behind a virtue or a tafsir. */
  calm: {
    light: '#EEF7F1',
    lightBorder: '#CFE6D8',
    dark: '#16281F',
    /** The setup's virtue card, a shade lighter than the tafsir's in the dark. */
    darkVirtue: '#1C2A22',
    darkBorder: '#2E4A3A',
  },
  /** Right and wrong answers. */
  answer: {
    wrong: '#B3261E',
    rightCard: '#E8F5EC',
    rightBorder: '#9BD3AE',
    rightInk: '#14532D',
    wrongCard: '#FDECEA',
    wrongBorder: '#F2B8B5',
    wrongInk: '#7F1D1D',
  },
  /** The programmes page: the parchment tile, its bar, and «حان موعده». */
  programmes: {
    tile: '#EAD3A3',
    tileDark: '#1E1A11',
    title: '#1F2A24',
    titleDark: '#FFF6DE',
    sub: '#6B5A3A',
    subDark: '#E9D9A9',
    bar: '#EADFC6',
    fill: '#1D4D3E',
    fillDark: '#E2B84C',
    due: '#F2C46D',
    dueCard: '#FFF1D6',
    dueInk: '#8A4B00',
    bang: '#F59E0B',
    newBorder: '#B8C3D6',
    newBorderDark: '#4A5A78',
    newCard: '#F9FBFF',
    newCardDark: '#18202E',
  },
} as const;

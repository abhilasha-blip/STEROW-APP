import { alpha, palette } from './palette';

/**
 * Semantic colour tokens. The rest of the app uses ONLY these names.
 * Built exclusively from `palette` – never add raw colour values here.
 */
export const colors = {
  background: {
    gradientStart: palette.indigo700,
    gradientMid: palette.indigo900,
    gradientEnd: palette.indigo950,
    glow: palette.violetGlow,
    /**
     * Onboarding header: a flat base with soft violet glows (OnboardingBackground). Sign In / Create
     * Account keep the diagonal gradient above: their Figma frames use a different background.
     */
    onboardingBase: palette.indigo975,
  },
  primary: {
    main: palette.violet500,
    gradientEnd: palette.violet400,
    contrastText: palette.white,
    /** Disabled primary button: solid grey fill, white label, no gradient. */
    disabled: palette.mist300,
  },
  text: {
    primary: palette.white,
    secondary: palette.mist100,
    placeholder: palette.slate400,
    link: palette.violet500,
    /** Labels, typed text and titles on the light onboarding sheet. */
    onLight: palette.ink900,
    /** Placeholders, "Or", hints and the "/4" step total. */
    onLightMuted: palette.slate400,
    /** The current step number ("1" in "1/4"). */
    stepCurrent: palette.lime400,
  },
  input: {
    background: alpha(palette.mist100, 0.08),
    border: alpha(palette.mist100, 0.16),
    borderFocused: alpha(palette.violet500, 0.9),
    caret: palette.mist100,
    /** TextField variant="light", DateField and UploadBox. */
    lightBackground: palette.mist100,
    lightBorder: alpha(palette.black, 0.04),
    lightBorderDashed: palette.slate400,
    lightIcon: palette.indigo950,
    /** Focused light field (step2-number-autofill.svg: a 1pt indigo950 border). */
    lightBorderFocused: palette.indigo950,
    /** Loading spinner inside a light field. */
    lightSpinner: palette.violet500,
  },
  chip: {
    background: palette.white,
    border: palette.mist100,
    selectedBorder: palette.violet500,
    /** Check-circle after the selected chip's label. */
    selectedIcon: palette.violet500,
  },
  progress: {
    track: alpha(palette.white, 0.16),
    fill: palette.lime400,
  },
  avatar: {
    background: palette.mist100,
    border: alpha(palette.black, 0.04),
    selectedRing: palette.violet500,
    badge: palette.violet500,
    badgeIcon: palette.mist50,
    placeholder: alpha(palette.slate400, 0.5),
  },
  surface: {
    card: alpha(palette.mist100, 0.08),
    cardBorder: alpha(palette.mist100, 0.16),
    iconButton: palette.navy600,
    iconButtonBorder: palette.navy500,
    /** Toasts: the darkest backdrop tone so they read above the gradient. */
    toast: palette.indigo950,
    toastBorder: alpha(palette.mist100, 0.16),
    shadow: palette.black,
    /** Bottom sheets: same tone as toasts, over a dimmed scrim. */
    sheet: palette.indigo950,
    sheetBorder: alpha(palette.mist100, 0.16),
    scrim: alpha(palette.black, 0.6),
    divider: alpha(palette.mist100, 0.16),
    handle: alpha(palette.mist100, 0.3),
    /** Onboarding: the light content sheet and the light bottom sheet. */
    sheetLight: palette.mist50,
    /** Dimmed backdrop behind the light bottom sheet (Figma: black 30%). */
    scrimLight: alpha(palette.black, 0.3),
    /** Round close (X) / remove buttons on light surfaces. */
    iconButtonLight: palette.mist200,
    dividerLight: palette.mist100,
    /** Upload icon circle in the empty UploadBox. */
    iconCircleLight: alpha(palette.black, 0.04),
  },
  accent: {
    biometric: palette.lime400,
  },
  status: {
    error: palette.red400,
    /** Inline errors on light surfaces (AA contrast). */
    errorOnLight: palette.red600,
  },
  /** Dashboard, drawer and the light screens behind it (design/dashboard). */
  dashboard: {
    headerBase: palette.indigo950,
    /** The blurred violet glow behind the logo (Figma: violet 80% blurred 177). */
    headerGlow: alpha(palette.violetGlow, 0.8),
    /** Light content area under the header; also the light screens' background. */
    background: palette.mist50,
    card: palette.white,
    cardBorder: alpha(palette.black, 0.08),
    tile: palette.mist100,
    tileBorder: alpha(palette.black, 0.04),
    tileIconCircle: palette.mist150,
    tileIcon: palette.indigo950,
    tileDisabled: alpha(palette.mist100, 0.6),
    tileTitle: palette.ink900,
    count: palette.violet500,
    countAlert: palette.red500,
    disabledText: alpha(palette.slate400, 0.6),
    sectionTitle: palette.brown900,
    muted: palette.slate400,
    headerIconButton: palette.navy600,
    headerIconButtonBorder: palette.navy500,
    headerIcon: palette.mist100,
    sos: palette.orange400,
    sosIcon: palette.ink900,
    dotActive: palette.lime400,
    dotInactive: alpha(palette.black, 0.12),
    /** "Your Profile info pending" banner. */
    banner: palette.lime400,
    bannerText: palette.ink900,
    progressTrack: palette.white,
    progressFill: palette.violet500,
    /** "Check your vehicle health" banner. */
    healthOverlay: alpha(palette.black, 0.44),
    healthRingTrack: alpha(palette.white, 0.5),
    healthRingFill: palette.lime400,
    healthRingCircle: alpha(palette.black, 0.5),
    healthRingBorder: alpha(palette.white, 0.18),
    healthCheck: palette.green500,
    onImage: palette.white,
    quickLink: palette.white,
    quickLinkShadow: alpha(palette.black, 0.04),
    /** Bottom tabs. */
    tabBar: palette.white,
    tabBarBorder: palette.mist175,
    tabActiveCircle: palette.violet500,
    tabActiveIcon: palette.white,
    tabActiveLabel: palette.ink900,
    tabInactive: palette.slate400,
    tabIndicator: palette.violet500,
    drawer: palette.white,
    drawerRowIcon: palette.slate400,
    drawerRowText: palette.ink900,
    drawerLogout: palette.violet500,
    drawerDivider: palette.mist100,
    pillBorder: palette.grey300,
    pillDot: palette.violet500,
    statusActive: palette.violet500,
    statusExpiring: palette.orange400,
    statusExpired: palette.red500,
    verified: palette.green500,
    verifiedBackground: alpha(palette.green500, 0.16),
    verifiedCheck: palette.white,
    chip: alpha(palette.violet500, 0.08),
    chipBorder: alpha(palette.violet500, 0.4),
    actionButton: palette.mist50,
    rowIconTile: palette.mist50,
    alert: palette.red500,
    profileBadge: palette.lime400,
    profileBadgeIcon: palette.indigo950,
  },
  /** Dashboard "P · Spotlight v2": hero, page, cards, tiles, health banner, floating tab bar. */
  spotlight: {
    bg: palette.lilac50,
    text: palette.night950,
    muted: palette.dusk600,
    card: palette.white,
    border: alpha(palette.indigo950, 0.08),
    shadow: palette.indigo950,
    accent: palette.violet500,
    accentSoft: palette.violet100,
    onAccent: palette.white,
    navy: palette.indigo950,
    lime: palette.lime350,
    onLime: palette.night950,
    sos: palette.orange350,
    onSos: palette.night950,
    danger: palette.red650,
    dangerDot: palette.red450,
    /** Hero. */
    heroStart: palette.night950,
    heroMid: palette.night900,
    heroEnd: palette.night800,
    heroGlowViolet: palette.glowViolet,
    heroGlowBlue: palette.glowBlue,
    onHero: palette.white,
    heroButton: alpha(palette.white, 0.1),
    heroButtonBorder: alpha(palette.white, 0.2),
    /** Page glows behind the content. */
    glowSky: palette.glowSky,
    glowLime: palette.glowLime,
    /** Hero car illustration. */
    carBody: palette.violet100,
    carBodyShade: palette.lilac300,
    carWindow: palette.night800,
    carTyre: palette.night950,
    carRim: palette.lilac300,
    carLight: palette.lime350,
    road: alpha(palette.white, 0.35),
    /** Vehicle pill under the road. */
    pill: alpha(palette.white, 0.12),
    pillBorder: alpha(palette.white, 0.2),
    dot: alpha(palette.white, 0.35),
    /** Profile bar. */
    amberSoft: palette.amber100,
    amber: palette.amber700,
    /** Shine sweeps (solid: the Shine band applies its own opacity). Cards: a light lavender glint. */
    shineOnCard: palette.violet100,
    shineOnButton: palette.white,
    /** Tile icon bubbles: tint / icon, in grid order. */
    tileVehiclesBg: palette.periwinkle100,
    tileVehiclesIcon: palette.periwinkle700,
    tileShareBg: palette.indigo100,
    tileShareIcon: palette.indigo800,
    tileBookBg: palette.violet100,
    tileBookIcon: palette.violet500,
    tileHistoryBg: palette.purple100,
    tileHistoryIcon: palette.purple600,
    tileDocsBg: palette.sky100,
    tileDocsIcon: palette.blue700,
    tileChallansBg: palette.rose100,
    tileChallansIcon: palette.red650,
    tileDisabled: palette.slate400,
    /** Health banner. */
    bannerMuted: alpha(palette.white, 0.72),
    radar: palette.lime350,
    ecg: palette.lime350,
    ecgTrack: alpha(palette.white, 0.12),
    /** Floating tab bar. */
    /** Promo carousel: gradients (start / end), label, icon circle, progress bars. */
    promoAdvancedStart: palette.blue600,
    promoAdvancedEnd: palette.navy700,
    promoReferStart: palette.violet500,
    promoReferEnd: palette.violet700,
    promoBasicStart: palette.indigo950,
    promoBasicEnd: palette.indigo600,
    promoLabel: palette.periwinkle200,
    promoIconCircle: alpha(palette.white, 0.18),
    promoRing: palette.white,
    promoTrack: palette.lavender150,
    promoFill: palette.violet500,
    tabBar: alpha(palette.white, 0.95),
    tabInactive: palette.dusk600,
    tabActive: palette.white,
    ripple: alpha(palette.indigo950, 0.06),
  },
  /** Onboarding 3/3 document cards (design/dashboard/vehicle-documents-step.jpeg). */
  documents: {
    card: palette.white,
    iconTile: alpha(palette.violet500, 0.08),
    icon: palette.violet500,
    uploadTile: alpha(palette.violet500, 0.08),
    manualTile: palette.white,
    manualTileBorder: alpha(palette.violet500, 0.3),
    tileIcon: palette.violet500,
    tileTitle: palette.ink900,
    selectorBorder: alpha(palette.violet500, 0.6),
    added: palette.green500,
    addedBackground: alpha(palette.green500, 0.12),
    /** Read-only saved document: the details panel and its divider. */
    savedPanel: palette.mist50,
    savedDivider: alpha(palette.black, 0.06),
    /** "Auto-filled – please check" (OCR) next to a pre-filled field. */
    autofillHint: palette.orange400,
    autofillHintBackground: alpha(palette.orange400, 0.12),
    /** Blocking notice (e.g. the licence can't be replaced): red tint + border. */
    noticeBackground: alpha(palette.red500, 0.06),
    noticeBorder: alpha(palette.red500, 0.3),
    /** "Reading your document…" overlay on the upload tile. */
    readingOverlay: alpha(palette.white, 0.85),
  },
  /** Full-screen document viewer (images / PDFs): dark backdrop so the document stands out. */
  viewer: {
    background: palette.black,
    text: palette.mist50,
    muted: alpha(palette.mist50, 0.7),
    closeButton: alpha(palette.white, 0.16),
    spinner: palette.mist50,
    error: palette.red400,
  },
  /** Book a Service flow (design/book-service step1–4.1). */
  booking: {
    background: palette.mist50,
    /**
     * My Bookings status badges: pending (violet), in progress (orange), done (green), stopped (red).
     * `statusX` = the dot, `statusXText` = the label (darker, >= 4.5:1 on `statusXBg`; tested).
     */
    statusPending: palette.violet500,
    statusPendingText: palette.violet500,
    statusPendingBg: alpha(palette.violet500, 0.1),
    statusProgress: palette.orange400,
    statusProgressText: palette.orange800,
    statusProgressBg: alpha(palette.orange400, 0.14),
    statusDone: palette.green500,
    statusDoneText: palette.green800,
    statusDoneBg: alpha(palette.green500, 0.14),
    statusStopped: palette.red500,
    statusStoppedText: palette.red700,
    statusStoppedBg: alpha(palette.red500, 0.1),
    title: palette.brown900,
    subtitle: palette.grey500,
    text: palette.ink900,
    meta: palette.grey550,
    muted: palette.slate400,
    link: palette.violet500,
    /** Stepper: done / current circles and the lines between done steps. */
    stepActive: palette.violet500,
    stepActiveText: palette.white,
    stepUpcoming: palette.white,
    stepUpcomingText: palette.grey500,
    stepLine: palette.violet500,
    stepLineUpcoming: alpha(palette.slate400, 0.5),
    stepLabel: palette.indigo950,
    stepLabelUpcoming: palette.grey500,
    /** White cards; the selected one has a violet border and a soft shadow (y 4, blur 8, 12%). */
    card: palette.white,
    cardBorder: alpha(palette.black, 0.08),
    cardSelectedBorder: palette.violet500,
    shadow: palette.black,
    /** Radios and checkboxes: unselected = mist fill + slate ring; selected = violet + white mark. */
    controlFill: palette.mist50,
    controlBorder: palette.slate400,
    controlSelected: palette.violet500,
    controlMark: palette.white,
    rowIcon: palette.slate400,
    /** Step 2 voice card (violet 16%), mic halo rings (12% / 25%) and the language pill. */
    voiceCard: alpha(palette.violet500, 0.16),
    voiceCardBorder: alpha(palette.black, 0.04),
    micHaloOuter: alpha(palette.violet500, 0.12),
    micHaloInner: alpha(palette.violet500, 0.25),
    mic: palette.violet500,
    micIcon: palette.white,
    languageBorder: alpha(palette.violet500, 0.3),
    languageIcon: palette.indigo950,
    /** The example-prompt box and the textarea (mist50, black 4% border). */
    inset: palette.mist50,
    insetBorder: alpha(palette.black, 0.04),
    insetBorderFocused: palette.indigo950,
    /** Step 3: search field, filter button, sort chips. */
    search: palette.mist100,
    filterButton: alpha(palette.black, 0.04),
    sortChip: palette.white,
    sortChipBorder: palette.mist100,
    sortChipText: palette.slate400,
    sortChipActive: palette.indigo950,
    sortChipActiveText: palette.white,
    logoBorder: alpha(palette.black, 0.04),
    /** Centre badges: tinted pill + matching text / icon. */
    pillBorder: alpha(palette.black, 0.04),
    badgeAuthorised: alpha(palette.violet500, 0.16),
    badgeAuthorisedText: palette.violet500,
    badgeCertified: alpha(palette.lime400, 0.24),
    badgeCertifiedText: palette.indigo950,
    badgeMultiBrand: alpha(palette.slate400, 0.24),
    badgeMultiBrandText: palette.slate400,
    badgeRating: alpha(palette.orange400, 0.16),
    star: palette.orange400,
    badgeRatingText: palette.slate400,
    badgeDistance: palette.mist100,
    badgeDistanceText: palette.slate400,
    /** Step 4: date / slot chips, address + phone rows, dividers. */
    chip: palette.white,
    chipBorder: palette.mist100,
    chipText: palette.slate400,
    chipSelectedText: palette.ink900,
    field: palette.mist50,
    fieldBorder: alpha(palette.black, 0.08),
    fieldIcon: palette.slate400,
    fieldDisabledText: palette.slate400,
    divider: alpha(palette.black, 0.08),
    /** Map-pin placeholder in "Add new address". */
    mapPlaceholder: palette.mist100,
    /** Congratulations: halo rings around the check. */
    successHaloOuter: alpha(palette.violet500, 0.08),
    successHaloInner: alpha(palette.violet500, 0.16),
    success: palette.violet500,
  },
  /**
   * Refer a Friend, My Rewards, Service Dealers, Dealers Details (design/new-screens). Text on a tint
   * uses the darker AA shade (>= 4.5:1, tested); the bright shade is for icons and dots.
   */
  loyalty: {
    background: palette.mist50,
    card: palette.white,
    cardBorder: alpha(palette.black, 0.06),
    shadow: palette.black,
    title: palette.indigo950,
    heading: palette.brown900,
    text: palette.ink900,
    muted: palette.slate400,
    grey: palette.grey550,
    accent: palette.violet500,
    hairline: palette.mist100,
    track: palette.mist150,
    /** Round header buttons (bell, share, heart, locate). */
    headerButton: palette.mist100,
    headerButtonBorder: alpha(palette.black, 0.06),
    headerIcon: palette.indigo950,
    /** Search field + filter button. */
    search: palette.mist100,
    searchOnWhite: palette.white,
    searchIcon: palette.slate400,
    filterButton: palette.mist150,
    filterBadge: palette.violet500,
    filterBadgeText: palette.white,
    /** Count chips next to section titles (green tint). */
    countChip: alpha(palette.green500, 0.16),
    countChipText: palette.green800,
    /** Initial avatars (lavender circle, accent letter). */
    avatar: alpha(palette.violet500, 0.16),
    avatarText: palette.violet600,
    /** Status chips: Joined (green), Invited (orange). */
    joined: palette.green500,
    joinedBg: alpha(palette.green500, 0.14),
    joinedText: palette.green800,
    invited: palette.orange400,
    invitedBg: alpha(palette.orange400, 0.14),
    invitedText: palette.orange800,
    /** Referral code box. */
    codeBorder: palette.violet500,
    codeBg: alpha(palette.violet500, 0.04),
    outlineBorder: palette.mist100,
    /** My Rewards. */
    summaryStart: palette.lavender100,
    summaryEnd: palette.lavender200,
    summaryBorder: alpha(palette.violet500, 0.3),
    giftCircle: palette.mist100,
    earned: palette.green800,
    spent: palette.red700,
    /** Dealer chips: tint + text / icon. */
    chipAuthorised: alpha(palette.violet500, 0.14),
    chipAuthorisedText: palette.violet600,
    chipCertified: alpha(palette.green500, 0.16),
    chipCertifiedText: palette.green800,
    chipNeutral: alpha(palette.slate400, 0.18),
    chipNeutralText: palette.grey550,
    chipRating: alpha(palette.orange400, 0.14),
    chipRatingText: palette.orange800,
    chipOffer: alpha(palette.yellow400, 0.22),
    chipOfferText: palette.ink900,
    chipBorder: alpha(palette.black, 0.04),
    star: palette.orange400,
    starEmpty: palette.mist150,
    /** Sort chips. */
    sortChip: palette.white,
    sortChipBorder: palette.mist100,
    sortChipText: palette.slate400,
    sortChipActive: palette.indigo950,
    sortChipActiveText: palette.white,
    selectedBorder: palette.violet500,
    /** Dark banner card, its photo scrim and the lime link. */
    banner: palette.ink900,
    bannerScrim: alpha(palette.ink900, 0.55),
    bannerFade: alpha(palette.ink900, 0),
    bannerText: palette.white,
    bannerLink: palette.lime400,
    /** Carousel segments. */
    dotActive: palette.lime400,
    dotTrack: palette.mist150,
    /** Map preview + pin. */
    map: palette.mist150,
    mapPin: palette.violet500,
    mapPinHalo: alpha(palette.violet500, 0.3),
    open: palette.green800,
    closed: palette.red700,
    /** Gallery "+N" tile. */
    galleryMore: alpha(palette.ink900, 0.6),
    galleryMoreText: palette.white,
    /** Rating bars. */
    barFill: palette.violet500,
    barTrack: palette.mist150,
    /** Skeleton blocks. */
    skeleton: palette.mist150,
    errorText: palette.red600,
  },
  /**
   * Booking Details (docs/design/booking-details 01–09). Chip text on a tint uses the darker AA shade
   * (>= 4.5:1, tested); the bright shade is for icons, pins and badges.
   */
  bookingDetail: {
    background: palette.mist50,
    card: palette.white,
    cardBorder: alpha(palette.black, 0.06),
    shadow: palette.indigo950,
    /** "Booking Overview" (brown, as the design); other section titles. */
    overviewTitle: palette.brown900,
    title: palette.ink900,
    text: palette.ink900,
    /** Row labels, subtitles, registration number. */
    muted: palette.grey500,
    /** Tax line, "Awaiting photo", timestamps. */
    subtle: palette.grey550,
    icon: palette.slate400,
    accent: palette.violet500,
    /** Violet icon tiles in front of section titles and service rows. */
    iconTile: alpha(palette.violet500, 0.1),
    iconTileIcon: palette.violet500,
    /** "#LD-1028" and the odometer pill. */
    pill: alpha(palette.violet500, 0.14),
    pillText: palette.indigo950,
    divider: alpha(palette.black, 0.08),
    dashed: alpha(palette.violet500, 0.6),
    dashedMuted: alpha(palette.slate400, 0.7),
    /** "Total Estimated Amount" / "Total Paid" band and table headers. */
    band: palette.lavender100,
    tableHeader: palette.mist100,
    primary: palette.violet500,
    onPrimary: palette.white,
    outline: alpha(palette.violet500, 0.5),
    /** Chips: success (Completed, Paid), info (In Progress), muted (Pending), warning, danger (Unpaid: outlined). */
    successChip: alpha(palette.green500, 0.16),
    successChipText: palette.green800,
    successIcon: palette.green500,
    infoChip: alpha(palette.violet500, 0.12),
    infoChipText: palette.violet600,
    mutedChip: palette.mist100,
    mutedChipText: palette.grey650,
    warningChip: palette.amber100,
    warningChipText: palette.orange800,
    dangerChip: palette.rose50,
    dangerChipText: palette.red700,
    dangerChipBorder: palette.red650,
    /** "Gain N reward points" badge on the Pay Online card: a yellow disc with a star. */
    rewardBadge: palette.yellow400,
    rewardStar: palette.amber700,
    /** Trash icons. */
    danger: palette.red650,
    /** Pickup (green) and drop (red) timeline pins. */
    pickupPin: palette.green500,
    pickupPinBg: alpha(palette.green500, 0.16),
    dropPin: palette.red500,
    dropPinBg: alpha(palette.red500, 0.12),
    timeline: palette.slate400,
    /** Photo tiles: placeholder fill, label scrim, text and check badge on the photo. */
    photo: palette.mist150,
    photoIcon: palette.slate400,
    photoScrim: alpha(palette.black, 0.55),
    onPhoto: palette.white,
    /** Static map preview. */
    mapLand: palette.mapLand,
    mapWater: palette.mapWater,
    mapPark: palette.mapPark,
    mapRoad: palette.white,
    mapHighway: palette.mapHighway,
    mapRoute: palette.violet500,
    mapLabel: palette.dusk600,
    mapPin: palette.red500,
    mapBubble: palette.white,
  },
  statusBar: 'light-content',
} as const;

/** Shape every colour scheme (e.g. a future light theme) must satisfy. */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };
export type AppColors = Omit<Widen<typeof colors>, 'statusBar'> & {
  statusBar: 'light-content' | 'dark-content';
};

/** Dot-paths to every leaf colour token, e.g. 'text.secondary'. */
export type ColorToken = {
  [G in Exclude<keyof AppColors, 'statusBar'>]: `${G & string}.${keyof AppColors[G] & string}`;
}[Exclude<keyof AppColors, 'statusBar'>];

export function resolveColor(scheme: AppColors, token: ColorToken): string {
  const [group, key] = token.split('.') as [keyof AppColors, string];
  return (scheme[group] as Record<string, string>)[key];
}

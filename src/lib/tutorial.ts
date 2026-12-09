export const TUTORIAL_KEY = 'youxp-tutorial-done'

export function isTutorialDone(): boolean {
  return localStorage.getItem(TUTORIAL_KEY) === '1'
}

export function markTutorialDone(): void {
  localStorage.setItem(TUTORIAL_KEY, '1')
}

export function resetTutorial(): void {
  localStorage.removeItem(TUTORIAL_KEY)
}

export interface TutorialStep {
  id:               string
  title:            string
  body:             string
  tip?:             string
  target?:          string
  tooltipPosition?: 'above' | 'below' | 'center'
  navigateTo?:      string
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id:    'welcome',
    title: 'Welcome to YouXP',
    body:  'Everything real you do earns XP: sets lifted, miles run, hours slept, games won, books finished. XP builds your level, and the app tracks it all in four places: Train, Life, Stats and You.',
    tip:   'You can restart this tour any time from Settings.',
    tooltipPosition: 'center',
    navigateTo: '/',
  },
  {
    id:              'ring',
    title:           'Close your daily ring',
    body:            'Sleep, water, mood and movement make up your ring. Close every segment for a +40 XP bonus and build a ring streak. Sleep and water log in one tap right on the card.',
    tip:             'A night of 7+ hours earns bonus sleep XP. Pick which goals count in Settings.',
    target:          '[data-tutorial="daily-ring"]',
    tooltipPosition: 'below',
    navigateTo:      '/',
  },
  {
    id:              'quicklog',
    title:           'The + button logs anything',
    body:            'Tap + to log water, mood, sleep, a run or a game without hunting through menus. Every log shows an Undo for a few seconds.',
    tip:             'Your most recent activities show first.',
    target:          '[data-tutorial="quick-log-fab"]',
    tooltipPosition: 'above',
    navigateTo:      '/',
  },
  {
    id:    'lifting',
    title: 'Track your lifting',
    body:  'Under Train, log sets with weight and reps. YouXP estimates your one-rep max, tracks PRs per lift, and paints a strength map of your muscles. Each set earns 15 XP, a workout day adds 60, and a real PR pays 200.',
    tip:   'Tap Repeat last workout to log a familiar session in seconds.',
    tooltipPosition: 'center',
    navigateTo: '/',
  },
  {
    id:    'quests',
    title: 'Quests',
    body:  'New quests appear every week and month, matched to what you actually track, plus four yearly boss goals. Finish them for bonus XP. Find them under You, then Quests.',
    tip:   'Not feeling a quest? You can reroll a few each cycle.',
    tooltipPosition: 'center',
    navigateTo: '/',
  },
  {
    id:              'settings',
    title:           "You're set",
    body:            'Open the menu, then Settings, to pick from 40+ themes and hide sections you do not use. Streak freeze tokens protect a missed day: you earn one a month by logging in 3 or more different weeks.',
    tip:             'Try Auto Theme: it switches colors by time of day.',
    target:          '[data-tutorial="menu-btn"]',
    tooltipPosition: 'below',
    navigateTo:      '/',
  },
]

const home = {
  header: {
    trophies: 'My trophies & achievements',
    profile: 'My user profile & pass',
    codeLogin: 'Sign in with one-time code / PIN',
    admin: 'Admin area',
  },
  logoAlt: 'FlashAgenda icon',
  startAgenda: 'START AGENDA!',
  newAgendaTitle: 'New agenda',
  defaultCreatorName: 'Creator',
  archiveError: 'Could not change the archive status',
  overview: {
    yourAgendas: 'Your agendas ({{n}})',
    loading: 'Loading your agendas...',
    filterLabel: 'Filter agendas',
    showAll: 'Show all',
    tabs: {
      all: 'All',
      upcoming: 'Upcoming',
      completed: 'Completed',
    },
    empty: {
      all: 'No agendas yet.',
      upcoming: 'No upcoming agendas.',
      completed: 'No completed agendas yet.',
    },
  },
  card: {
    status: {
      live: 'LIVE',
      upcoming: 'UPCOMING',
      completed: 'COMPLETED',
    },
    untitled: 'Untitled agenda',
    restore: 'Restore',
    archive: 'Archive',
    open: 'Open {{title}}',
    archived: 'Archived',
    closed: 'No new items possible',
    dateFormat: 'EEE d MMM yyyy · HH:mm',
    noDate: 'no date',
    progress: '{{done}} of {{total}} items checked off',
  },
  pwa: {
    title: 'Use FlashAgenda as an app',
    iosHint: 'Tap <b>Share</b> <shareIcon/> at the bottom, then <b>"Add to Home Screen"</b> <addIcon/>',
    androidHint: 'Faster access & offline mode right on your home screen!',
    install: 'INSTALL NOW',
    close: 'Close',
  },
  passkeyHint: {
    doneTitle: 'Passkey set up!',
    title: 'Use a passkey next time?',
    doneText: 'From now on you sign in on this device with your fingerprint or face.',
    text: 'Use your fingerprint or Face ID instead of typing a code. Takes just a moment.',
    register: 'SET UP PASSKEY',
    dismiss: "Don't ask again",
  },
} as const;

export default home;

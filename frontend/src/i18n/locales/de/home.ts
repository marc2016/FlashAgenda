const home = {
  header: {
    trophies: 'Meine Trophäen & Erfolge',
    profile: 'Mein Benutzerprofil & Pass',
    codeLogin: 'Mit Einmal-Code / PIN anmelden',
    admin: 'Admin-Verwaltung',
  },
  logoAlt: 'FlashAgenda Icon',
  startAgenda: 'AGENDA STARTEN!',
  newAgendaTitle: 'Neue Agenda',
  defaultCreatorName: 'Ersteller',
  archiveError: 'Fehler beim Ändern des Archiv-Status',
  overview: {
    yourAgendas: 'Deine Agenden ({{n}})',
    loading: 'Lade deine Agenden...',
    filterLabel: 'Agenden filtern',
    showAll: 'Alle anzeigen',
    tabs: {
      all: 'Alle',
      upcoming: 'Anstehend',
      completed: 'Abgeschlossen',
    },
    empty: {
      all: 'Noch keine Agenden vorhanden.',
      upcoming: 'Keine anstehenden Agenden.',
      completed: 'Noch keine abgeschlossenen Agenden.',
    },
  },
  card: {
    status: {
      live: 'LIVE',
      upcoming: 'ANSTEHEND',
      completed: 'ABGESCHLOSSEN',
    },
    untitled: 'Unbenannte Agenda',
    restore: 'Wiederherstellen',
    archive: 'Archivieren',
    open: '{{title}} öffnen',
    archived: 'Archiviert',
    closed: 'Keine neuen Punkte mehr möglich',
    dateFormat: 'EEE dd.MM.yyyy · HH:mm',
    noDate: 'ohne Datum',
    progress: '{{done}} von {{total}} Punkten abgehakt',
  },
  pwa: {
    title: 'FlashAgenda als App nutzen',
    iosHint: 'Tippe unten auf <b>Teilen</b> <shareIcon/> und dann auf <b>"Zum Home-Bildschirm"</b> <addIcon/>',
    androidHint: 'Schnellerer Zugriff & Offline-Modus direkt auf deinem Home-Bildschirm!',
    install: 'JETZT INSTALLIEREN',
    close: 'Schließen',
  },
  passkeyHint: {
    doneTitle: 'Passkey eingerichtet!',
    title: 'Nächstes Mal mit Passkey?',
    doneText: 'Auf diesem Gerät meldest du dich ab jetzt per Fingerabdruck oder Gesicht an.',
    text: 'Fingerabdruck oder Face ID statt Code eintippen. Dauert nur einen Moment.',
    register: 'PASSKEY EINRICHTEN',
    dismiss: 'Nicht mehr fragen',
  },
} as const;

export default home;

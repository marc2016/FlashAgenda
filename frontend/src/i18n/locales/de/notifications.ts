const notifications = {
  newItem: {
    title: 'FlashAgenda: Neuer Agendapunkt ⚡',
    bodyWithAuthor: '"{{title}}" von {{author}}',
    body: '"{{title}}" wurde hinzugefügt.',
  },
} as const;

export default notifications;

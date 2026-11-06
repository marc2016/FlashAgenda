const notifications = {
  newItem: {
    title: 'FlashAgenda: New agenda item ⚡',
    bodyWithAuthor: '"{{title}}" by {{author}}',
    body: '"{{title}}" was added.',
  },
} as const;

export default notifications;

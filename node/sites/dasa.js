/**
 * A worked example: what dasa.sanchaya.net would need. Table names come from the sanchaya/dasasanchaya
 * repository. It has only been tried with made-up data, so check the wording and the counts before use.
 */
export default {
  name: ['ದಾಸ ಸಂಚಯ', 'Dasa Sanchaya'],
  mark: 'ದ',
  accent: ['#8a3b12', '#f0a676'],
  examples: ['ಹರಿ', 'ಭಕ್ತಿ', 'ವಿಠಲ'],
  hint: 'ಹರಿ, ಪುರಂದರ, vithala',
  // Addresses the old site used.
  paths: { '/vachanas': '/poems', '/vachanakaaras': '/authors', '/researches': '/key_words' },
  // The app is written for vachanas; these words take their place. Longest first.
  words: [
    ['ವಚನ ಸಾಹಿತ್ಯ', 'ದಾಸ ಸಾಹಿತ್ಯ'], ['ವಚನ ಸಂಚಯ', 'ದಾಸ ಸಂಚಯ'], ['ವಚನಕಾರ', 'ದಾಸ'], ['ವಚನಗಳ', 'ಕೀರ್ತನೆಗಳ'], ['ವಚನವನ್ನು', 'ಕೀರ್ತನೆಯನ್ನು'], ['ವಚನವೊಂದ', 'ಕೀರ್ತನೆಯೊಂದ'],
    ['ವಚನವಿ', 'ಕೀರ್ತನೆಯಿ'], ['ವಚನದ', 'ಕೀರ್ತನೆಯ'], ['ವಚನ', 'ಕೀರ್ತನೆ'],
    ['Vachana Sanchaya', 'Dasa Sanchaya'], ['vachana literature', 'dasa literature'], ['Vachanakara', 'Dasa'], ['vachanakara', 'dasa'],
    ['Vachanas', 'Kirtanes'], ['vachanas', 'kirtanes'], ['Vachana', 'Kirtane'], ['vachana', 'kirtane'],
  ],
  // Where each table comes from when the source database is laid out differently. null means "not there".
  importMap: {
    vachanakaaras: 'SELECT id, name, pen_name AS ankitha_naama, birth_place, spouse, time_period, information, created_at, updated_at FROM authors',
    vachanas: 'SELECT id, id AS vachanaid, name, poem_text AS vachana, author_id AS vachanakaara_id, created_at, updated_at FROM poems',
    reference_books: 'SELECT id, book_name, book_volume, publisher, name AS author, published_year, created_at, updated_at FROM books',
    daily_vachanas: 'SELECT id, poem_id AS vachana_id, created_at, updated_at FROM daily_poems',
    word_lists: 'SELECT id, name, exact_search_count, like_search_count, created_at, updated_at FROM search_histories',
  },
};

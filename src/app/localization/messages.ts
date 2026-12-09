export const languages = [
  { value: "en", label: "English" },
  { value: "uk", label: "Українська" },
] as const;

export type Locale = (typeof languages)[number]["value"];

export const defaultLocale: Locale = "en";
export const localeCookie = "reading_locale";

export function getLocale(value: unknown): Locale | undefined {
  return languages.find((language) => language.value === value)?.value;
}

export const translations = {
  // App and sign-in
  brand: ["Between the Pages", "Between the Pages"],
  description: ["A personal reading tracker.", "Особистий щоденник читача."],
  readingRoom: ["Reading room", "Читальня"],
  openingRoom: ["Opening your reading room…", "Відкриваємо вашу читальню…"],
  setupTitle: ["Set up your reading room", "Налаштуйте свою читальню"],
  setupDescription: ["Connect a Supabase project to start using the tracker. See the setup instructions in README.md.", "Підключіть проєкт Supabase, щоб почати користуватися щоденником. Інструкції з налаштування є у файлі README.md."],
  signInTitle: ["Sign in to your shelf", "Увійдіть до своєї книжкової полиці"],
  email: ["Email", "Електронна пошта"],
  password: ["Password", "Пароль"],
  signIn: ["Sign in", "Увійти"],
  signingIn: ["Signing in…", "Входимо…"],
  invalidCredentials: ["Incorrect email or password.", "Неправильна електронна пошта або пароль."],
  signInError: ["Could not sign in. Try again.", "Не вдалося увійти. Спробуйте ще раз."],
  signInConnectionError: ["Could not reach Supabase. Try again.", "Не вдалося підключитися до Supabase. Спробуйте ще раз."],
  signUp: ["Create an account", "Створити обліковий запис"],
  signingUp: ["Creating account…", "Створюємо обліковий запис…"],
  backToSignIn: ["Back to sign in", "Повернутися до входу"],
  signUpApprovalHint: ["Verify your email, then wait for the owner to approve your account.", "Підтвердьте електронну пошту й дочекайтеся, поки власник схвалить ваш обліковий запис."],
  checkSignUpEmail: ["Check your inbox for a confirmation link. After you verify your email, the owner can approve your account.", "Перевірте пошту й відкрийте посилання для підтвердження. Після цього власник зможе схвалити ваш обліковий запис."],
  confirmEmailBeforeSignIn: ["Open the confirmation link in your email before signing in.", "Перед входом відкрийте посилання для підтвердження в листі."],
  signUpDisabled: ["Account registration is currently closed.", "Реєстрацію наразі закрито."],
  weakPassword: ["Choose a stronger password.", "Виберіть надійніший пароль."],
  authRateLimit: ["Too many attempts. Wait a few minutes and try again.", "Забагато спроб. Зачекайте кілька хвилин і спробуйте ще раз."],
  signUpError: ["Could not create an account. Try again.", "Не вдалося створити обліковий запис. Спробуйте ще раз."],
  pendingApproval: ["Waiting for approval", "Очікуємо на схвалення"],
  pendingApprovalHint: ["The owner needs to approve your account before you can open your shelf.", "Власник має схвалити ваш обліковий запис, перш ніж ви зможете відкрити свою полицю."],
  checkApproval: ["Check for approval", "Перевірити статус"],
  checkingApproval: ["Checking approval…", "Перевіряємо статус…"],
  checkApprovalError: ["Could not check your account access. Try again.", "Не вдалося перевірити доступ до облікового запису. Спробуйте ще раз."],
  accountRequests: ["Account requests", "Запити на доступ"],
  loadingAccountRequests: ["Loading account requests…", "Завантажуємо запити на доступ…"],
  noAccountRequests: ["No verified accounts are waiting for approval.", "Немає підтверджених облікових записів, що очікують на схвалення."],
  loadAccountRequestsError: ["Could not load account requests. Try again.", "Не вдалося завантажити запити на доступ. Спробуйте ще раз."],
  approveAccount: ["Approve", "Схвалити"],
  approveAccountLabel: ["Approve {email}", "Схвалити доступ для {email}"],
  accountApproved: ["Approved {email}.", "Доступ для {email} схвалено."],
  approveAccountError: ["Could not approve this account. Reload the requests and try again.", "Не вдалося схвалити обліковий запис. Оновіть список запитів і спробуйте ще раз."],
  refreshAccountRequests: ["Refresh requests", "Оновити запити"],
  signOut: ["Sign out", "Вийти"],
  signOutError: ["Could not sign out. Try again.", "Не вдалося вийти. Спробуйте ще раз."],

  // Settings and shared actions
  settings: ["Settings", "Налаштування"],
  localization: ["Localization", "Локалізація"],
  fontSize: ["Font size", "Розмір шрифту"],
  small: ["Small", "Малий"],
  normal: ["Normal", "Звичайний"],
  large: ["Large", "Великий"],
  save: ["Save", "Зберегти"],
  saving: ["Saving…", "Зберігаємо…"],
  maybeLater: ["Maybe later", "Можливо, пізніше"],
  cancel: ["Cancel", "Скасувати"],
  close: ["Close", "Закрити"],
  retry: ["Retry", "Спробувати ще раз"],
  saveLanguageError: ["Could not save your language. Try again.", "Не вдалося зберегти мову. Спробуйте ще раз."],
  saveFontSizeError: ["Could not save your font size. Try again.", "Не вдалося зберегти розмір шрифту. Спробуйте ще раз."],
  saveSettingsError: ["Could not save your settings. Try again.", "Не вдалося зберегти налаштування. Спробуйте ще раз."],

  // Navigation and export
  shelf: ["My Shelf", "Моя полиця"],
  library: ["My Library", "Моя бібліотека"],
  myRating: ["My Rating", "Мій рейтинг"],
  calendar: ["Calendar", "Календар"],
  export: ["Export", "Експортувати"],
  exporting: ["Exporting…", "Експортуємо…"],
  exportDownloaded: ["Export downloaded.", "Файл експорту завантажено."],
  exportError: ["Could not export your library. Try again.", "Не вдалося експортувати бібліотеку. Спробуйте ще раз."],
  exportSignIn: ["Sign in again before exporting.", "Увійдіть знову, щоб експортувати бібліотеку."],
  exportConnectionError: ["Export failed. Check your connection and try again.", "Не вдалося експортувати бібліотеку. Перевірте з’єднання та спробуйте ще раз."],
  exportSessionChanged: ["Your sign-in changed during export. Please try again.", "Під час експорту змінився сеанс входу. Спробуйте ще раз."],

  // Shelf and library
  addBook: ["Add a book", "Додати книжку"],
  movedToShelf: ["Moved to {link}.", "Переміщено на {link}."],
  shelfDestination: ["My Shelf", "мою полицю"],
  movedToLibrary: ["Moved to {link}.", "Переміщено до {link}."],
  libraryDestination: ["My Library", "моєї бібліотеки"],
  loadShelfError: ["Could not load your shelf. Check your connection and try again.", "Не вдалося завантажити полицю. Перевірте з’єднання та спробуйте ще раз."],
  loadLibraryError: ["Could not load your library. Check your connection and try again.", "Не вдалося завантажити бібліотеку. Перевірте з’єднання та спробуйте ще раз."],
  loadingBooks: ["Loading your books…", "Завантажуємо ваші книжки…"],
  finishedCount: ["Finished", "Прочитано"],
  pagesRecorded: ["Pages recorded", "стор. записано"],
  searchShelf: ["Search your shelf", "Пошук на полиці"],
  searchLibrary: ["Search your library", "Пошук у бібліотеці"],
  searchBooks: ["Search title, author, language or tag", "Пошук за назвою, автором, мовою або тегом"],
  filterTag: ["Filter by tag", "Фільтрувати за тегом"],
  allTags: ["All tags", "Усі теги"],
  noMatchingBooks: ["No books match these filters.", "За цими фільтрами книжок не знайдено."],
  emptyLibrary: ["Finished books will appear here.", "Тут з’являться прочитані книжки."],
  emptyShelf: ["Your shelf is empty. Add a book to get started.", "Ваша полиця порожня. Додайте першу книжку."],
  want: ["Want to read", "Хочу прочитати"],
  reading: ["Reading", "Читаю"],
  finished: ["Finished", "Прочитано"],
  dateUnknown: ["Date unknown", "Дата невідома"],
  bookProgress: ["Reading progress for {title}", "Перебіг читання книжки «{title}»"],
  pageProgress: ["{current} / {total} pages", "{current} / {total} стор."],
  editBookAndNotes: ["Edit book and notes", "Редагувати книжку й нотатки"],

  // Book editor and notes
  editBook: ["Edit book", "Редагувати книжку"],
  title: ["Title", "Назва"],
  author: ["Author", "Автор"],
  language: ["Language", "Мова"],
  languageExample: ["e.g. Ukrainian", "наприклад, українська"],
  totalPages: ["Total pages", "Усього сторінок"],
  status: ["Status", "Статус"],
  currentPage: ["Current page", "Поточна сторінка"],
  bookProgressHint: ["Saving a new page records progress for today. To fix an earlier mistake, {link} and choose “Correct entry” on the original date.", "Якщо зберегти нову сторінку, її буде додано до запису за сьогодні. Щоб виправити давнішу помилку, {link}, виберіть потрібну дату й натисніть «Виправити запис»."],
  openCalendar: ["open the calendar", "відкрийте календар"],
  tags: ["Tags", "Теги"],
  tagsHint: ["Separate tags with commas. Use up to 20 tags of 50 characters each.", "Розділяйте теги комами. Можна додати до 20 тегів, до 50 символів у кожному."],
  tagTooLong: ["Each tag can contain up to 50 characters.", "Кожен тег може містити до 50 символів."],
  bookValidation: ["Enter a title, keep progress within the total page count, and use up to 20 tags.", "Введіть назву, вкажіть сторінку в межах загальної кількості й використайте до 20 тегів."],
  working: ["Working…", "Обробляємо…"],
  saveBook: ["Save book", "Зберегти книжку"],
  deleteBook: ["Delete book", "Видалити книжку"],
  confirmDeleteBook: ["Delete “{title}”, its notes, and its reading history?", "Видалити «{title}», нотатки до неї та історію читання?"],
  saveBookError: ["Could not save this book. Try again.", "Не вдалося зберегти книжку. Спробуйте ще раз."],
  deleteBookError: ["Could not delete this book. Try again.", "Не вдалося видалити книжку. Спробуйте ще раз."],
  readingNotes: ["Reading notes", "Нотатки до книжки"],
  loadingNotes: ["Loading notes…", "Завантажуємо нотатки…"],
  loadNotesError: ["Could not load the notes.", "Не вдалося завантажити нотатки."],
  newNote: ["New note", "Нова нотатка"],
  editNote: ["Edit note", "Редагувати нотатку"],
  addNote: ["Add note", "Додати нотатку"],
  saveNote: ["Save note", "Зберегти нотатку"],
  deleteNote: ["Delete note", "Видалити нотатку"],
  confirmDeleteNote: ["Delete this note?", "Видалити цю нотатку?"],
  saveNoteError: ["Could not save this note. Try again.", "Не вдалося зберегти нотатку. Спробуйте ще раз."],
  deleteNoteError: ["Could not delete this note. Try again.", "Не вдалося видалити нотатку. Спробуйте ще раз."],

  // Rating
  rating: ["Rating", "Оцінка"],
  scoreOutOf: ["{value} out of {max}", "{value} з {max}"],
  clearRating: ["Clear rating", "Прибрати оцінку"],
  completionYear: ["Completion year", "Рік завершення читання"],
  allTime: ["All time", "За весь час"],
  tag: ["Tag", "Тег"],
  allLanguages: ["All languages", "Усі мови"],
  allAuthors: ["All authors", "Усі автори"],
  allRatings: ["All ratings", "Усі оцінки"],
  highestRating: ["Highest rated only", "Лише з найвищою оцінкою"],
  unratedOnly: ["Unrated only", "Лише без оцінки"],
  loadingFinished: ["Loading your finished books…", "Завантажуємо прочитані книжки…"],
  loadFinishedError: ["Could not load your finished books. Check your connection and try again.", "Не вдалося завантажити прочитані книжки. Перевірте з’єднання та спробуйте ще раз."],
  clearFilters: ["Clear filters", "Скинути фільтри"],
  completionDateUnknown: ["Completion date unknown", "Дата завершення читання невідома"],
  unrated: ["Unrated", "Без оцінки"],
  rateBook: ["Rate book", "Оцінити книжку"],
  rateBookLabel: ["Rate book for {title}", "Оцінити книжку «{title}»"],
  editRating: ["Edit rating", "Змінити оцінку"],
  editRatingLabel: ["Edit rating for {title}", "Змінити оцінку книжки «{title}»"],
  saveRating: ["Save rating", "Зберегти оцінку"],
  saveRatingError: ["Could not save this rating. Try again.", "Не вдалося зберегти оцінку. Спробуйте ще раз."],

  // Calendar and statistics
  readingCalendar: ["Reading Calendar", "Календар читання"],
  readingCalendarHeading: ["Reading calendar", "Календар читання"],
  kyivDates: ["Progress is grouped by Kyiv date.", "Записи згруповано за датою за київським часом."],
  calendarNavigation: ["Calendar navigation", "Навігація календарем"],
  previousMonth: ["Previous month", "Попередній місяць"],
  nextMonth: ["Next month", "Наступний місяць"],
  loadingHistory: ["Loading reading history…", "Завантажуємо історію читання…"],
  loadHistoryError: ["Could not load this month’s reading history.", "Не вдалося завантажити історію читання за цей місяць."],
  loggedBooks: ["{date}, {books} logged", "{date}, у записах: {books}"],
  emptyMonth: ["No progress logged this month. {link} to record your progress.", "Цього місяця ще немає записів. {link}, щоб записати прочитане."],
  updateShelfBook: ["Update a book on your shelf", "Оновіть книжку на полиці"],
  selectedDay: ["Selected day", "Вибраний день"],
  emptyDay: ["No progress logged on this day.", "За цей день немає записів."],
  today: ["Today", "Сьогодні"],
  this_week: ["This week", "Цього тижня"],
  this_month: ["This month", "Цього місяця"],
  year_to_date: ["Year to date", "Від початку року"],
  readerStatistics: ["Reader statistics", "Статистика читання"],
  currentStreak: ["Current streak", "Днів читання поспіль"],
  mostPagesInDay: ["Most pages in a day", "Найбільше сторінок за день"],
  noRecord: ["No record yet", "Рекорду ще немає"],
  pagesRead: ["Pages read", "Прочитані сторінки"],
  loadStatisticsError: ["Could not load reader statistics.", "Не вдалося завантажити статистику читання."],
  pagesByLanguage: ["Pages by language", "Сторінки за мовами"],
  languageChartPeriod: ["Language chart period", "Період для статистики за мовами"],
  loadingLanguageChart: ["Loading language breakdown…", "Завантажуємо статистику за мовами…"],
  loadLanguageChartError: ["Could not load the language breakdown.", "Не вдалося завантажити статистику за мовами."],
  emptyPeriod: ["No pages read in this period.", "За цей період немає прочитаних сторінок."],
  languageShares: ["Language shares of pages read", "Частки прочитаних сторінок за мовами"],
  unspecifiedLanguage: ["Unspecified (language not set)", "Мову не вказано"],

  // Missed pages and corrections
  lostPages: ["Add lostpages", "Додати пропущені сторінки"],
  choosePastDay: ["Select a past day in the calendar.", "Виберіть у календарі день, що вже минув."],
  positivePages: ["Enter a positive whole number of pages.", "Введіть цілу кількість сторінок, більшу за нуль."],
  loadBooksError: ["Could not load your books.", "Не вдалося завантажити ваші книжки."],
  lostPagesChanged: ["This entry changed. Close and reopen this form to see the saved progress.", "Цей запис змінився. Закрийте й знову відкрийте форму, щоб побачити збережені дані."],
  lostPagesError: ["Could not add your pages. Try again.", "Не вдалося додати сторінки. Спробуйте ще раз."],
  exceedsSavedLength: ["Adding these pages would exceed the saved book length of {pages}.", "Після додавання кількість сторінок перевищить збережений обсяг книжки ({pages})."],
  exceedsBookLength: ["Adding these pages would exceed the book length of {pages}.", "Після додавання кількість сторінок перевищить обсяг книжки ({pages})."],
  emptyShelfForPages: ["Your shelf is empty. Add a book to log pages.", "Ваша полиця порожня. Додайте книжку, щоб записати прочитані сторінки."],
  book: ["Book", "Книжка"],
  chooseBook: ["Choose a book", "Виберіть книжку"],
  pageAlreadySaved: ["Page {page} is already saved for this day.", "За цей день уже збережено сторінку {page}."],
  pagesToAdd: ["Pages read to add", "Скільки прочитаних сторінок додати"],
  savePages: ["Save pages", "Зберегти сторінки"],
  correctEntry: ["Correct entry", "Виправити запис"],
  correctEntryLabel: ["Correct entry for {title} on {date}", "Виправити запис для книжки «{title}» за {date}"],
  correctReadingEntry: ["Correct reading entry", "Виправити запис про читання"],
  correctEntryHint: ["Replace the page saved on this date. Reading totals will be recalculated. If this is the latest entry, the book’s current page will also change.", "Замініть номер сторінки, збережений за цю дату. Статистику читання буде перераховано. Якщо це останній запис, поточна сторінка книжки також зміниться."],
  correctPage: ["Correct page (of {total})", "Правильна сторінка (з {total})"],
  validPage: ["Enter a page within the total page count.", "Введіть номер сторінки в межах загальної кількості."],
  correctionChanged: ["This entry changed. Close this form, reload the calendar, and try again.", "Цей запис змінився. Закрийте форму, оновіть календар і спробуйте ще раз."],
  correctionPageError: ["Could not correct this entry. Check the page count and try again.", "Не вдалося виправити запис. Перевірте номер сторінки та спробуйте ще раз."],
  correctionError: ["Could not correct this entry. Try again.", "Не вдалося виправити запис. Спробуйте ще раз."],
  saveCorrection: ["Save correction", "Зберегти виправлення"],
} as const;

export type Message = keyof typeof translations;
type MessageValue = string | number;

export const quantityForms = {
  en: {
    book: { one: "book", other: "books" },
    page: { one: "page", other: "pages" },
    day: { one: "day", other: "days" },
  },
  uk: {
    book: { one: "книжка", few: "книжки", many: "книжок", other: "книжки" },
    page: { one: "сторінка", few: "сторінки", many: "сторінок", other: "сторінки" },
    day: { one: "день", few: "дні", many: "днів", other: "дня" },
  },
} as const satisfies Record<Locale, Record<string, Partial<Record<Intl.LDMLPluralRule, string>>>>;

type Quantity = keyof typeof quantityForms.en;

export function translate(locale: Locale, key: Message, values: Record<string, MessageValue> = {}) {
  return translations[key][locale === "uk" ? 1 : 0].replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token
  );
}

export function getLocalization(locale: Locale) {
  const number = new Intl.NumberFormat(locale);
  const plural = new Intl.PluralRules(locale);

  function quantityLabel(value: number, unit: Quantity) {
    const forms: Partial<Record<Intl.LDMLPluralRule, string>> = quantityForms[locale][unit];
    return forms[plural.select(value)] ?? forms.other;
  }

  return {
    locale,
    t: (key: Message, values?: Record<string, MessageValue>) => translate(locale, key, values),
    number,
    quantityLabel,
    quantity: (value: number, unit: Quantity) => `${number.format(value)} ${quantityLabel(value, unit)}`,
    shortDate: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }),
    noteDate: new Intl.DateTimeFormat(locale),
    dayDate: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeZone: "UTC" }),
    monthDate: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
    weekday: new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }),
    shortWeekday: new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }),
    percent: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }),
  };
}

// Settings shared by several files. Change them here, not inside the code.

export const DEFAULT_REST_SECONDS = 90;
export const MEAL_TAGS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
export const POUNDS_TO_KG = 0.45359237;

// Importing history: two workouts that start within this time of each other are the same workout.
// (Two exports of the same workout can differ by a few minutes.)
export const DUPLICATE_WINDOW_MS = 30 * 60 * 1000;

// A workout longer than this is a forgotten timer, not a real workout. Its duration is ignored.
export const MAX_PLAUSIBLE_WORKOUT_MS = 6 * 60 * 60 * 1000;

// How many weeks the Progress heatmap shows.
// The page passes this number to the CSS as --heatmap-weeks.
export const HEATMAP_WEEKS = 20;

export const CURRENCIES = [
  'AUD — Australian Dollar (Australia)',
  'BRL — Brazilian Real (Brazil)',
  'CAD — Canadian Dollar (Canada)',
  'CNY — Chinese Yuan (China)',
  'CZK — Czech Koruna (Czechia)',
  'DKK — Danish Krone (Denmark)',
  'EUR — Euro (European Union)',
  'GEL — Georgian Lari (Georgia)',
  'HKD — Hong Kong Dollar (Hong Kong)',
  'HUF — Hungarian Forint (Hungary)',
  'INR — Indian Rupee (India)',
  'IDR — Indonesian Rupiah (Indonesia)',
  'ILS — Israeli New Shekel (Israel)',
  'JPY — Japanese Yen (Japan)',
  'MYR — Malaysian Ringgit (Malaysia)',
  'MXN — Mexican Peso (Mexico)',
  'NZD — New Zealand Dollar (New Zealand)',
  'NOK — Norwegian Krone (Norway)',
  'PHP — Philippine Peso (Philippines)',
  'PLN — Polish Zloty (Poland)',
  'RON — Romanian Leu (Romania)',
  'RUB — Russian Ruble (Russia)',
  'SAR — Saudi Riyal (Saudi Arabia)',
  'SGD — Singapore Dollar (Singapore)',
  'ZAR — South African Rand (South Africa)',
  'KRW — South Korean Won (South Korea)',
  'SEK — Swedish Krona (Sweden)',
  'CHF — Swiss Franc (Switzerland)',
  'THB — Thai Baht (Thailand)',
  'TRY — Turkish Lira (Turkey)',
  'AED — UAE Dirham (United Arab Emirates)',
  'GBP — British Pound (United Kingdom)',
  'USD — US Dollar (United States)',
  'VND — Vietnamese Dong (Vietnam)',
];

// Finishing a workout: tap Finish within this time of your last ticked set and the workout ends "now". 
// Tap it later (a forgotten Finish) and the workout ends at your last ticked set.
export const FINISH_GRACE_MS = 15 * 60 * 1000;

// The "Rest is over" popup.
export const REST_ALERT_VIBRATION = [300, 150, 300, 150, 300];   // buzz, pause, buzz, pause, buzz (ms)
export const REST_ALERT_REPEAT_MS = 3000;                         // buzz again this often while the popup is open ...
export const REST_ALERT_MAX_REPEATS = 5;                          // ... but stop after this many repeats
export const REST_ALERT_STALE_MS = 10 * 60 * 1000;                // a rest that ended longer ago than this shows no popup

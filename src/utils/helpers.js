/**
 * Découpe un tableau en lots de taille `size` (utile pour les requêtes Firestore
 * `array-contains-any`, limitées à 10 valeurs par requête).
 */
export const chunkArray = (arr, size = 10) => {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
};

/**
 * Formate une date ISO en format français court (ex. "24/12/2026").
 */
export const formatDateFr = isoString => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

/**
 * Parse une date "YYYY-MM-DD" + heure "HH:MM" en heure locale (évite le décalage UTC).
 */
export const parseLocalDate = (dateStr, timeStr = '00:00') => {
  if (!dateStr) return new Date(NaN);
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh = 0, mm = 0] = (timeStr || '00:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh, mm, 0, 0);
};

/**
 * Formate "YYYY-MM-DD" en "JJ/MM/AAAA" en local sans décalage UTC.
 */
export const formatLocalDateFr = dateStr => {
  const d = parseLocalDate(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('fr-FR');
};
export const DEFAULT_POSTE = 'Réceptionneur-Attaquant (R4)';

export const POSTES = [
  'Passeur (P)',
  'Pointu (Pt)',
  'Réceptionneur-Attaquant (R4)',
  'Central (C)',
  'Libéro (L)',
  'Polyvalent'
];

export const POSTES_SECONDAIRES = [
  { value: 'Polyvalent', label: 'Aucun / Polyvalent' },
  ...POSTES.filter(p => p !== 'Polyvalent').map(p => ({ value: p, label: p }))
];

export const STATS_FIELDS = [
  { key: 'attaque', label: 'Attaque ⚔️' },
  { key: 'bloc', label: 'Bloc 🧱' },
  { key: 'defense', label: 'Défense 🛡️' },
  { key: 'reception', label: 'Réception 👐' },
  { key: 'passe', label: 'Passe 🎯' },
  { key: 'service', label: 'Service ☄️' }
];

export const DEFAULT_STATS = {
  attaque: 5,
  reception: 5,
  passe: 5,
  bloc: 5,
  defense: 5,
  service: 5
};
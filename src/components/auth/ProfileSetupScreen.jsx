import { POSTES } from '../../constants/volley';

export default function ProfileSetupScreen({
  prenom,
  setPrenom,
  nom,
  setNom,
  poste,
  setPoste,
  handleCompleteInitialProfile,
  handleLogout
}) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md animate-fade-in">
        <div className="text-center mb-6">
          <span className="text-4xl">🏐</span>
          <h1 className="text-2xl font-bold text-gray-800 mt-2">Bienvenue sur Volley Coach !</h1>
          <p className="text-xs text-gray-500 mt-1">
            Renseigne ton prénom et ton nom pour que tes coachs et coéquipiers puissent t'identifier.
          </p>
        </div>

        <form onSubmit={handleCompleteInitialProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Prénom <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={prenom}
              onChange={e => setPrenom(e.target.value)}
              placeholder="Ex : Lucas"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium focus:border-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Nom <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={nom}
              onChange={e => setNom(e.target.value)}
              placeholder="Ex : Martin"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium focus:border-blue-500 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Poste principal
            </label>
            <select
              value={poste}
              onChange={e => setPoste(e.target.value)}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium bg-white"
            >
              {POSTES.map(p => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md transition-all mt-2"
          >
            Continuer vers l'application
          </button>
        </form>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full mt-4 text-xs text-gray-400 hover:text-gray-600 font-medium underline"
        >
          Se déconnecter
        </button>
      </div>
    </div>
  );
}
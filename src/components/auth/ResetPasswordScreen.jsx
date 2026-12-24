export default function ResetPasswordScreen({
  resetTargetEmail,
  error,
  newPassword,
  setNewPassword,
  confirmNewPassword,
  setConfirmNewPassword,
  handleConfirmNewPassword,
  onBackToLogin
}) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md animate-fade-in">
        <div className="text-center mb-6">
          <span className="text-4xl">🔐</span>
          <h1 className="text-2xl font-bold text-gray-800 mt-2">Nouveau mot de passe</h1>
          {resetTargetEmail && (
            <p className="text-xs text-gray-500 mt-1">
              Compte : <span className="font-bold text-gray-700">{resetTargetEmail}</span>
            </p>
          )}
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 text-xs font-bold rounded-lg border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleConfirmNewPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Nouveau mot de passe <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="Minimum 6 caractères"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
              Confirmer le mot de passe <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={confirmNewPassword}
              onChange={e => setConfirmNewPassword(e.target.value)}
              placeholder="Répète le mot de passe"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md transition-all"
          >
            Enregistrer le nouveau mot de passe
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToLogin}
          className="w-full mt-4 text-xs text-gray-400 hover:text-gray-600 font-medium underline"
        >
          Retour à la connexion
        </button>
      </div>
    </div>
  );
}
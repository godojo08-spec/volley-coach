export default function AuthView({
  email,
  setEmail,
  password,
  setPassword,
  error,
  setError,
  authInfoMessage,
  setAuthInfoMessage,
  isLoginMode,
  setIsLoginMode,
  isForgotPasswordMode,
  setIsForgotPasswordMode,
  handleAuth,
  handleForgotPasswordSubmit,
  handleGoogle
}) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md">
        <h1 className="text-3xl font-bold text-blue-600 text-center mb-6">🏐 Volley Coach</h1>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 text-xs font-bold rounded-lg border border-red-200">
            {error}
          </div>
        )}

        {authInfoMessage && (
          <div className="mb-4 p-3 bg-green-50 text-green-700 text-xs font-bold rounded-lg border border-green-200">
            {authInfoMessage}
          </div>
        )}

        {isForgotPasswordMode ? (
          <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
            <p className="text-xs text-gray-500">
              Entre l'adresse e-mail associée à ton compte pour recevoir un lien de réinitialisation de mot de passe.
            </p>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Ton adresse e-mail"
              className="w-full border border-gray-300 rounded-xl px-4 py-3"
              required
            />
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-all"
            >
              Envoyer le lien de réinitialisation
            </button>
            <button
              type="button"
              onClick={() => {
                setIsForgotPasswordMode(false);
                setError('');
                setAuthInfoMessage('');
              }}
              className="w-full text-center text-sm text-indigo-600 font-bold hover:underline pt-1"
            >
              ← Retour à la connexion
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleAuth} className="space-y-4">
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full border border-gray-300 rounded-xl px-4 py-3"
                required
              />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Mot de passe"
                className="w-full border border-gray-300 rounded-xl px-4 py-3"
                required
              />
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-all"
              >
                {isLoginMode ? 'Se connecter' : 'Créer un compte'}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <button
                type="button"
                onClick={() => {
                  setIsLoginMode(!isLoginMode);
                  setError('');
                  setAuthInfoMessage('');
                }}
                className="text-indigo-600 font-bold hover:underline"
              >
                {isLoginMode ? "Pas de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
              </button>

              {isLoginMode && (
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPasswordMode(true);
                    setError('');
                    setAuthInfoMessage('');
                  }}
                  className="text-gray-500 font-semibold hover:text-blue-600 hover:underline text-xs"
                >
                  Mot de passe oublié ?
                </button>
              )}
            </div>

            <div className="mt-6 border-t pt-4">
              <button
                type="button"
                onClick={handleGoogle}
                className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                Se connecter avec Google
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
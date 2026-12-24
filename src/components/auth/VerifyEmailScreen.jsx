export default function VerifyEmailScreen({
  email,
  error,
  authInfoMessage,
  handleCheckEmailVerified,
  handleResendVerificationEmail,
  handleLogout
}) {
  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg w-full max-w-md text-center animate-fade-in">
        <span className="text-4xl">📧</span>
        <h1 className="text-2xl font-bold text-gray-800 mt-3">Valide ton adresse e-mail</h1>
        <p className="text-xs text-gray-500 mt-2 leading-relaxed">
          Un lien de confirmation a été envoyé à <span className="font-bold text-gray-800">{email}</span>.
          <br />
          Clique sur le lien dans ton e-mail puis appuie sur le bouton ci-dessous pour continuer.
        </p>

        {error && (
          <div className="mt-4 p-3 bg-red-50 text-red-700 text-xs font-bold rounded-lg border border-red-200 text-left">
            {error}
          </div>
        )}

        {authInfoMessage && (
          <div className="mt-4 p-3 bg-green-50 text-green-700 text-xs font-bold rounded-lg border border-green-200 text-left">
            {authInfoMessage}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={handleCheckEmailVerified}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl shadow-md transition-all"
          >
            ✅ J'ai validé mon e-mail
          </button>

          <button
            type="button"
            onClick={handleResendVerificationEmail}
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl text-xs transition-all"
          >
            📩 Renvoyer l'e-mail de confirmation
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full mt-5 text-xs text-gray-400 hover:text-gray-600 font-medium underline"
        >
          Se déconnecter / Utiliser une autre adresse
        </button>
      </div>
    </div>
  );
}
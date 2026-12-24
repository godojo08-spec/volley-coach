import { doc, updateDoc, arrayRemove } from 'firebase/firestore';
import { auth, db } from '../firebase';

import { useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  sendEmailVerification,
  sendPasswordResetEmail,
  applyActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset
} from 'firebase/auth';

export function useAuthFlow() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [authInfoMessage, setAuthInfoMessage] = useState('');
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [isForgotPasswordMode, setIsForgotPasswordMode] = useState(false);

  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  const [resetOobCode, setResetOobCode] = useState(null);
  const [resetTargetEmail, setResetTargetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // 1. Analyse les paramètres présents dans l'URL au chargement (?join=, ?mode=verifyEmail, ?mode=resetPassword)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinEquipeId = params.get('join');
    const mode = params.get('mode');
    const oobCode = params.get('oobCode');

    if (joinEquipeId) {
      localStorage.setItem('pendingInviteEquipeId', joinEquipeId.trim());
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    if (mode === 'verifyEmail' && oobCode) {
      window.history.replaceState({}, document.title, window.location.pathname);
      applyActionCode(auth, oobCode)
        .then(() => {
            let unsub;
            unsub = onAuthStateChanged(auth, async currentUser => {
            if (unsub) unsub();
            if (currentUser) {
                await currentUser.reload();
                if (currentUser.emailVerified) {
                setNeedsEmailVerification(false);
                }
            }
            });
            setAuthInfoMessage('✅ Adresse e-mail validée avec succès !');
        })
        .catch(() => {
            setError('❌ Ce lien de validation est invalide ou a déjà été utilisé.');
        });
    }

    if (mode === 'resetPassword' && oobCode) {
      window.history.replaceState({}, document.title, window.location.pathname);
      verifyPasswordResetCode(auth, oobCode)
        .then(targetEmail => {
          setResetTargetEmail(targetEmail);
          setResetOobCode(oobCode);
          setError('');
        })
        .catch(() => {
          setError('❌ Ce lien de réinitialisation est invalide ou a expiré. Refais une demande.');
        });
    }
  }, []);

  // 2. Surveille l'état de connexion Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, currentUser => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleAuth = async e => {
    e.preventDefault();
    setError('');
    setAuthInfoMessage('');
    try {
      if (isLoginMode) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(userCredential.user, {
          url: window.location.origin
        });
        setNeedsEmailVerification(true);
        setAuthInfoMessage(`📩 Un e-mail de confirmation a été envoyé à ${email}.`);
      }
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setError('Cette adresse e-mail est déjà utilisée. Essaie de te connecter.');
      } else if (err.code === 'auth/weak-password') {
        setError('Le mot de passe doit contenir au moins 6 caractères.');
      } else if (err.code === 'auth/invalid-credential') {
        setError('E-mail ou mot de passe incorrect.');
      } else {
        setError(err.message || "Erreur d'authentification.");
      }
    }
  };

  const handleCheckEmailVerified = async () => {
    setError('');
    setAuthInfoMessage('');
    if (!auth.currentUser) return;
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setNeedsEmailVerification(false);
      } else {
        setError("⏳ Ton adresse n'est pas encore validée. Clique sur le lien dans ton e-mail (pense aux spams) puis réessaie.");
      }
    } catch {
      setError('Erreur lors de la vérification. Réessaie dans un instant.');
    }
  };

  const handleResendVerificationEmail = async () => {
    setError('');
    setAuthInfoMessage('');
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser, {
        url: window.location.origin
      });
      setAuthInfoMessage('✅ Nouvel e-mail de confirmation envoyé ! Vérifie ta boîte de réception et tes spams.');
    } catch (err) {
      if (err.code === 'auth/too-many-requests') {
        setError('Trop de tentatives. Attends une minute avant de renvoyer un e-mail.');
      } else {
        setError("Impossible de renvoyer l'e-mail pour le moment.");
      }
    }
  };

  const handleForgotPasswordSubmit = async e => {
    e.preventDefault();
    setError('');
    setAuthInfoMessage('');
    if (!email.trim()) {
      setError('Renseigne ton adresse e-mail.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim(), {
        url: window.location.origin
      });
      setAuthInfoMessage(`✅ Lien de réinitialisation envoyé à ${email.trim()} ! Vérifie ta boîte mail (et tes spams).`);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        setError('Aucun compte ne correspond à cette adresse e-mail.');
      } else {
        setError("Erreur lors de l'envoi de l'e-mail de réinitialisation.");
      }
    }
  };

  const handleConfirmNewPassword = async e => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('❌ Les deux mots de passe ne sont pas identiques.');
      return;
    }
    try {
      await confirmPasswordReset(auth, resetOobCode, newPassword);
      if (auth.currentUser) {
        await handleLogout();
      }
      setResetOobCode(null);
      setNewPassword('');
      setConfirmNewPassword('');
      if (resetTargetEmail) setEmail(resetTargetEmail);
      setIsLoginMode(true);
      setIsForgotPasswordMode(false);
      setAuthInfoMessage('✅ Mot de passe modifié avec succès ! Tu peux maintenant te connecter.');
    } catch {
      setError('❌ Le lien a expiré ou est invalide. Refais une demande de réinitialisation.');
    }
  };

  const handleCancelResetPassword = () => {
    setResetOobCode(null);
    setNewPassword('');
    setConfirmNewPassword('');
    setError('');
  };

  const handleGoogle = async () => {
    setError('');
    setAuthInfoMessage('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      setError(err.message || 'Erreur avec Google.');
    }
  };

  const handleLogout = async () => {
    const uid = auth.currentUser?.uid;
    const savedToken = localStorage.getItem('volleyCoachFcmToken');

    if (uid && savedToken) {
      try {
        await updateDoc(doc(db, 'utilisateurs', uid), { fcmTokens: arrayRemove(savedToken) });
      } catch (err) {
        console.warn('Impossible de retirer le token FCM à la déconnexion :', err);
      }
    }
    localStorage.removeItem('volleyCoachFcmToken');

    setPassword('');
    setError('');
    setAuthInfoMessage('');
    setIsForgotPasswordMode(false);
    return signOut(auth);
  };

  return {
    user,
    authReady,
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
    needsEmailVerification,
    setNeedsEmailVerification,
    resetOobCode,
    resetTargetEmail,
    newPassword,
    setNewPassword,
    confirmNewPassword,
    setConfirmNewPassword,
    handleAuth,
    handleCheckEmailVerified,
    handleResendVerificationEmail,
    handleForgotPasswordSubmit,
    handleConfirmNewPassword,
    handleCancelResetPassword,
    handleGoogle,
    handleLogout
  };
}
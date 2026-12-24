import { useState, useEffect, useCallback } from 'react';
import { deleteUser } from 'firebase/auth';
import {
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
  updateDoc,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { auth, db, getNotificationToken } from '../firebase';
import { DEFAULT_POSTE } from '../constants/volley';

export function useProfileAndNotifs({ user, authReady, setNeedsEmailVerification }) {
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [poste, setPoste] = useState(DEFAULT_POSTE);
  const [photoUrl, setPhotoUrl] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [messageProfil, setMessageProfil] = useState('');

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [loadedUid, setLoadedUid] = useState(null);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);

  const [fcmTokens, setFcmTokens] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifMessage, setNotifMessage] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const retryLoadProfile = useCallback(() => {
    setProfileError('');
    setReloadTick(t => t + 1);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const syncUserProfile = async () => {
      await Promise.resolve();
      if (cancelled) return;

      if (!user) {
        setNom('');
        setPrenom('');
        setPoste(DEFAULT_POSTE);
        setPhotoUrl('');
        setFcmTokens([]);
        setIsEditingProfile(false);
        setMessageProfil('');
        setNotifMessage('');
        setProfileError('');
        setNeedsEmailVerification(false);
        setNeedsProfileSetup(false);
        setLoadedUid(null);
        setProfileLoading(false);
        return;
      }

      setProfileLoading(true);
      setProfileError('');
      try {
        const docSnap = await getDoc(doc(db, 'utilisateurs', user.uid));
        if (cancelled) return;

        const data = docSnap.exists() ? docSnap.data() : {};
        const hasCompletedProfile = docSnap.exists() && Boolean(data.prenom?.trim() && data.nom?.trim());
        const isPasswordProvider = user.providerData.some(p => p.providerId === 'password');
        const isVerified = auth.currentUser?.emailVerified ?? user.emailVerified;

        setFcmTokens(Array.isArray(data.fcmTokens) ? data.fcmTokens : []);
        setNeedsEmailVerification(!hasCompletedProfile && isPasswordProvider && !isVerified);

        if (hasCompletedProfile) {
          setNom(data.nom);
          setPrenom(data.prenom);
          setPoste(data.poste || DEFAULT_POSTE);
          setPhotoUrl(data.photoURL || user.photoURL || '');
          setNeedsProfileSetup(false);
        } else {
          const parts = (user.displayName || '').trim().split(' ');
          setPrenom(data.prenom || parts[0] || '');
          setNom(data.nom || parts.slice(1).join(' ') || '');
          setPoste(data.poste || DEFAULT_POSTE);
          setPhotoUrl(data.photoURL || user.photoURL || '');
          setNeedsProfileSetup(true);
        }
        // On ne valide loadedUid QUE si la lecture a réussi
        setLoadedUid(user.uid);
      } catch (err) {
        console.error('Erreur chargement profil :', err);
        if (!cancelled) {
          setProfileError('Impossible de charger ton profil. Vérifie ta connexion puis réessaie.');
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    void syncUserProfile();
    return () => {
      cancelled = true;
    };
  }, [user, authReady, setNeedsEmailVerification, reloadTick]);

  const handleCompleteInitialProfile = async e => {
    e.preventDefault();
    if (!user) return;
    const cleanPrenom = prenom.trim();
    const cleanNom = nom.trim();
    if (!cleanPrenom || !cleanNom) {
        alert('Le prénom et le nom sont obligatoires.');
        return;
    }
    try {
        await setDoc(
        doc(db, 'utilisateurs', user.uid),
        {
            prenom: cleanPrenom,
            nom: cleanNom,
            poste: poste || DEFAULT_POSTE,
            email: user.email,
            photoURL: photoUrl || user.photoURL || ''
        },
        { merge: true }
        );
        setPrenom(cleanPrenom);
        setNom(cleanNom);
        setNeedsProfileSetup(false);
    } catch (err) {
        console.error('Erreur finalisation profil :', err);
        alert("Impossible d'enregistrer ton profil. Vérifie ta connexion et réessaie.");
    }
  };

  const handleSaveProfile = async e => {
    e.preventDefault();
    const cleanPrenom = prenom.trim();
    const cleanNom = nom.trim();
    if (!cleanPrenom || !cleanNom) {
      setMessageProfil('⚠️ Le prénom et le nom sont obligatoires.');
      setTimeout(() => setMessageProfil(''), 4000);
      return;
    }
    try {
      await setDoc(
        doc(db, 'utilisateurs', user.uid),
        { nom: cleanNom, prenom: cleanPrenom, poste, email: user.email, photoURL: photoUrl },
        { merge: true }
      );
      setPrenom(cleanPrenom);
      setNom(cleanNom);
      setMessageProfil('✅ Profil mis à jour !');
      setIsEditingProfile(false);
      setTimeout(() => setMessageProfil(''), 3000);
    } catch (err) {
      console.error('Erreur mise à jour profil :', err);
      setMessageProfil('❌ Impossible de sauvegarder le profil (image trop lourde ou erreur réseau).');
      setTimeout(() => setMessageProfil(''), 4000);
    }
  };

  const handlePhotoUpload = e => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMessageProfil('⚠️ Choisis un fichier image valide (JPG, PNG, WebP...).');
      setTimeout(() => setMessageProfil(''), 4000);
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessageProfil('⚠️ Image trop lourde (max 5 Mo). Choisis une photo plus légère.');
      setTimeout(() => setMessageProfil(''), 4000);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = loadEvent => {
      const img = new Image();
      img.onload = () => {
        const MAX_SIZE = 256;
        let { width, height } = img;
        if (width > height && width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        setPhotoUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => {
        setMessageProfil('⚠️ Impossible de lire cette image.');
        setTimeout(() => setMessageProfil(''), 4000);
      };
      img.src = loadEvent.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleEnableNotifications = async () => {
    if (!user) return;
    setNotifLoading(true);
    setNotifMessage('');
    try {
      const result = await getNotificationToken();
      if (result.error) {
        setNotifMessage(result.error);
      } else {
        await setDoc(doc(db, 'utilisateurs', user.uid), { fcmTokens: arrayUnion(result.token) }, { merge: true });
        localStorage.setItem('volleyCoachFcmToken', result.token);
        setFcmTokens(prev => (prev.includes(result.token) ? prev : [...prev, result.token]));
        setNotifMessage('✅ Notifications activées sur cet appareil !');
      }
    } catch (err) {
      console.error('Erreur activation notifications :', err);
      setNotifMessage('❌ Impossible d’activer les notifications pour le moment.');
    } finally {
      setNotifLoading(false);
    }
  };

  const handleDisableNotifications = async () => {
    if (!user) return;
    setNotifLoading(true);
    setNotifMessage('');
    try {
      const savedToken = localStorage.getItem('volleyCoachFcmToken');
      if (savedToken) {
        await updateDoc(doc(db, 'utilisateurs', user.uid), { fcmTokens: arrayRemove(savedToken) });
        localStorage.removeItem('volleyCoachFcmToken');
        setFcmTokens(prev => prev.filter(t => t !== savedToken));
      }
      setNotifMessage('🔕 Notifications désactivées sur cet appareil.');
    } catch (err) {
      console.error('Erreur désactivation notifications :', err);
      setNotifMessage('❌ Erreur lors de la désactivation.');
    } finally {
      setNotifLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return { success: false, error: 'Utilisateur non connecté.' };

    // Vérifie la fraîcheur de connexion (< 4 min) AVANT d'effacer la base
    const lastSignInMs = currentUser.metadata?.lastSignInTime
      ? new Date(currentUser.metadata.lastSignInTime).getTime()
      : 0;
    if (!lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000) {
      return {
        success: false,
        error: 'Par mesure de sécurité, déconnecte-toi puis reconnecte-toi avant de relancer la suppression définitive.'
      };
    }

    const uid = currentUser.uid;
    try {
      // 'bannissements' est volontairement conservé pour éviter de contourner une suspension
      const collectionsToClear = [
        ['membres', 'utilisateurId'],
        ['presences', 'utilisateurId'],
        ['compositions', 'createurId'],
        ['demandes_adhesion', 'utilisateurId']
      ];
      for (const [colName, field] of collectionsToClear) {
        const snap = await getDocs(query(collection(db, colName), where(field, '==', uid)));
        await Promise.all(snap.docs.map(d => deleteDoc(doc(db, colName, d.id))));
      }
      await deleteDoc(doc(db, 'utilisateurs', uid));
      localStorage.removeItem('volleyCoachFcmToken');
      await deleteUser(currentUser);
      return { success: true };
    } catch (err) {
      console.error('Erreur lors de la suppression du compte :', err);
      if (err.code === 'auth/requires-recent-login') {
        return {
          success: false,
          error: 'Par mesure de sécurité, déconnecte-toi puis reconnecte-toi avant de relancer la suppression définitive.'
        };
      }
      return { success: false, error: 'Une erreur est survenue lors de la suppression du compte.' };
    }
  };

  const savedToken = typeof window !== 'undefined' ? localStorage.getItem('volleyCoachFcmToken') : null;
  const isNotifActive = Boolean(
    savedToken &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted' &&
      fcmTokens.includes(savedToken)
  );

  return {
    nom,
    setNom,
    prenom,
    setPrenom,
    poste,
    setPoste,
    photoUrl,
    setPhotoUrl,
    isEditingProfile,
    setIsEditingProfile,
    messageProfil,
    profileLoading,
    loadedUid,
    needsProfileSetup,
    notifLoading,
    notifMessage,
    handleCompleteInitialProfile,
    handleSaveProfile,
    handlePhotoUpload,
    handleEnableNotifications,
    handleDisableNotifications,
    handleDeleteAccount,
    profileError,
    retryLoadProfile,
    isNotifActive
  };
}
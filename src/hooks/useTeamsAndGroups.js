import { useState, useEffect, useCallback } from 'react';
import {
  doc,
  setDoc,
  getDoc,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  deleteDoc,
  updateDoc,
  arrayRemove
} from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_POSTE, DEFAULT_STATS } from '../constants/volley';

export function useTeamsAndGroups({
  user,
  authReady,
  profileLoading,
  loadedUid,
  needsEmailVerification,
  needsProfileSetup,
  prenom,
  nom,
  poste,
  setPoste,
  photoUrl,
  currentView,
  setCurrentView,
  setActiveTab
}) {
  const [mesStructures, setMesStructures] = useState([]);
  const [mesEquipes, setMesEquipes] = useState([]);
  const [groupsLoadedUid, setGroupsLoadedUid] = useState(null);
  const [nomStructure, setNomStructure] = useState('');
  const [messageCreation, setMessageCreation] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

  const [selectedStructure, setSelectedStructure] = useState(null);
  const [equipesStructure, setEquipesStructure] = useState([]);
  const [selectedEquipe, setSelectedEquipe] = useState(null);
  const [membresEquipe, setMembresEquipe] = useState([]);
  const [bannisEquipe, setBannisEquipe] = useState([]);
  const [codeInvitation, setCodeInvitation] = useState('');
  const [messageRejoindre, setMessageRejoindre] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState('structure');
  const [nomNouvelleEquipe, setNomNouvelleEquipe] = useState('');
  const [selectedStructureIdForNewTeam, setSelectedStructureIdForNewTeam] = useState('');

  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [onboardingStats, setOnboardingStats] = useState({
    poste1: DEFAULT_POSTE,
    poste2: 'Polyvalent',
    ...DEFAULT_STATS
  });

  const [pendingJoinEquipe, setPendingJoinEquipe] = useState(null);
  const [demandesEquipe, setDemandesEquipe] = useState([]);

  const [openMenuId, setOpenMenuId] = useState(null);
  const [showCoachStatsModal, setShowCoachStatsModal] = useState(false);
  const [editingMembre, setEditingMembre] = useState(null);
  const [coachStats, setCoachStats] = useState({
    posteEquipe: DEFAULT_POSTE,
    ...DEFAULT_STATS
  });

  const fetchMesDonnees = useCallback(async uid => {
    try {
      const qMembres = query(collection(db, 'membres'), where('utilisateurId', '==', uid));
      const querySnapshot = await getDocs(qMembres);
      const structuresTemp = [];
      const equipesTemp = [];

      for (const docMembre of querySnapshot.docs) {
        const lien = docMembre.data();
        const isCoach = lien.isCoach ?? lien.role === 'coach';
        const isJoueur = lien.isJoueur ?? lien.role === 'joueur';

        if (lien.type === 'structure') {
          const snap = await getDoc(doc(db, 'structures', lien.cibleId));
          if (snap.exists()) structuresTemp.push({ id: snap.id, isCoach, isJoueur, ...snap.data() });
        } else if (lien.type === 'equipe') {
          const snap = await getDoc(doc(db, 'equipes', lien.cibleId));
          if (snap.exists()) equipesTemp.push({ id: snap.id, isCoach, isJoueur, ...snap.data() });
        }
      }
      setMesStructures(structuresTemp);
      setMesEquipes(equipesTemp);
    } catch (err) {
      console.error(err);
    }
  }, []);

    // Nettoie la fiche équipe/structure dès qu'on revient en arrière ou sur l'onglet Accueil
  useEffect(() => {
    if (currentView !== 'main' && currentView !== 'detail_structure') return;
    let cancelled = false;

    const resetSelection = async () => {
      await Promise.resolve();
      if (cancelled) return;

      if (currentView === 'main') {
        setSelectedEquipe(null);
        setSelectedStructure(null);
        setEquipesStructure([]);
        setMembresEquipe([]);
        setBannisEquipe([]);
        setDemandesEquipe([]);
      } else if (currentView === 'detail_structure') {
        setSelectedEquipe(null);
        setMembresEquipe([]);
        setBannisEquipe([]);
        setDemandesEquipe([]);
      }
    };

    void resetSelection();
    return () => {
      cancelled = true;
    };
  }, [currentView]);

  // Charge les structures/équipes dès que le profil est prêt, ou réinitialise à la déconnexion
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const syncGroups = async () => {
        await Promise.resolve();
        if (cancelled) return;

        if (!user) {
        setMesStructures([]);
        setMesEquipes([]);
        setGroupsLoadedUid(null);
        setNomStructure('');
        setMessageCreation('');
        setSelectedStructure(null);
        setEquipesStructure([]);
        setSelectedEquipe(null);
        setMembresEquipe([]);
        setBannisEquipe([]);
        setCodeInvitation('');
        setMessageRejoindre('');
        setShowCreateModal(false);
        setNomNouvelleEquipe('');
        setSelectedStructureIdForNewTeam('');
        setShowOnboardingModal(false);
        setPendingJoinEquipe(null);
        setDemandesEquipe([]);
        setOpenMenuId(null);
        setShowCoachStatsModal(false);
        setEditingMembre(null);
        setActiveTab('accueil');
        setCurrentView('main');
        return;
        }

        if (profileLoading || loadedUid !== user.uid) return;

        try {
        await fetchMesDonnees(user.uid);
        } finally {
        if (!cancelled) setGroupsLoadedUid(user.uid);
        }
    };

    void syncGroups();
    return () => {
        cancelled = true;
    };
    }, [user, authReady, profileLoading, loadedUid, setActiveTab, setCurrentView, fetchMesDonnees]);
  
    const startJoinEquipeProcess = useCallback(
    async rawEquipeId => {
      setMessageRejoindre('');
      try {
        const codeNettoye = rawEquipeId.trim();
        if (!codeNettoye) return;

        const eqSnap = await getDoc(doc(db, 'equipes', codeNettoye));
        if (!eqSnap.exists()) {
          setMessageRejoindre("❌ Code ou lien d'invitation invalide.");
          return;
        }

        // Requêtes ciblées : évite de télécharger tous les bannis de l'équipe
        const banDocs = [];
        const snapBanUid = await getDocs(
          query(
            collection(db, 'bannissements'),
            where('equipeId', '==', codeNettoye),
            where('utilisateurId', '==', user.uid)
          )
        );
        snapBanUid.docs.forEach(d => banDocs.push(d.data()));

        if (user.email) {
          const snapBanEmail = await getDocs(
            query(
              collection(db, 'bannissements'),
              where('equipeId', '==', codeNettoye),
              where('email', '==', user.email.toLowerCase())
            )
          );
          snapBanEmail.docs.forEach(d => banDocs.push(d.data()));
        }

        const maintenant = new Date();
        const banActif = banDocs.find(b => new Date(b.dateFin) > maintenant);
        if (banActif) {
          const dateFinFr = new Date(banActif.dateFin).toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          });
          setMessageRejoindre(`⛔ Accès refusé : tu es suspendu de cette équipe jusqu'au ${dateFinFr}.`);
          return;
        }

      const qExist = query(
        collection(db, 'membres'),
        where('cibleId', '==', codeNettoye),
        where('utilisateurId', '==', user.uid)
      );
      if (!(await getDocs(qExist)).empty) {
        setMessageRejoindre('ℹ️ Tu fais déjà partie de cette équipe.');
        return;
      }

      const qDemandeExist = query(
        collection(db, 'demandes_adhesion'),
        where('equipeId', '==', codeNettoye),
        where('utilisateurId', '==', user.uid)
      );
      if (!(await getDocs(qDemandeExist)).empty) {
        setMessageRejoindre('⏳ Ta demande pour rejoindre cette équipe est déjà en attente de validation par le coach.');
        return;
      }

      const eqData = eqSnap.data();
      setPendingJoinEquipe({
        id: eqSnap.id,
        nom: eqData.nom,
        accesControle: Boolean(eqData.accesControle),
        isSelfCoachJoin: false
      });
      setOnboardingStats({
        poste1: poste || 'Polyvalent',
        poste2: 'Polyvalent',
        ...DEFAULT_STATS
      });
      setShowOnboardingModal(true);
      setCodeInvitation('');
    } catch (err) {
        console.error(err);
        setMessageRejoindre("❌ Erreur lors de la tentative de connexion à l'équipe.");
      }
    },
    [user, poste]
  );

  // Déclenche l'inscription via lien (?join=...) dès que compte, e-mail et profil sont prêts
  useEffect(() => {
    if (!user || profileLoading || loadedUid !== user.uid || needsEmailVerification || needsProfileSetup) {
        return;
    }
    const pendingInviteId = localStorage.getItem('pendingInviteEquipeId');
    if (!pendingInviteId) return;

    let cancelled = false;
    queueMicrotask(() => {
        if (cancelled) return;
        localStorage.removeItem('pendingInviteEquipeId');
        void startJoinEquipeProcess(pendingInviteId);
    });

    return () => {
        cancelled = true;
    };
    }, [user, profileLoading, loadedUid, needsEmailVerification, needsProfileSetup, startJoinEquipeProcess]);

  const handleCreateStructure = async e => {
    e.preventDefault();
    if (isCreatingGroup) return;
    const cleanNom = nomStructure.trim();
    if (!cleanNom) {
      setMessageCreation('❌ Le nom de la structure ne peut pas être vide.');
      return;
    }
    setIsCreatingGroup(true);
    setMessageCreation('');
    try {
      const structRef = await addDoc(collection(db, 'structures'), {
        nom: cleanNom,
        createurId: user.uid,
        dateCreation: new Date()
      });
      await addDoc(collection(db, 'membres'), {
        utilisateurId: user.uid,
        cibleId: structRef.id,
        type: 'structure',
        isCoach: true,
        isJoueur: false
      });
      setMessageCreation('✅ Structure créée !');
      setTimeout(() => {
        setMessageCreation('');
        setNomStructure('');
        setShowCreateModal(false);
        setCurrentView('main');
        setIsCreatingGroup(false);
        fetchMesDonnees(user.uid);
      }, 1500);
    } catch (err) {
      console.error(err);
      setMessageCreation('❌ Erreur lors de la création.');
      setIsCreatingGroup(false);
    }
  };

  const handleCreateEquipe = async e => {
    e.preventDefault();
    if (isCreatingGroup) return;
    const cleanNom = nomNouvelleEquipe.trim();
    if (!cleanNom) {
      setMessageCreation("❌ Le nom de l'équipe ne peut pas être vide.");
      return;
    }
    if (!selectedStructureIdForNewTeam) {
      alert('Veuillez sélectionner une structure parente.');
      return;
    }
    const struct = mesStructures.find(s => s.id === selectedStructureIdForNewTeam);
    if (!struct) {
      setMessageCreation('❌ Structure parente introuvable.');
      return;
    }
    setIsCreatingGroup(true);
    setMessageCreation('');
    try {
      const eqRef = await addDoc(collection(db, 'equipes'), {
        nom: cleanNom,
        structureId: struct.id,
        nomStructure: struct.nom,
        createurId: user.uid,
        dateCreation: new Date()
      });
      await addDoc(collection(db, 'membres'), {
        utilisateurId: user.uid,
        cibleId: eqRef.id,
        type: 'equipe',
        isCoach: true,
        isJoueur: false
      });
      setMessageCreation('✅ Équipe créée !');
      setTimeout(() => {
        setMessageCreation('');
        setNomNouvelleEquipe('');
        setShowCreateModal(false);
        setIsCreatingGroup(false);
        fetchMesDonnees(user.uid);
        if (currentView === 'detail_structure' && selectedStructure?.id === struct.id) handleOpenStructure(struct);
      }, 1500);
    } catch (err) {
      console.error(err);
      setMessageCreation("❌ Erreur lors de la création de l'équipe.");
      setIsCreatingGroup(false);
    }
  };

  const handleOpenStructure = async struct => {
    setOpenMenuId(null);
    if (selectedStructure?.id !== struct.id) setEquipesStructure([]);
    setSelectedStructure(struct);
    setSelectedEquipe(null);
    setMembresEquipe([]);
    setBannisEquipe([]);
    setDemandesEquipe([]);
    setCurrentView('detail_structure');
    try {
      const qEquipes = query(collection(db, 'equipes'), where('structureId', '==', struct.id));
      const snap = await getDocs(qEquipes);
      setEquipesStructure(snap.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() })));
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEquipe = async equipe => {
    if (selectedEquipe?.id !== equipe.id) {
        setMembresEquipe([]);
        setBannisEquipe([]);
        setDemandesEquipe([]);
    }
    setSelectedEquipe(equipe);
    setCurrentView('detail_equipe');
    setOpenMenuId(null);
    try {
      const qMembres = query(collection(db, 'membres'), where('cibleId', '==', equipe.id), where('type', '==', 'equipe'));
      const snap = await getDocs(qMembres);
      const membresTemp = [];
      for (const d of snap.docs) {
        const lien = d.data();
        const userSnap = await getDoc(doc(db, 'utilisateurs', lien.utilisateurId));
        const isCoach = lien.isCoach ?? lien.role === 'coach';
        const isJoueur = lien.isJoueur ?? lien.role === 'joueur';
        if (userSnap.exists()) {
          const userData = userSnap.data();
          const posteOriginal = lien.poste1 || userData.poste || 'Polyvalent';
          membresTemp.push({
            ...userData,
            id: userSnap.id,
            membreDocId: d.id,
            isCoach,
            isJoueur,
            email: userData.email,
            posteOriginal,
            coachPoste: lien.coachPoste || null,
            posteEquipe: lien.coachPoste || posteOriginal,
            stats: lien.stats || null,
            coachStats: lien.coachStats || null,
            coachUpdatedBy: lien.coachUpdatedBy || null,
            coachUpdatedAt: lien.coachUpdatedAt || null
          });
        } else {
          membresTemp.push({
            id: lien.utilisateurId,
            membreDocId: d.id,
            isCoach,
            isJoueur,
            prenom: 'Nouveau',
            nom: 'Joueur',
            posteEquipe: 'Inconnu'
          });
        }
      }
      setMembresEquipe(membresTemp);

      // Après setMembresEquipe(membresTemp);
      const parentStruct = mesStructures.find(s => s.id === equipe.structureId);
      const monLien = membresTemp.find(m => m.id === user.uid);
      const isCoachOfEquipe = Boolean(monLien?.isCoach || parentStruct?.isCoach);

      if (isCoachOfEquipe) {
        const qBans = query(collection(db, 'bannissements'), where('equipeId', '==', equipe.id));
        const snapBans = await getDocs(qBans);
        const maintenant = new Date();
        const bannisActifs = [];
        for (const bDoc of snapBans.docs) {
          const bData = bDoc.data();
          if (new Date(bData.dateFin) > maintenant) {
            bannisActifs.push({ id: bDoc.id, ...bData });
          } else {
            await deleteDoc(doc(db, 'bannissements', bDoc.id));
          }
        }
        setBannisEquipe(bannisActifs);

        const qDemandes = query(collection(db, 'demandes_adhesion'), where('equipeId', '==', equipe.id));
        const snapDemandes = await getDocs(qDemandes);
        setDemandesEquipe(
          snapDemandes.docs
            .map(docD => ({ id: docD.id, ...docD.data() }))
            .sort((a, b) => new Date(a.dateDemande) - new Date(b.dateDemande))
        );
      } else {
        setBannisEquipe([]);
        setDemandesEquipe([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleJoinEquipe = async e => {
    e.preventDefault();
    await startJoinEquipeProcess(codeInvitation);
  };

  const handleSaveOnboarding = async e => {
    e.preventDefault();
    try {
      const statsObjet = {
        attaque: onboardingStats.attaque,
        reception: onboardingStats.reception,
        passe: onboardingStats.passe,
        bloc: onboardingStats.bloc,
        defense: onboardingStats.defense,
        service: onboardingStats.service
      };

      const isPendingRequest = Boolean(pendingJoinEquipe?.accesControle && !pendingJoinEquipe?.isSelfCoachJoin);

      if (pendingJoinEquipe?.isSelfCoachJoin) {
        if (pendingJoinEquipe.membreDocId) {
          await setDoc(
            doc(db, 'membres', pendingJoinEquipe.membreDocId),
            { isJoueur: true, poste1: onboardingStats.poste1, poste2: onboardingStats.poste2, stats: statsObjet },
            { merge: true }
          );
        } else {
          // Cas d'un coach de la structure parente sans document membres équipe
          await addDoc(collection(db, 'membres'), {
            utilisateurId: user.uid,
            cibleId: pendingJoinEquipe.id,
            type: 'equipe',
            isCoach: true,
            isJoueur: true,
            poste1: onboardingStats.poste1,
            poste2: onboardingStats.poste2,
            stats: statsObjet
          });
        }
      } else if (isPendingRequest) {
        await addDoc(collection(db, 'demandes_adhesion'), {
          equipeId: pendingJoinEquipe.id,
          equipeNom: pendingJoinEquipe.nom,
          utilisateurId: user.uid,
          prenom: prenom || 'Joueur',
          nom: nom || '',
          email: user.email || '',
          photoURL: photoUrl || '',
          poste1: onboardingStats.poste1,
          poste2: onboardingStats.poste2,
          stats: statsObjet,
          dateDemande: new Date().toISOString()
        });
        setMessageRejoindre(`⏳ Demande envoyée ! Le coach de "${pendingJoinEquipe.nom}" doit valider ton entrée.`);
      } else if (pendingJoinEquipe?.id) {
        await addDoc(collection(db, 'membres'), {
          utilisateurId: user.uid,
          cibleId: pendingJoinEquipe.id,
          type: 'equipe',
          isCoach: false,
          isJoueur: true,
          poste1: onboardingStats.poste1,
          poste2: onboardingStats.poste2,
          stats: statsObjet
        });
        setMessageRejoindre(`✅ Tu as rejoint l'équipe "${pendingJoinEquipe.nom}" !`);
      }

      if (!isPendingRequest) {
        await setDoc(
          doc(db, 'utilisateurs', user.uid),
          { email: user.email, nom: nom || '', prenom: prenom || '', poste: onboardingStats.poste1 },
          { merge: true }
        );
        setPoste(onboardingStats.poste1);
      }

      const wasSelfCoachJoin = Boolean(pendingJoinEquipe?.isSelfCoachJoin);
      setShowOnboardingModal(false);
      setPendingJoinEquipe(null);
      await fetchMesDonnees(user.uid);
      if (wasSelfCoachJoin && selectedEquipe) await handleOpenEquipe(selectedEquipe);
    } catch (err) {
      console.error('Erreur enregistrement profil sportif :', err);
      alert("Impossible d'enregistrer ton profil sportif. Réessaie.");
    }
  };

  const handleToggleEquipeAccess = async () => {
    if (!selectedEquipe) return;
    const nouveauMode = !selectedEquipe.accesControle;
    try {
      await updateDoc(doc(db, 'equipes', selectedEquipe.id), { accesControle: nouveauMode });
      setSelectedEquipe(prev => ({ ...prev, accesControle: nouveauMode }));
      await fetchMesDonnees(user.uid);
    } catch (err) {
      console.error("Erreur changement mode d'accès :", err);
      alert("Impossible de modifier le mode d'accès.");
    }
  };

  const handleAcceptDemande = async demande => {
    try {
      const qExist = query(
        collection(db, 'membres'),
        where('cibleId', '==', demande.equipeId),
        where('utilisateurId', '==', demande.utilisateurId)
      );
      if ((await getDocs(qExist)).empty) {
        await addDoc(collection(db, 'membres'), {
          utilisateurId: demande.utilisateurId,
          cibleId: demande.equipeId,
          type: 'equipe',
          isCoach: false,
          isJoueur: true,
          poste1: demande.poste1 || 'Polyvalent',
          poste2: demande.poste2 || 'Polyvalent',
          stats: demande.stats || { ...DEFAULT_STATS }
        });
      }
      await deleteDoc(doc(db, 'demandes_adhesion', demande.id));
      await handleOpenEquipe(selectedEquipe);
    } catch (err) {
      console.error('Erreur acceptation demande :', err);
      alert("Impossible d'accepter cette demande.");
    }
  };

  const handleRejectDemande = async demandeId => {
    if (window.confirm("Refuser cette demande d'adhésion ?")) {
      try {
        await deleteDoc(doc(db, 'demandes_adhesion', demandeId));
        await handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error('Erreur refus demande :', err);
        alert("Impossible de refuser cette demande.");
      }
    }
  };

  const handlePromote = async (membre, mode) => {
    if (window.confirm(`Sûr de vouloir passer ${membre.prenom} en rôle "${mode}" ?`)) {
      try {
        await updateDoc(doc(db, 'membres', membre.membreDocId), {
          isCoach: true,
          isJoueur: mode === 'Coach + Joueur'
        });
        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        await handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error(err);
        alert('Impossible de modifier le rôle.');
      }
    }
  };

  const handleDemoteCoach = async membre => {
    if (!selectedEquipe || membre.id === user.uid || membre.id === selectedEquipe.createurId) return;
    const msg = membre.isJoueur
      ? `Retirer le rôle coach à ${membre.prenom} ? Il restera joueur de l'équipe.`
      : `Retirer ${membre.prenom} du staff de l'équipe ?`;
    if (window.confirm(msg)) {
      try {
        if (membre.isJoueur) {
          await updateDoc(doc(db, 'membres', membre.membreDocId), { isCoach: false });
        } else {
          await deleteDoc(doc(db, 'membres', membre.membreDocId));
        }
        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        await handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error('Erreur retrait coach :', err);
        alert('Impossible de modifier le rôle de ce coach.');
      }
    }
  };

  const handleRemove = async membre => {
    if (membre.isCoach || membre.id === user.uid) return;
    if (window.confirm(`Sûr de vouloir retirer ${membre.prenom} de l'équipe ?`)) {
      try {
        await deleteDoc(doc(db, 'membres', membre.membreDocId));
        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        await handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error('Erreur retrait membre :', err);
        alert('Impossible de retirer ce membre.');
      }
    }
  };

  const handleBan = async (membre, jours = 7) => {
    if (membre.isCoach || membre.id === user.uid) return;
    if (
      window.confirm(
        `Bannir ${membre.prenom} ${membre.nom} (${membre.email || 'sans e-mail'}) pendant ${jours} jours ?`
      )
    ) {
      try {
        const dateFin = new Date(Date.now() + jours * 24 * 60 * 60 * 1000).toISOString();
        await addDoc(collection(db, 'bannissements'), {
          equipeId: selectedEquipe.id,
          email: (membre.email || '').toLowerCase(),
          utilisateurId: membre.id,
          prenom: membre.prenom || '',
          nom: membre.nom || '',
          dateFin,
          banniPar: prenom ? `${prenom} ${nom}`.trim() : user.email,
          dateBannissement: new Date().toISOString()
        });
        await deleteDoc(doc(db, 'membres', membre.membreDocId));
        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        await handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error(err);
        alert('Impossible de bannir ce membre.');
      }
    }
  };

  const deleteEquipeCascade = async equipeId => {
    const qMembres = query(collection(db, 'membres'), where('cibleId', '==', equipeId), where('type', '==', 'equipe'));
    const snapMembres = await getDocs(qMembres);
    await Promise.all(snapMembres.docs.map(d => deleteDoc(doc(db, 'membres', d.id))));

    const qBans = query(collection(db, 'bannissements'), where('equipeId', '==', equipeId));
    const snapBans = await getDocs(qBans);
    await Promise.all(snapBans.docs.map(d => deleteDoc(doc(db, 'bannissements', d.id))));

    const qDemandes = query(collection(db, 'demandes_adhesion'), where('equipeId', '==', equipeId));
    const snapDemandes = await getDocs(qDemandes);
    await Promise.all(snapDemandes.docs.map(d => deleteDoc(doc(db, 'demandes_adhesion', d.id))));

    // Nettoie les événements liés (suppression si équipe unique, sinon retrait de l'id)
    const qEvents = query(collection(db, 'evenements'), where('equipeIds', 'array-contains', equipeId));
    const snapEvents = await getDocs(qEvents);
    for (const evDoc of snapEvents.docs) {
      const ids = evDoc.data().equipeIds || [];
      if (ids.length <= 1) {
        const qPres = query(collection(db, 'presences'), where('evenementId', '==', evDoc.id));
        const snapPres = await getDocs(qPres);
        await Promise.all(snapPres.docs.map(p => deleteDoc(doc(db, 'presences', p.id))));
        await deleteDoc(doc(db, 'evenements', evDoc.id));
      } else {
        await updateDoc(doc(db, 'evenements', evDoc.id), { equipeIds: arrayRemove(equipeId) });
      }
    }

    await deleteDoc(doc(db, 'equipes', equipeId));
  };

  const handleClearEquipePlayers = async equipe => {
    if (
      window.confirm(
        `Sûr de vouloir supprimer TOUS les joueurs de l'équipe "${equipe.nom}" ?\n(Les coachs conserveront leur accès à l'équipe.)`
      )
    ) {
      try {
        const qMembres = query(collection(db, 'membres'), where('cibleId', '==', equipe.id), where('type', '==', 'equipe'));
        const snap = await getDocs(qMembres);
        const removedPlayerIds = new Set();

        for (const d of snap.docs) {
          const lien = d.data();
          const isCoach = lien.isCoach ?? lien.role === 'coach';
          const isJoueur = lien.isJoueur ?? lien.role === 'joueur';
          if (isJoueur) {
            removedPlayerIds.add(lien.utilisateurId);
            if (isCoach) await updateDoc(doc(db, 'membres', d.id), { isJoueur: false });
            else await deleteDoc(doc(db, 'membres', d.id));
          }
        }

        // Supprime leurs présences sur les événements liés (sauf s'ils restent joueurs dans une autre équipe de l'événement)
        if (removedPlayerIds.size > 0) {
          const qEvents = query(collection(db, 'evenements'), where('equipeIds', 'array-contains', equipe.id));
          const snapEvents = await getDocs(qEvents);
          for (const evDoc of snapEvents.docs) {
            const otherTeamIds = (evDoc.data().equipeIds || []).filter(id => id !== equipe.id);
            const stillInOtherTeams = new Set();
            for (const oId of otherTeamIds) {
              const snapO = await getDocs(
                query(collection(db, 'membres'), where('cibleId', '==', oId), where('type', '==', 'equipe'))
              );
              snapO.docs.forEach(m => {
                const md = m.data();
                if (md.isJoueur ?? md.role === 'joueur') stillInOtherTeams.add(md.utilisateurId);
              });
            }
            const snapPres = await getDocs(query(collection(db, 'presences'), where('evenementId', '==', evDoc.id)));
            await Promise.all(
              snapPres.docs
                .filter(p => removedPlayerIds.has(p.data().utilisateurId) && !stillInOtherTeams.has(p.data().utilisateurId))
                .map(p => deleteDoc(doc(db, 'presences', p.id)))
            );
          }
        }

        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        if (selectedStructure) await handleOpenStructure(selectedStructure);
        alert(`✅ Tous les joueurs ont été retirés de "${equipe.nom}".`);
      } catch (err) {
        console.error('Erreur suppression des joueurs :', err);
        alert('Impossible de vider les joueurs de cette équipe.');
      }
    }
  };

  const handleDeleteEquipe = async equipe => {
    if (
      window.confirm(
        `⚠️ Supprimer définitivement l'équipe "${equipe.nom}" ?\nMembres, suspensions, demandes et événements liés seront supprimés.`
      )
    ) {
      try {
        await deleteEquipeCascade(equipe.id);
        setOpenMenuId(null);
        await fetchMesDonnees(user.uid);
        if (selectedStructure) await handleOpenStructure(selectedStructure);
      } catch (err) {
        console.error('Erreur suppression équipe :', err);
        alert("Impossible de supprimer l'équipe.");
      }
    }
  };

  const handleRenameStructure = async (structureId, nouveauNom) => {
    const nomPropre = nouveauNom.trim();
    if (!nomPropre) return;
    try {
      await updateDoc(doc(db, 'structures', structureId), { nom: nomPropre });
      if (selectedStructure?.id === structureId) setSelectedStructure(prev => ({ ...prev, nom: nomPropre }));
      const snapEq = await getDocs(query(collection(db, 'equipes'), where('structureId', '==', structureId)));
      await Promise.all(snapEq.docs.map(d => updateDoc(doc(db, 'equipes', d.id), { nomStructure: nomPropre })));
      await fetchMesDonnees(user.uid);
    } catch (err) {
      console.error('Erreur renommage structure :', err);
      alert('Impossible de renommer la structure.');
    }
  };

  const handleDeleteStructure = async struct => {
    if (
      window.confirm(
        `⚠️ Supprimer définitivement la structure "${struct.nom}" et TOUTES ses équipes ?\nCette action est irréversible.`
      )
    ) {
      try {
        const snapEq = await getDocs(query(collection(db, 'equipes'), where('structureId', '==', struct.id)));
        for (const eqDoc of snapEq.docs) {
          await deleteEquipeCascade(eqDoc.id);
        }
        const snapMembres = await getDocs(
          query(collection(db, 'membres'), where('cibleId', '==', struct.id), where('type', '==', 'structure'))
        );
        await Promise.all(snapMembres.docs.map(d => deleteDoc(doc(db, 'membres', d.id))));
        await deleteDoc(doc(db, 'structures', struct.id));
        setCurrentView('main');
        await fetchMesDonnees(user.uid);
      } catch (err) {
        console.error('Erreur suppression structure :', err);
        alert('Impossible de supprimer la structure.');
      }
    }
  };

  

  const handleUnban = async banId => {
    if (window.confirm('Lever la suspension de ce joueur ?')) {
      try {
        await deleteDoc(doc(db, 'bannissements', banId));
        handleOpenEquipe(selectedEquipe);
      } catch (err) {
        console.error(err);
        alert("Impossible de lever la suspension.");
      }
    }
  };

  const handleLeaveEquipe = async () => {
    const monLien = membresEquipe.find(m => m.id === user.uid);
    if (!monLien || !monLien.isJoueur) return;

    if (monLien.isCoach) {
      if (
        window.confirm(
          `Tu es également coach de "${selectedEquipe.nom}". Veux-tu te retirer uniquement de l'effectif joueur (tu conserveras ton accès coach) ?`
        )
      ) {
        try {
          await updateDoc(doc(db, 'membres', monLien.membreDocId), { isJoueur: false });
          await fetchMesDonnees(user.uid);
          await handleOpenEquipe(selectedEquipe);
        } catch (err) {
          console.error(err);
          alert("Impossible de quitter l'équipe.");
        }
      }
    } else if (window.confirm(`Es-tu sûr de vouloir quitter l'équipe "${selectedEquipe.nom}" ?`)) {
      try {
        await deleteDoc(doc(db, 'membres', monLien.membreDocId));
        await fetchMesDonnees(user.uid);
        setSelectedEquipe(null);
        setCurrentView('main');
      } catch (err) {
        console.error(err);
        alert("Impossible de quitter l'équipe.");
      }
    }
  };

  const handleRenameEquipe = async (equipeId, nouveauNom) => {
    const nomPropre = nouveauNom.trim();
    if (!nomPropre) return;
    try {
      await updateDoc(doc(db, 'equipes', equipeId), { nom: nomPropre });
      if (selectedEquipe?.id === equipeId) setSelectedEquipe(prev => ({ ...prev, nom: nomPropre }));
      await fetchMesDonnees(user.uid);
      if (selectedStructure) await handleOpenStructure(selectedStructure);
    } catch (err) {
      console.error('Erreur renommage équipe :', err);
      alert("Impossible de renommer l'équipe.");
    }
  };

  const handleOpenCoachStats = async membre => {
    setOpenMenuId(null);
    try {
      const membreSnap = await getDoc(doc(db, 'membres', membre.membreDocId));
      const lien = membreSnap.exists() ? membreSnap.data() : {};
      const originalStats = lien.stats || membre.stats || null;
      const currentCoachStats = lien.coachStats || membre.coachStats || null;
      const posteOriginal = lien.poste1 || membre.posteOriginal || membre.poste || 'Polyvalent';
      const currentCoachPoste = lien.coachPoste || membre.coachPoste || null;

      setEditingMembre({
        ...membre,
        stats: originalStats,
        coachStats: currentCoachStats,
        posteOriginal,
        coachPoste: currentCoachPoste,
        coachUpdatedBy: lien.coachUpdatedBy || membre.coachUpdatedBy || null,
        coachUpdatedAt: lien.coachUpdatedAt || membre.coachUpdatedAt || null
      });

      const baseStats = currentCoachStats || originalStats || { ...DEFAULT_STATS };
      setCoachStats({ posteEquipe: currentCoachPoste || posteOriginal, ...baseStats });
      setShowCoachStatsModal(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveCoachStats = async e => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'membres', editingMembre.membreDocId), {
        coachPoste: coachStats.posteEquipe,
        coachStats: {
          attaque: coachStats.attaque,
          reception: coachStats.reception,
          passe: coachStats.passe,
          bloc: coachStats.bloc,
          defense: coachStats.defense,
          service: coachStats.service
        },
        coachUpdatedBy: prenom ? `${prenom} ${nom}`.trim() : user.email,
        coachUpdatedAt: new Date().toISOString()
      });
      setShowCoachStatsModal(false);
      handleOpenEquipe(selectedEquipe);
    } catch (err) {
      console.error(err);
      alert("Impossible d'enregistrer les statistiques.");
    }
  };

  const handleCloseOnboardingModal = () => {
    setShowOnboardingModal(false);
    setPendingJoinEquipe(null);
  };

  const handleCloseCoachStatsModal = () => setShowCoachStatsModal(false);
  const handleCloseCreateModal = () => setShowCreateModal(false);

  const isCoachOfAnyTeam = mesEquipes.some(eq => eq.isCoach);
  const visibleSelectedStructure =
    currentView === 'detail_structure' || currentView === 'detail_equipe' ? selectedStructure : null;
  const visibleEquipesStructure =
    currentView === 'detail_structure' || currentView === 'detail_equipe' ? equipesStructure : [];
  const visibleSelectedEquipe = currentView === 'detail_equipe' ? selectedEquipe : null;
  const visibleMembresEquipe = currentView === 'detail_equipe' ? membresEquipe : [];
  const visibleBannisEquipe = currentView === 'detail_equipe' ? bannisEquipe : [];
  const visibleDemandesEquipe = currentView === 'detail_equipe' ? demandesEquipe : [];

  return {
    mesStructures,
    mesEquipes,
    groupsLoadedUid,
    isCoachOfAnyTeam,
    nomStructure,
    setNomStructure,
    messageCreation,
    selectedStructure: visibleSelectedStructure,
    equipesStructure: visibleEquipesStructure,
    selectedEquipe: visibleSelectedEquipe,
    membresEquipe: visibleMembresEquipe,
    bannisEquipe: visibleBannisEquipe,
    codeInvitation,
    setCodeInvitation,
    messageRejoindre,
    showCreateModal,
    setShowCreateModal,
    createType,
    setCreateType,
    nomNouvelleEquipe,
    setNomNouvelleEquipe,
    selectedStructureIdForNewTeam,
    setSelectedStructureIdForNewTeam,
    showOnboardingModal,
    setShowOnboardingModal,
    onboardingStats,
    setOnboardingStats,
    pendingJoinEquipe,
    setPendingJoinEquipe,
    demandesEquipe: visibleDemandesEquipe,
    openMenuId,
    setOpenMenuId,
    showCoachStatsModal,
    editingMembre,
    coachStats,
    setCoachStats,
    handleCreateStructure,
    handleCreateEquipe,
    handleOpenStructure,
    handleOpenEquipe,
    handleJoinEquipe,
    handleSaveOnboarding,
    handleToggleEquipeAccess,
    handleAcceptDemande,
    handleRejectDemande,
    handlePromote,
    handleRemove,
    handleBan,
    handleUnban,
    handleLeaveEquipe,
    handleRenameEquipe,
    handleClearEquipePlayers,
    handleDeleteEquipe,
    handleOpenCoachStats,
    handleSaveCoachStats,
    handleCloseOnboardingModal,
    handleCloseCoachStatsModal,
    handleCloseCreateModal,
    handleRenameStructure,
    handleDeleteStructure,
    handleDemoteCoach,
    isCreatingGroup
  };
}
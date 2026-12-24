import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  doc,
  getDoc,
  collection,
  addDoc,
  query,
  where,
  getDocs,
  deleteDoc,
  updateDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_STATS } from '../constants/volley';
import { chunkArray } from '../utils/helpers';

const DEFAULT_ALGO_CONFIG = { numTeams: 2, playersPerTeam: 6, lockedRoles: {} };

const stripPlayerPhoto = player => {
  if (!player) return null;
  const copy = { ...player };
  delete copy.photoURL;
  return copy;
};

const hydratePlayersPhotos = async (teamsArr, benchArr) => {
  const allPlayers = [...teamsArr.flat(), ...benchArr].filter(Boolean);
  const realIds = [...new Set(allPlayers.map(p => p.id).filter(id => id && id.length >= 10))];
  const photosMap = {};

  await Promise.all(
    realIds.map(async uid => {
      try {
        const snap = await getDoc(doc(db, 'utilisateurs', uid));
        if (snap.exists() && snap.data().photoURL) {
          photosMap[uid] = snap.data().photoURL;
        }
      } catch {
        // Compte supprimé ou inaccessible : on conserve l'avatar par défaut
      }
    })
  );

  const attachPhoto = p => {
    if (!p) return null;
    return photosMap[p.id] ? { ...p, photoURL: photosMap[p.id] } : p;
  };

  return {
    teams: teamsArr.map(t => t.map(attachPhoto)),
    bench: benchArr.map(attachPhoto)
  };
};

export function useCompositions({
  user,
  authReady,
  profileLoading,
  loadedUid,
  groupsLoadedUid,
  needsEmailVerification,
  needsProfileSetup,
  mesEquipes = [],
  mesStructures = [],
  prenom,
  nom,
  presencesGlobales = {},
  setActiveTab
}) {
  const [algoStep, setAlgoStep] = useState(1);
  const [selectedTeamsForAlgo, setSelectedTeamsForAlgo] = useState([]);
  const [algoMode, setAlgoMode] = useState(null);
  const [poolOfPlayers, setPoolOfPlayers] = useState([]);
  const [algoConfig, setAlgoConfig] = useState(DEFAULT_ALGO_CONFIG);
  const [compositionsSauvegardees, setCompositionsSauvegardees] = useState([]);
  const [loadedComposition, setLoadedComposition] = useState(null);

  const fetchCompositions = useCallback(
    async (uid = user?.uid, equipes = mesEquipes, structures = mesStructures) => {
      if (!uid) return;
      try {
        const compositionsById = new Map();

        const ownQuery = query(collection(db, 'compositions'), where('createurId', '==', uid));
        const ownSnap = await getDocs(ownQuery);
        ownSnap.forEach(docSnap => compositionsById.set(docSnap.id, { id: docSnap.id, ...docSnap.data() }));

        const teamIds = [
          ...new Set((equipes || []).filter(equipe => equipe.isCoach).map(equipe => equipe.id).filter(Boolean))
        ];
        if (teamIds.length > 0) {
          const teamChunks = chunkArray(teamIds, 10);
          await Promise.all(
            teamChunks.map(async ids => {
              const teamQuery = query(collection(db, 'compositions'), where('equipeIds', 'array-contains-any', ids));
              const teamSnap = await getDocs(teamQuery);
              teamSnap.forEach(docSnap => compositionsById.set(docSnap.id, { id: docSnap.id, ...docSnap.data() }));
            })
          );
        }

        const structureIds = [
          ...new Set(
            (structures || []).filter(structure => structure.isCoach).map(structure => structure.id).filter(Boolean)
          )
        ];
        if (structureIds.length > 0) {
          const structureChunks = chunkArray(structureIds, 10);
          await Promise.all(
            structureChunks.map(async ids => {
              const structureQuery = query(
                collection(db, 'compositions'),
                where('structureIds', 'array-contains-any', ids)
              );
              const structureSnap = await getDocs(structureQuery);
              structureSnap.forEach(docSnap => compositionsById.set(docSnap.id, { id: docSnap.id, ...docSnap.data() }));
            })
          );
        }

        const compositions = Array.from(compositionsById.values()).sort((a, b) =>
          String(b.dateModification || b.dateCreation || '').localeCompare(String(a.dateModification || a.dateCreation || ''))
        );
        setCompositionsSauvegardees(compositions);
      } catch (err) {
        console.error('Erreur chargement compositions:', err);
      }
    },
    [user?.uid, mesEquipes, mesStructures]
  );

    useEffect(() => {
        if (!authReady) return;
        let cancelled = false;

        const syncCompositions = async () => {
            await Promise.resolve();
            if (cancelled) return;

            if (!user) {
            setCompositionsSauvegardees([]);
            setLoadedComposition(null);
            setSelectedTeamsForAlgo([]);
            setPoolOfPlayers([]);
            setAlgoMode(null);
            setAlgoConfig(DEFAULT_ALGO_CONFIG);
            setAlgoStep(1);
            return;
            }

            if (
            profileLoading ||
            loadedUid !== user.uid ||
            groupsLoadedUid !== user.uid ||
            needsEmailVerification ||
            needsProfileSetup
            ) {
            return;
            }

            await fetchCompositions(user.uid, mesEquipes, mesStructures);
        };

        void syncCompositions();
        return () => {
            cancelled = true;
        };
    }, [
        user,
        authReady,
        profileLoading,
        loadedUid,
        groupsLoadedUid,
        needsEmailVerification,
        needsProfileSetup,
        mesEquipes,
        mesStructures,
        fetchCompositions
        ]);

    const validSelectedTeamsForAlgo = useMemo(() => {
        if (!user || groupsLoadedUid !== user.uid) return selectedTeamsForAlgo;
        const coachIds = new Set(mesEquipes.filter(eq => eq.isCoach).map(eq => eq.id));
        return selectedTeamsForAlgo.filter(id => coachIds.has(id));
    }, [user, groupsLoadedUid, mesEquipes, selectedTeamsForAlgo]);

  const toggleTeamSelection = equipeId => {
    setSelectedTeamsForAlgo(prev => (prev.includes(equipeId) ? prev.filter(id => id !== equipeId) : [...prev, equipeId]));
  };

const handleGoToStep2 = async () => {
    setLoadedComposition(null);
    setAlgoConfig(DEFAULT_ALGO_CONFIG);
    try {
      const allPlayers = [];
      for (const teamId of validSelectedTeamsForAlgo) {
        const qMembres = query(collection(db, 'membres'), where('cibleId', '==', teamId), where('type', '==', 'equipe'));
        const snap = await getDocs(qMembres);
        for (const d of snap.docs) {
          const lien = d.data();
          if (lien.isJoueur ?? lien.role === 'joueur') {
            const userSnap = await getDoc(doc(db, 'utilisateurs', lien.utilisateurId));
            if (userSnap.exists() && !allPlayers.find(p => p.id === userSnap.id)) {
              allPlayers.push({
                id: userSnap.id,
                prenom: userSnap.data().prenom || 'Joueur',
                nom: userSnap.data().nom || '',
                photoURL: userSnap.data().photoURL || '',
                posteEquipe: lien.coachPoste || lien.poste1 || userSnap.data().poste || 'Polyvalent',
                stats: lien.coachStats || lien.stats || { ...DEFAULT_STATS }
              });
            }
          }
        }
      }
      if (allPlayers.length === 0) {
        alert('Aucun joueur dans les équipes sélectionnées. Ajoute des joueurs avant de générer une composition.');
        return;
      }
      setPoolOfPlayers(allPlayers);
      setAlgoStep(2);
    } catch (err) {
      console.error(err);
      alert('Erreur lors du chargement des joueurs.');
    }
  };

  const handleGenerateFromEvent = async event => {
    setAlgoConfig(DEFAULT_ALGO_CONFIG);
    setLoadedComposition(null);
    const presentIds = presencesGlobales[event.id]?.joueursPresents || [];
    if (presentIds.length === 0) return alert('Aucun joueur présent pour générer une équipe.');
    try {
      let allPlayers = [];
      for (const tId of event.equipeIds || []) {
        const qMembres = query(collection(db, 'membres'), where('cibleId', '==', tId), where('type', '==', 'equipe'));
        const snap = await getDocs(qMembres);
        for (const d of snap.docs) {
          const lien = d.data();
          if ((lien.isJoueur ?? lien.role === 'joueur') && presentIds.includes(lien.utilisateurId)) {
            if (!allPlayers.find(p => p.id === lien.utilisateurId)) {
              const userSnap = await getDoc(doc(db, 'utilisateurs', lien.utilisateurId));
              if (userSnap.exists()) {
                allPlayers.push({
                  id: userSnap.id,
                  prenom: userSnap.data().prenom || 'Joueur',
                  nom: userSnap.data().nom || '',
                  photoURL: userSnap.data().photoURL || '',
                  posteEquipe: lien.coachPoste || lien.poste1 || userSnap.data().poste || 'Polyvalent',
                  stats: lien.coachStats || lien.stats || { ...DEFAULT_STATS }
                });
              }
            }
          }
        }
      }
      if (allPlayers.length === 0) {
        alert('Aucun joueur présent trouvé dans les effectifs actuels.');
        return;
      }
      setPoolOfPlayers(allPlayers);
      setSelectedTeamsForAlgo(event.equipeIds || []);
      setAlgoStep(2);
      setActiveTab('generateur');
    } catch (err) {
      console.error(err);
      alert('Erreur lors du chargement des joueurs présents.');
    }
  };

  const handleSelectModeAndConfigure = mode => {
    setLoadedComposition(null);
    setAlgoMode(mode);
    setAlgoStep(3);
  };

  const handleSaveComposition = async ({ titre, mode, config, teams, bench }) => {
    try {
      const serializedTeams = teams.map((teamArr, idx) => ({
        nom: `Équipe ${idx + 1}`,
        joueurs: Array.from(teamArr || [], stripPlayerPhoto)
      }));
      const serializedBench = Array.from(bench || [], stripPlayerPhoto);

      const selectedTeamsObjects = mesEquipes.filter(eq => validSelectedTeamsForAlgo.includes(eq.id));
      const equipeIds =
        selectedTeamsObjects.length > 0
          ? selectedTeamsObjects.map(eq => eq.id)
          : loadedComposition?.equipeIds || [];
      const nomsEquipes =
        selectedTeamsObjects.length > 0 ? selectedTeamsObjects.map(eq => eq.nom) : loadedComposition?.nomsEquipes || [];
      const structureIds = [
        ...new Set(
          selectedTeamsObjects.length > 0
            ? selectedTeamsObjects.map(eq => eq.structureId).filter(Boolean)
            : loadedComposition?.structureIds || []
        )
      ];
      const nomsStructures = [
        ...new Set(
          selectedTeamsObjects.length > 0
            ? selectedTeamsObjects.map(eq => eq.nomStructure).filter(Boolean)
            : loadedComposition?.nomsStructures || []
        )
      ];

      const createurNom = prenom || nom ? `${prenom} ${nom}`.trim() : user.email;
      const dateCreation = new Date().toISOString();
      const cleanTitre = titre.trim() || `Compo ${mode} - ${new Date().toLocaleDateString('fr-FR')}`;

      const docRef = await addDoc(collection(db, 'compositions'), {
        titre: cleanTitre,
        mode,
        config,
        teamsData: serializedTeams,
        bench: serializedBench,
        equipeIds,
        nomsEquipes,
        structureIds,
        nomsStructures,
        createurId: user.uid,
        createurNom,
        dateCreation
      });

      await fetchCompositions(user.uid, mesEquipes, mesStructures);
      const newLoaded = {
        id: docRef.id,
        titre: cleanTitre,
        teams: teams.map(t => Array.from(t || [], p => p ?? null)),
        bench: Array.from(bench || [], p => p ?? null),
        createurId: user.uid,
        createurNom,
        equipeIds,
        nomsEquipes,
        structureIds,
        nomsStructures,
        dateCreation,
        modifieParNom: null,
        dateModification: null
      };
      setLoadedComposition(newLoaded);
      return newLoaded;
    } catch (err) {
      console.error('Erreur sauvegarde composition:', err);
      return null;
    }
  };

  const handleUpdateComposition = async ({ id, titre, mode, config, teams, bench }) => {
    try {
      const serializedTeams = teams.map((teamArr, idx) => ({
        nom: `Équipe ${idx + 1}`,
        joueurs: Array.from(teamArr || [], stripPlayerPhoto)
      }));
      const serializedBench = Array.from(bench || [], stripPlayerPhoto);
      const modifieParNom = prenom || nom ? `${prenom} ${nom}`.trim() : user.email;
      const dateModification = new Date().toISOString();
      const cleanTitre = titre.trim() || loadedComposition?.titre || `Compo ${mode}`;

      const updatePayload = {
        titre: cleanTitre,
        mode,
        config,
        teamsData: serializedTeams,
        bench: serializedBench,
        modifieParId: user.uid,
        modifieParNom,
        dateModification
      };

      if (!loadedComposition?.structureIds || loadedComposition.structureIds.length === 0) {
        const selectedTeamsObjects = mesEquipes.filter(eq => validSelectedTeamsForAlgo.includes(eq.id));
        const fallbackStructIds = [...new Set(selectedTeamsObjects.map(eq => eq.structureId).filter(Boolean))];
        if (fallbackStructIds.length > 0) {
          updatePayload.structureIds = fallbackStructIds;
          updatePayload.nomsStructures = [...new Set(selectedTeamsObjects.map(eq => eq.nomStructure).filter(Boolean))];
        }
        if (selectedTeamsObjects.length > 0 && (!loadedComposition?.nomsEquipes || loadedComposition.nomsEquipes.length === 0)) {
          updatePayload.nomsEquipes = selectedTeamsObjects.map(eq => eq.nom);
        }
      }

      await updateDoc(doc(db, 'compositions', id), updatePayload);
      await fetchCompositions(user.uid, mesEquipes, mesStructures);

      const updatedLoaded = {
        ...loadedComposition,
        titre: cleanTitre,
        teams: teams.map(t => Array.from(t || [], p => p ?? null)),
        bench: Array.from(bench || [], p => p ?? null),
        structureIds: updatePayload.structureIds || loadedComposition?.structureIds || [],
        nomsStructures: updatePayload.nomsStructures || loadedComposition?.nomsStructures || [],
        nomsEquipes: updatePayload.nomsEquipes || loadedComposition?.nomsEquipes || [],
        modifieParNom,
        dateModification
      };
      setLoadedComposition(updatedLoaded);
      return updatedLoaded;
    } catch (err) {
      console.error('Erreur mise à jour composition:', err);
      return null;
    }
  };

  const handleOpenSavedComposition = async compo => {
    const rawTeams = (compo.teamsData || []).map(t => Array.from(t.joueurs || [], p => p || null));
    const rawBench = Array.from(compo.bench || [], p => p || null);
    const { teams: restoredTeams, bench: restoredBench } = await hydratePlayersPhotos(rawTeams, rawBench);

    setPoolOfPlayers([...restoredTeams.flat(), ...restoredBench].filter(Boolean));
    setSelectedTeamsForAlgo(compo.equipeIds || []);
    setAlgoMode(compo.mode);
    setAlgoConfig(compo.config || { numTeams: restoredTeams.length || 2, playersPerTeam: 6, lockedRoles: {} });
    setLoadedComposition({
      id: compo.id,
      titre: compo.titre,
      teams: restoredTeams,
      bench: restoredBench,
      createurId: compo.createurId,
      createurNom: compo.createurNom || 'Un coach',
      equipeIds: compo.equipeIds || [],
      nomsEquipes: compo.nomsEquipes || [],
      structureIds: compo.structureIds || [],
      nomsStructures: compo.nomsStructures || [],
      dateCreation: compo.dateCreation,
      modifieParNom: compo.modifieParNom || null,
      dateModification: compo.dateModification || null
    });
    setAlgoStep(4);
  };

  const handleDeleteComposition = async compoId => {
    if (window.confirm('Supprimer cette composition sauvegardée ?')) {
      try {
        await deleteDoc(doc(db, 'compositions', compoId));
        if (loadedComposition?.id === compoId) setLoadedComposition(null);
        await fetchCompositions(user.uid, mesEquipes, mesStructures);
      } catch (err) {
        console.error(err);
        alert('Impossible de supprimer cette composition.');
      }
    }
  };

  return {
    algoStep,
    setAlgoStep,
    selectedTeamsForAlgo: validSelectedTeamsForAlgo,
    algoMode,
    poolOfPlayers,
    algoConfig,
    setAlgoConfig,
    compositionsSauvegardees,
    loadedComposition,
    setLoadedComposition,
    toggleTeamSelection,
    handleGoToStep2,
    handleGenerateFromEvent,
    handleSelectModeAndConfigure,
    handleSaveComposition,
    handleUpdateComposition,
    handleOpenSavedComposition,
    handleDeleteComposition
  };
}
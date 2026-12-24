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
  updateDoc
} from 'firebase/firestore';
import { db } from '../firebase';
import { chunkArray, parseLocalDate } from '../utils/helpers';

const DEFAULT_EVENT_STATE = {
  titre: 'Entraînement',
  date: '',
  heure: '20:00',
  type: 'Entraînement',
  equipeIds: []
};

export function useAgenda({
  user,
  authReady,
  profileLoading,
  loadedUid,
  groupsLoadedUid,
  needsEmailVerification,
  needsProfileSetup,
  mesEquipes
}) {
  const [evenements, setEvenements] = useState([]);
  const [mesPresences, setMesPresences] = useState({});
  const [presencesGlobales, setPresencesGlobales] = useState({});
  const [confirmationPresence, setConfirmationPresence] = useState(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventFormData, setEventFormData] = useState(DEFAULT_EVENT_STATE);
  const [editingEventId, setEditingEventId] = useState(null);
  const [agendaLoading, setAgendaLoading] = useState(false);
  const [agendaError, setAgendaError] = useState('');

  const fetchAgenda = useCallback(async () => {
    if (!user || mesEquipes.length === 0) return;
    setAgendaLoading(true);
    setAgendaError('');
    try {
      const teamIds = [...new Set(mesEquipes.map(eq => eq.id))];
      const eventsMap = new Map();

      for (const chunk of chunkArray(teamIds, 10)) {
        const qEvents = query(collection(db, 'evenements'), where('equipeIds', 'array-contains-any', chunk));
        const snapEvents = await getDocs(qEvents);
        snapEvents.docs.forEach(d => eventsMap.set(d.id, d));
      }

      const maintenant = new Date();
      const douzeHeuresMs = 12 * 60 * 60 * 1000;
      const eventsActifs = [];

      for (const d of eventsMap.values()) {
        const evData = { id: d.id, ...d.data() };
        const dateDebut = parseLocalDate(evData.date, evData.heure || '00:00');
        const isExpired = !isNaN(dateDebut.getTime()) && maintenant.getTime() - dateDebut.getTime() > douzeHeuresMs;

        if (isExpired) {
          const isCoachEvent = mesEquipes.some(e => (evData.equipeIds || []).includes(e.id) && e.isCoach);
          if (isCoachEvent) {
            try {
              const qPresEvent = query(collection(db, 'presences'), where('evenementId', '==', evData.id));
              const snapPresEvent = await getDocs(qPresEvent);
              await Promise.all(snapPresEvent.docs.map(pDoc => deleteDoc(doc(db, 'presences', pDoc.id))));
              await deleteDoc(doc(db, 'evenements', evData.id));
            } catch (delErr) {
              console.error("Erreur lors du nettoyage de l'événement expiré :", delErr);
            }
          }
        } else {
          eventsActifs.push(evData);
        }
      }

      const eventsData = eventsActifs.sort(
        (a, b) => parseLocalDate(a.date, a.heure || '00:00') - parseLocalDate(b.date, b.heure || '00:00')
      );
      setEvenements(eventsData);

      const myPres = {};
      const globalPres = {};
      const usersCache = {};
      const teamMembersCache = {};

      const getUserInfo = async uid => {
        if (usersCache[uid]) return usersCache[uid];
        const uSnap = await getDoc(doc(db, 'utilisateurs', uid));
        const info = uSnap.exists()
          ? { id: uid, prenom: uSnap.data().prenom || 'Joueur', nom: uSnap.data().nom || '' }
          : { id: uid, prenom: 'Joueur', nom: '' };
        usersCache[uid] = info;
        return info;
      };

      for (const ev of eventsData) {
        const joueursConvoques = [];
        for (const tId of ev.equipeIds || []) {
          if (!teamMembersCache[tId]) {
            const qM = query(collection(db, 'membres'), where('cibleId', '==', tId), where('type', '==', 'equipe'));
            const snapM = await getDocs(qM);
            teamMembersCache[tId] = snapM.docs
              .map(d => d.data())
              .filter(m => m.isJoueur ?? m.role === 'joueur');
          }
          for (const m of teamMembersCache[tId]) {
            if (!joueursConvoques.find(j => j.id === m.utilisateurId)) {
              const info = await getUserInfo(m.utilisateurId);
              joueursConvoques.push({ ...info, poste: m.coachPoste || m.poste1 || '' });
            }
          }
        }

        const qP = query(collection(db, 'presences'), where('evenementId', '==', ev.id));
        const snapP = await getDocs(qP);
        const reponsesMap = {};

        snapP.docs.forEach(docP => {
          const pData = docP.data();
          reponsesMap[pData.utilisateurId] = pData.statut;
          if (pData.utilisateurId === user.uid) myPres[ev.id] = pData.statut;
        });

        const listePresents = [];
        const listeAbsents = [];
        const listeEnAttente = [];
        const joueursPresents = [];

        // On ne compte que les joueurs actuellement convoqués (cohérent avec le Générateur)
        for (const joueur of joueursConvoques) {
          const statut = reponsesMap[joueur.id];
          if (statut === 'present') {
            listePresents.push(joueur);
            joueursPresents.push(joueur.id);
          } else if (statut === 'absent') {
            listeAbsents.push(joueur);
          } else {
            listeEnAttente.push(joueur);
          }
        }

        globalPres[ev.id] = {
          present: listePresents.length,
          absent: listeAbsents.length,
          enAttente: listeEnAttente.length,
          joueursPresents,
          listePresents,
          listeAbsents,
          listeEnAttente
        };
      }
      setMesPresences(myPres);
      setPresencesGlobales(globalPres);
    } catch (e) {
      console.error('Erreur Agenda:', e);
      setAgendaError("Impossible de charger l'agenda.");
    } finally {
      setAgendaLoading(false);
    }
  }, [user, mesEquipes]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const syncAgenda = async () => {
      await Promise.resolve();
      if (cancelled) return;

      if (!user) {
        setEvenements([]);
        setMesPresences({});
        setPresencesGlobales({});
        setConfirmationPresence(null);
        setAgendaError('');
        setShowEventModal(false);
        setEventFormData(DEFAULT_EVENT_STATE);
        setEditingEventId(null);
        setAgendaLoading(false);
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

      if (mesEquipes.length > 0) {
        await fetchAgenda();
      } else {
        setEvenements([]);
        setMesPresences({});
        setPresencesGlobales({});
        setAgendaLoading(false);
      }
    };

    void syncAgenda();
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
    fetchAgenda
  ]);

  const sendNewEventNotification = async (eventData, eventId) => {
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/send-notification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({
          equipeIds: eventData.equipeIds,
          titre: eventData.titre,
          date: eventData.date,
          heure: eventData.heure,
          eventId
        })
      });
      if (!res.ok) {
        if (import.meta.env.DEV && res.status === 404) {
          console.info('Endpoint /api/send-notification absent sous Vite dev (normal sans "vercel dev").');
          return true;
        }
        const errBody = await res.json().catch(() => ({}));
        console.warn('Notification refusée ou en erreur :', res.status, errBody);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('Notification non envoyée (normal en local) :', err);
      return true;
    }
  };

    const handleSaveEvent = async e => {
    e.preventDefault();
    if (!eventFormData.equipeIds || eventFormData.equipeIds.length === 0) {
        alert('Veuillez sélectionner au moins une équipe.');
        return;
    }
    try {
        let notifFailed = false;
        if (editingEventId) {
        await updateDoc(doc(db, 'evenements', editingEventId), { ...eventFormData });
        } else {
        const newEventRef = await addDoc(collection(db, 'evenements'), {
            ...eventFormData,
            createurId: user.uid,
            dateCreation: new Date().toISOString()
        });
        const ok = await sendNewEventNotification(eventFormData, newEventRef.id);
        notifFailed = !ok;
        }
        setShowEventModal(false);
        setEventFormData(DEFAULT_EVENT_STATE);
        setEditingEventId(null);
        await fetchAgenda();
        if (notifFailed) {
        setAgendaError("Événement créé, mais l'envoi des notifications a échoué.");
        }
    } catch (err) {
        console.error(err);
        alert("Impossible d'enregistrer l'événement.");
    }
    };

  const handleDeleteEvent = async eventId => {
    if (window.confirm('Es-tu sûr de vouloir annuler et supprimer cet événement ?')) {
      try {
        const qPresEvent = query(collection(db, 'presences'), where('evenementId', '==', eventId));
        const snapPresEvent = await getDocs(qPresEvent);
        await Promise.all(snapPresEvent.docs.map(pDoc => deleteDoc(doc(db, 'presences', pDoc.id))));
        await deleteDoc(doc(db, 'evenements', eventId));
        await fetchAgenda();
      } catch (err) {
        console.error(err);
        alert("Impossible de supprimer l'événement.");
      }
    }
  };

  const handlePresence = async (eventId, statut) => {
    try {
      await setDoc(
        doc(db, 'presences', `${eventId}_${user.uid}`),
        { evenementId: eventId, utilisateurId: user.uid, statut, dateReponse: new Date().toISOString() },
        { merge: true }
      );
      setMesPresences(prev => ({ ...prev, [eventId]: statut }));
      setConfirmationPresence({ eventId, statut });
      setTimeout(() => setConfirmationPresence(prev => (prev?.eventId === eventId ? null : prev)), 3000);
      await fetchAgenda();
    } catch (err) {
      console.error(err);
      alert("Impossible d'enregistrer ta réponse.");
    }
  };

  const openCreateEventModal = () => {
    setEventFormData(DEFAULT_EVENT_STATE);
    setEditingEventId(null);
    setShowEventModal(true);
  };

  const openEditEventModal = ev => {
    setEventFormData({ titre: ev.titre, date: ev.date, heure: ev.heure, type: ev.type, equipeIds: ev.equipeIds || [] });
    setEditingEventId(ev.id);
    setShowEventModal(true);
  };

  const handleCloseEventModal = () => setShowEventModal(false);

  const maintenant = new Date();
  const debutAujourdhui = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const dans7Jours = new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate() + 7,
    23,
    59,
    59,
    999
  );

  const evenements7Jours = evenements.filter(ev => {
    const dateEv = parseLocalDate(ev.date, ev.heure || '00:00');
    const concerne = mesEquipes.some(e => (ev.equipeIds || []).includes(e.id));
    return concerne && dateEv >= debutAujourdhui && dateEv <= dans7Jours;
  });

  const notifAgendaCount = evenements7Jours.filter(ev => {
    const estJoueur = mesEquipes.some(e => (ev.equipeIds || []).includes(e.id) && e.isJoueur);
    return estJoueur && !mesPresences[ev.id];
  }).length;

  return {
    evenements,
    mesPresences,
    presencesGlobales,
    confirmationPresence,
    showEventModal,
    eventFormData,
    setEventFormData,
    editingEventId,
    evenements7Jours,
    notifAgendaCount,
    openCreateEventModal,
    openEditEventModal,
    handleCloseEventModal,
    handleSaveEvent,
    handleDeleteEvent,
    handlePresence,
    agendaLoading,
    agendaError
  };
}
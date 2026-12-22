import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

/**
 * Initialise Firebase Admin côté serveur (Vercel) à partir de la variable d'environnement
 * FIREBASE_SERVICE_ACCOUNT. Réutilise l'instance existante entre deux appels.
 */
function ensureAdminInitialized() {
  if (getApps().length > 0) return;

  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error('Variable d’environnement FIREBASE_SERVICE_ACCOUNT manquante sur Vercel.');
  }

  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  initializeApp({
    credential: cert(serviceAccount)
  });
}

/**
 * Endpoint Vercel : POST /api/send-notification
 * Envoie une notification push à TOUS les membres des équipes concernées
 * (coachs, joueurs, coach + joueurs, y compris le créateur de l'événement).
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée.' });
  }

  try {
    ensureAdminInitialized();

    // 1. Vérifier que l'appelant est bien connecté avec un compte Firebase valide
    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!idToken) {
      return res.status(401).json({ error: 'Authentification requise.' });
    }

    const decodedToken = await getAuth().verifyIdToken(idToken);
    const callerUid = decodedToken.uid;

    // 2. Lire les infos de l'événement envoyé par le client
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { equipeIds, titre, date, heure, eventId } = body;

    if (!Array.isArray(equipeIds) || equipeIds.length === 0) {
      return res.status(400).json({ error: 'Liste equipeIds invalide.' });
    }

    const firestore = getFirestore();

    // 3. Vérifier que l'utilisateur est bien coach des équipes qu'il veut notifier
    const allowedTeamIds = [];
    const uniqueTeamIds = [...new Set(equipeIds)];

    for (const teamId of uniqueTeamIds) {
      const coachSnap = await firestore
        .collection('membres')
        .where('cibleId', '==', teamId)
        .where('type', '==', 'equipe')
        .where('utilisateurId', '==', callerUid)
        .get();

      const estCoach = coachSnap.docs.some(d => {
        const data = d.data();
        return data.isCoach ?? data.role === 'coach';
      });

      if (estCoach) allowedTeamIds.push(teamId);
    }

    if (allowedTeamIds.length === 0) {
      console.log('Refus : appelant non coach des équipes', uniqueTeamIds);
      return res.status(403).json({ error: 'Vous devez être coach de l’équipe pour envoyer une notification.' });
    }

    // 4. Récupérer TOUS les membres de ces équipes (sans filtrer par rôle ni exclure le créateur)
    const memberIdsSet = new Set();
    for (const teamId of allowedTeamIds) {
      const membresSnap = await firestore
        .collection('membres')
        .where('cibleId', '==', teamId)
        .where('type', '==', 'equipe')
        .get();

      for (const docM of membresSnap.docs) {
        const data = docM.data();
        if (data.utilisateurId) {
          memberIdsSet.add(data.utilisateurId);
        }
      }
    }

    const memberIds = [...memberIdsSet];
    if (memberIds.length === 0) {
      console.log('Aucun membre trouvé pour les équipes :', allowedTeamIds);
      return res.status(200).json({ sent: 0, message: 'Aucun membre à notifier.' });
    }

    // 5. Récupérer les tokens FCM de tous ces membres (tableau fcmTokens)
    const userRefs = memberIds.map(uid => firestore.collection('utilisateurs').doc(uid));
    const userSnaps = await firestore.getAll(...userRefs);

    const tokenOwners = new Map();
    for (const snap of userSnaps) {
      if (!snap.exists) continue;
      const tokens = snap.data()?.fcmTokens;
      if (!Array.isArray(tokens)) continue;

      for (const token of tokens) {
        if (!token || typeof token !== 'string') continue;
        if (!tokenOwners.has(token)) tokenOwners.set(token, []);
        tokenOwners.get(token).push(snap.id);
      }
    }

    const allTokens = [...tokenOwners.keys()];
    console.log(`Membres trouvés : ${memberIds.length} | Appareils (tokens) trouvés : ${allTokens.length}`);

    if (allTokens.length === 0) {
      return res.status(200).json({ sent: 0, message: 'Aucun appareil abonné aux notifications.' });
    }

    // 6. Construire le texte de la notification
    const dateFr = date ? date.split('-').reverse().join('/') : '';
    const details = [titre, dateFr && `le ${dateFr}`, heure && `à ${heure}`].filter(Boolean).join(' ');
    const notifTitle = '🏐 Nouvel événement !';
    const notifBody = details
      ? `Un nouvel événement a été ajouté (${details}) ! Les joueurs peuvent indiquer leur présence.`
      : 'Un nouvel événement a été ajouté ! Les joueurs peuvent indiquer leur présence.';

    // 7. Envoyer par paquets de 500 (limite FCM) et nettoyer les tokens expirés
    const messaging = getMessaging();
    let totalSent = 0;
    const cleanupPromises = [];

    for (let i = 0; i < allTokens.length; i += 500) {
      const batch = allTokens.slice(i, i + 500);
      const response = await messaging.sendEachForMulticast({
        tokens: batch,
        notification: {
          title: notifTitle,
          body: notifBody
        },
        data: {
          title: notifTitle,
          body: notifBody,
          url: '/',
          ...(eventId ? { tag: `event-${eventId}` } : {})
        }
      });

      totalSent += response.successCount;

      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const code = resp.error?.code;
          console.warn(`Échec envoi FCM (${code}) :`, resp.error?.message);
          if (
            code === 'messaging/invalid-registration-token' ||
            code === 'messaging/registration-token-not-registered'
          ) {
            const badToken = batch[idx];
            const owners = tokenOwners.get(badToken) || [];
            for (const uid of owners) {
              cleanupPromises.push(
                firestore
                  .collection('utilisateurs')
                  .doc(uid)
                  .update({ fcmTokens: FieldValue.arrayRemove(badToken) })
                  .catch(() => {})
              );
            }
          }
        }
      });
    }

    if (cleanupPromises.length > 0) {
      await Promise.all(cleanupPromises);
    }

    console.log(`Notifications envoyées : ${totalSent}/${allTokens.length}`);
    return res.status(200).json({ sent: totalSent, totalTokens: allTokens.length });
  } catch (err) {
    console.error('Erreur envoi notification :', err);
    return res.status(500).json({ error: err.message || 'Erreur serveur lors de l’envoi.' });
  }
}
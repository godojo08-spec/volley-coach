import { useState } from 'react';
import { STATS_FIELDS } from './constants/volley';

import { useAuthFlow } from './hooks/useAuthFlow';
import { useProfileAndNotifs } from './hooks/useProfileAndNotifs';
import { useTeamsAndGroups } from './hooks/useTeamsAndGroups';
import { useAgenda } from './hooks/useAgenda';
import { useCompositions } from './hooks/useCompositions';

import AuthView from './components/auth/AuthView';
import VerifyEmailScreen from './components/auth/VerifyEmailScreen';
import ResetPasswordScreen from './components/auth/ResetPasswordScreen';
import ProfileSetupScreen from './components/auth/ProfileSetupScreen';

import Navbar from './components/Navbar';
import OnboardingModal from './components/OnboardingModal';
import CoachStatsModal from './components/CoachStatsModal';
import CreateGroupModal from './components/CreateGroupModal';
import EventModal from './components/EventModal';

import AccueilView from './views/AccueilView';
import AgendaView from './views/AgendaView';
import GenerateurView from './views/GenerateurView';
import ProfilView from './views/ProfilView';

function App() {
  const [activeTab, setActiveTab] = useState('accueil');
  const [currentView, setCurrentView] = useState('main');

  const authFlow = useAuthFlow();

  const profile = useProfileAndNotifs({
    user: authFlow.user,
    authReady: authFlow.authReady,
    setNeedsEmailVerification: authFlow.setNeedsEmailVerification
  });

  const groups = useTeamsAndGroups({
    user: authFlow.user,
    authReady: authFlow.authReady,
    profileLoading: profile.profileLoading,
    loadedUid: profile.loadedUid,
    needsEmailVerification: authFlow.needsEmailVerification,
    needsProfileSetup: profile.needsProfileSetup,
    prenom: profile.prenom,
    nom: profile.nom,
    poste: profile.poste,
    setPoste: profile.setPoste,
    photoUrl: profile.photoUrl,
    currentView,
    setCurrentView,
    setActiveTab
  });

  const agenda = useAgenda({
    user: authFlow.user,
    authReady: authFlow.authReady,
    profileLoading: profile.profileLoading,
    loadedUid: profile.loadedUid,
    groupsLoadedUid: groups.groupsLoadedUid,
    needsEmailVerification: authFlow.needsEmailVerification,
    needsProfileSetup: profile.needsProfileSetup,
    mesEquipes: groups.mesEquipes
  });

  const compos = useCompositions({
    user: authFlow.user,
    authReady: authFlow.authReady,
    profileLoading: profile.profileLoading,
    loadedUid: profile.loadedUid,
    groupsLoadedUid: groups.groupsLoadedUid,
    needsEmailVerification: authFlow.needsEmailVerification,
    needsProfileSetup: profile.needsProfileSetup,
    mesEquipes: groups.mesEquipes,
    mesStructures: groups.mesStructures,
    presencesGlobales: agenda.presencesGlobales,
    prenom: profile.prenom,
    nom: profile.nom,
    setActiveTab
  });

  if (authFlow.resetOobCode) {
    return (
      <ResetPasswordScreen
        resetTargetEmail={authFlow.resetTargetEmail}
        error={authFlow.error}
        newPassword={authFlow.newPassword}
        setNewPassword={authFlow.setNewPassword}
        confirmNewPassword={authFlow.confirmNewPassword}
        setConfirmNewPassword={authFlow.setConfirmNewPassword}
        handleConfirmNewPassword={authFlow.handleConfirmNewPassword}
        onBackToLogin={authFlow.handleCancelResetPassword}
      />
    );
  }

  if (authFlow.user && profile.profileError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl shadow-md max-w-sm w-full text-center space-y-4">
          <p className="text-sm font-bold text-red-600">{profile.profileError}</p>
          <button
            type="button"
            onClick={profile.retryLoadProfile}
            className="w-full bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700"
          >
            Réessayer
          </button>
          <button
            type="button"
            onClick={authFlow.handleLogout}
            className="w-full text-xs text-gray-500 underline"
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  if (
    !authFlow.authReady ||
    (authFlow.user &&
      (profile.profileLoading ||
        profile.loadedUid !== authFlow.user.uid ||
        groups.groupsLoadedUid !== authFlow.user.uid))
  ) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <p className="text-sm font-bold text-gray-500 animate-pulse">Chargement de ton profil...</p>
      </div>
    );
  }

  if (authFlow.user && authFlow.needsEmailVerification) {
    return (
      <VerifyEmailScreen
        email={authFlow.user.email}
        error={authFlow.error}
        authInfoMessage={authFlow.authInfoMessage}
        handleCheckEmailVerified={authFlow.handleCheckEmailVerified}
        handleResendVerificationEmail={authFlow.handleResendVerificationEmail}
        handleLogout={authFlow.handleLogout}
      />
    );
  }

  if (authFlow.user && profile.needsProfileSetup) {
    return (
      <ProfileSetupScreen
        prenom={profile.prenom}
        setPrenom={profile.setPrenom}
        nom={profile.nom}
        setNom={profile.setNom}
        poste={profile.poste}
        setPoste={profile.setPoste}
        handleCompleteInitialProfile={profile.handleCompleteInitialProfile}
        handleLogout={authFlow.handleLogout}
      />
    );
  }

  if (!authFlow.user) {
    return (
      <AuthView
        email={authFlow.email}
        setEmail={authFlow.setEmail}
        password={authFlow.password}
        setPassword={authFlow.setPassword}
        error={authFlow.error}
        setError={authFlow.setError}
        authInfoMessage={authFlow.authInfoMessage}
        setAuthInfoMessage={authFlow.setAuthInfoMessage}
        isLoginMode={authFlow.isLoginMode}
        setIsLoginMode={authFlow.setIsLoginMode}
        isForgotPasswordMode={authFlow.isForgotPasswordMode}
        setIsForgotPasswordMode={authFlow.setIsForgotPasswordMode}
        handleAuth={authFlow.handleAuth}
        handleForgotPasswordSubmit={authFlow.handleForgotPasswordSubmit}
        handleGoogle={authFlow.handleGoogle}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col relative">
      <div className="flex-grow pb-24">
        {activeTab === 'accueil' && (
          <AccueilView
            currentView={currentView}
            setCurrentView={setCurrentView}
            prenom={profile.prenom}
            codeInvitation={groups.codeInvitation}
            setCodeInvitation={groups.setCodeInvitation}
            handleJoinEquipe={groups.handleJoinEquipe}
            messageRejoindre={groups.messageRejoindre}
            mesStructures={groups.mesStructures}
            handleOpenStructure={groups.handleOpenStructure}
            mesEquipes={groups.mesEquipes}
            handleOpenEquipe={groups.handleOpenEquipe}
            selectedStructure={groups.selectedStructure}
            equipesStructure={groups.equipesStructure}
            selectedEquipe={groups.selectedEquipe}
            openMenuId={groups.openMenuId}
            setOpenMenuId={groups.setOpenMenuId}
            membresEquipe={groups.membresEquipe}
            user={authFlow.user}
            handleOpenCoachStats={groups.handleOpenCoachStats}
            handlePromote={groups.handlePromote}
            handleRemove={groups.handleRemove}
            handleBan={groups.handleBan}
            handleUnban={groups.handleUnban}
            bannisEquipe={groups.bannisEquipe}
            handleLeaveEquipe={groups.handleLeaveEquipe}
            handleRenameEquipe={groups.handleRenameEquipe}
            handleClearEquipePlayers={groups.handleClearEquipePlayers}
            handleDeleteEquipe={groups.handleDeleteEquipe}
            setCreateType={groups.setCreateType}
            setSelectedStructureIdForNewTeam={groups.setSelectedStructureIdForNewTeam}
            setShowCreateModal={groups.setShowCreateModal}
            setOnboardingStats={groups.setOnboardingStats}
            setShowOnboardingModal={groups.setShowOnboardingModal}
            demandesEquipe={groups.demandesEquipe}
            handleToggleEquipeAccess={groups.handleToggleEquipeAccess}
            handleAcceptDemande={groups.handleAcceptDemande}
            handleRejectDemande={groups.handleRejectDemande}
            setPendingJoinEquipe={groups.setPendingJoinEquipe}
            handleDeleteStructure={groups.handleDeleteStructure}
            handleRenameStructure={groups.handleRenameStructure}
            handleDemoteCoach={groups.handleDemoteCoach}
          />
        )}

        {activeTab === 'calendrier' && (
          <AgendaView
            isCoachOfAnyTeam={groups.isCoachOfAnyTeam}
            openCreateEventModal={agenda.openCreateEventModal}
            evenements={agenda.evenements}
            mesEquipes={groups.mesEquipes}
            presencesGlobales={agenda.presencesGlobales}
            mesPresences={agenda.mesPresences}
            openEditEventModal={agenda.openEditEventModal}
            handleDeleteEvent={agenda.handleDeleteEvent}
            handlePresence={agenda.handlePresence}
            handleGenerateFromEvent={compos.handleGenerateFromEvent}
            confirmationPresence={agenda.confirmationPresence}
            evenements7Jours={agenda.evenements7Jours}
            agendaError={agenda.agendaError}
            agendaLoading={agenda.agendaLoading}
          />
        )}

        {activeTab === 'generateur' && (
          <GenerateurView
            algoStep={compos.algoStep}
            setAlgoStep={compos.setAlgoStep}
            mesEquipes={groups.mesEquipes}
            selectedTeamsForAlgo={compos.selectedTeamsForAlgo}
            toggleTeamSelection={compos.toggleTeamSelection}
            handleGoToStep2={compos.handleGoToStep2}
            handleSelectModeAndConfigure={compos.handleSelectModeAndConfigure}
            algoMode={compos.algoMode}
            algoConfig={compos.algoConfig}
            setAlgoConfig={compos.setAlgoConfig}
            poolOfPlayers={compos.poolOfPlayers}
            compositionsSauvegardees={compos.compositionsSauvegardees}
            handleSaveComposition={compos.handleSaveComposition}
            handleOpenSavedComposition={compos.handleOpenSavedComposition}
            handleDeleteComposition={compos.handleDeleteComposition}
            loadedComposition={compos.loadedComposition}
            setLoadedComposition={compos.setLoadedComposition}
            user={authFlow.user}
            handleUpdateComposition={compos.handleUpdateComposition}
          />
        )}

        {activeTab === 'profil' && (
          <ProfilView
            messageProfil={profile.messageProfil}
            photoUrl={profile.photoUrl}
            setPhotoUrl={profile.setPhotoUrl}
            isEditingProfile={profile.isEditingProfile}
            setIsEditingProfile={profile.setIsEditingProfile}
            handlePhotoUpload={profile.handlePhotoUpload}
            prenom={profile.prenom}
            setPrenom={profile.setPrenom}
            nom={profile.nom}
            setNom={profile.setNom}
            poste={profile.poste}
            user={authFlow.user}
            handleSaveProfile={profile.handleSaveProfile}
            handleLogout={authFlow.handleLogout}
            handleDeleteAccount={profile.handleDeleteAccount}
            notifLoading={profile.notifLoading}
            notifMessage={profile.notifMessage}
            handleEnableNotifications={profile.handleEnableNotifications}
            handleDisableNotifications={profile.handleDisableNotifications}
            isNotifActive={profile.isNotifActive}
            setPoste={profile.setPoste}
          />
        )}
      </div>

      <OnboardingModal
        show={groups.showOnboardingModal}
        onClose={groups.handleCloseOnboardingModal}
        onboardingStats={groups.onboardingStats}
        setOnboardingStats={groups.setOnboardingStats}
        handleSaveOnboarding={groups.handleSaveOnboarding}
        statsFields={STATS_FIELDS}
        pendingJoinEquipe={groups.pendingJoinEquipe}
      />

      <CoachStatsModal
        show={groups.showCoachStatsModal}
        onClose={groups.handleCloseCoachStatsModal}
        editingMembre={groups.editingMembre}
        coachStats={groups.coachStats}
        setCoachStats={groups.setCoachStats}
        handleSaveCoachStats={groups.handleSaveCoachStats}
        statsFields={STATS_FIELDS}
      />

      <CreateGroupModal
        show={groups.showCreateModal}
        onClose={groups.handleCloseCreateModal}
        createType={groups.createType}
        setCreateType={groups.setCreateType}
        mesStructures={groups.mesStructures}
        nomStructure={groups.nomStructure}
        setNomStructure={groups.setNomStructure}
        handleCreateStructure={groups.handleCreateStructure}
        selectedStructureIdForNewTeam={groups.selectedStructureIdForNewTeam}
        setSelectedStructureIdForNewTeam={groups.setSelectedStructureIdForNewTeam}
        nomNouvelleEquipe={groups.nomNouvelleEquipe}
        setNomNouvelleEquipe={groups.setNomNouvelleEquipe}
        handleCreateEquipe={groups.handleCreateEquipe}
        messageCreation={groups.messageCreation}
        isCreatingGroup={groups.isCreatingGroup}
      />

      <EventModal
        show={agenda.showEventModal}
        onClose={agenda.handleCloseEventModal}
        editingEventId={agenda.editingEventId}
        eventFormData={agenda.eventFormData}
        setEventFormData={agenda.setEventFormData}
        mesEquipes={groups.mesEquipes}
        handleSaveEvent={agenda.handleSaveEvent}
      />

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setCurrentView={setCurrentView}
        setAlgoStep={compos.setAlgoStep}
        isCoachOfAnyTeam={groups.isCoachOfAnyTeam}
        notifAgendaCount={agenda.notifAgendaCount}
      />
    </div>
  );
}

export default App;
import { useState } from 'react';
import {
  Wand2,
  CheckCircle2,
  Settings,
  FolderOpen,
  Trash2,
  Calendar,
  ChevronDown,
  ChevronUp,
  User,
  Users
} from 'lucide-react';
import TeamGenerator from '../TeamGenerator';

const getModeBadge = mode => {
  switch (mode) {
    case 'match':
      return { label: 'Match 6v6', classes: 'bg-red-50 text-red-700 border-red-200' };
    case 'entrainement':
      return { label: 'Entraînement', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    case 'loisir':
      return { label: 'Loisir', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'aléatoire':
      return { label: 'Aléatoire', classes: 'bg-amber-50 text-amber-700 border-amber-200' };
    default:
      return { label: mode || 'Autre', classes: 'bg-gray-100 text-gray-700 border-gray-200' };
  }
};

export default function GenerateurView({
  algoStep,
  setAlgoStep,
  mesEquipes,
  selectedTeamsForAlgo,
  toggleTeamSelection,
  handleGoToStep2,
  handleSelectModeAndConfigure,
  algoMode,
  algoConfig,
  setAlgoConfig,
  poolOfPlayers,
  compositionsSauvegardees,
  handleSaveComposition,
  handleUpdateComposition,
  handleOpenSavedComposition,
  handleDeleteComposition,
  loadedComposition,
  setLoadedComposition,
  user
}) {
  const [showSavedConfigs, setShowSavedConfigs] = useState(false);

  const myConfigs = (compositionsSauvegardees || []).filter(c => c.createurId === user?.uid);
  const sharedConfigs = (compositionsSauvegardees || []).filter(c => c.createurId !== user?.uid);
  const totalConfigs = (compositionsSauvegardees || []).length;

  const selectedTeamNames = mesEquipes
    .filter(eq => selectedTeamsForAlgo.includes(eq.id))
    .map(eq => eq.nom);

  const renderConfigCard = (compo, isMine) => {
    const badge = getModeBadge(compo.mode);
    const displayDate = compo.dateModification || compo.dateCreation;

    return (
      <div
        key={compo.id}
        className="bg-white p-3.5 rounded-xl shadow-sm border border-gray-100 flex justify-between items-start gap-3 hover:border-indigo-200 transition-colors"
      >
        <div
          onClick={() => handleOpenSavedComposition(compo)}
          className="flex-grow min-w-0 cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <p className="font-bold text-gray-800 text-sm truncate">{compo.titre}</p>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase shrink-0 ${badge.classes}`}>
              {badge.label}
            </span>
            {isMine && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 shrink-0">
                Moi
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500">
            <span className="flex items-center gap-1">
              <User size={11} />
              {isMine ? 'Enregistrée par toi' : `Par ${compo.createurNom || 'un coach'}`}
            </span>
            {compo.modifieParNom && (
              <span className="text-gray-400 italic">
                (modifiée par {compo.modifieParNom})
              </span>
            )}
            {displayDate && (
              <span className="flex items-center gap-1">
                <Calendar size={11} />
                {new Date(displayDate).toLocaleDateString('fr-FR')}
              </span>
            )}
          </div>

          {compo.nomsEquipes?.length > 0 && (
            <p className="mt-1.5 text-[11px] text-gray-600 flex items-center gap-1 truncate">
              <Users size={11} className="shrink-0 text-indigo-400" />
              <span className="truncate">{compo.nomsEquipes.join(', ')}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={() => handleOpenSavedComposition(compo)}
            className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs px-3 py-2 rounded-lg"
          >
            Ouvrir
          </button>
          {isMine && (
            <button
              type="button"
              onClick={() => handleDeleteComposition(compo.id)}
              className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
              title="Supprimer cette configuration"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in p-4 relative min-h-screen">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center">
          <Wand2 size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Générateur</h1>
          <p className="text-sm text-gray-500">Crée et sauvegarde tes équipes</p>
        </div>
      </div>

      {algoStep === 1 && (
        <div className="animate-fade-in">
          <h2 className="text-lg font-bold text-gray-800 mb-4">Quelles équipes s'entraînent ?</h2>
          <div className="space-y-3 mb-6">
            {mesEquipes
              .filter(eq => eq.isCoach)
              .map(eq => {
                const isSelected = selectedTeamsForAlgo.includes(eq.id);
                return (
                  <div
                    key={eq.id}
                    onClick={() => toggleTeamSelection(eq.id)}
                    className={`p-4 rounded-xl border-2 flex items-center justify-between cursor-pointer ${
                      isSelected ? 'border-indigo-600 bg-indigo-50' : 'border-gray-200 bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase mb-1">{eq.nomStructure}</p>
                      <p className={`font-bold ${isSelected ? 'text-indigo-900' : 'text-gray-800'}`}>{eq.nom}</p>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-300 bg-white'
                      }`}
                    >
                      {isSelected && <CheckCircle2 size={16} />}
                    </div>
                  </div>
                );
              })}
          </div>

          {selectedTeamsForAlgo.length > 0 && (
            <button onClick={handleGoToStep2} className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl shadow-md mb-6">
              Continuer
            </button>
          )}

          {/* BULLE / BOUTON DÉPLIANT : CONFIGURATIONS SAUVEGARDÉES (MOI + STRUCTURES) */}
          <div className="mt-6 pt-5 border-t border-gray-200">
            <button
              type="button"
              onClick={() => setShowSavedConfigs(prev => !prev)}
              className="w-full bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-sm py-3 px-4 rounded-full shadow-sm flex items-center justify-between transition-all"
            >
              <span className="flex items-center gap-2">
                <FolderOpen size={17} />
                Voir les configurations sauvegardées ({totalConfigs})
              </span>
              {showSavedConfigs ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {showSavedConfigs && (
              <div className="mt-4 space-y-5 animate-fade-in">
                {totalConfigs === 0 ? (
                  <p className="text-center text-xs text-gray-400 py-4 bg-white rounded-xl border border-dashed border-gray-200">
                    Aucune configuration enregistrée pour le moment.
                  </p>
                ) : (
                  <>
                    {myConfigs.length > 0 && (
                      <div>
                        <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">
                          Mes configurations ({myConfigs.length})
                        </h3>
                        <div className="space-y-2.5">
                          {myConfigs.map(compo => renderConfigCard(compo, true))}
                        </div>
                      </div>
                    )}

                    {sharedConfigs.length > 0 && (
                      <div>
                        <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">
                          Partagées par les coachs de mes structures ({sharedConfigs.length})
                        </h3>
                        <div className="space-y-2.5">
                          {sharedConfigs.map(compo => renderConfigCard(compo, false))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {algoStep === 2 && (
        <div className="animate-fade-in">
          <button onClick={() => setAlgoStep(1)} className="text-indigo-600 text-sm font-bold mb-4 flex items-center">
            ← Modifier l'effectif
          </button>
          <h2 className="text-lg font-bold text-gray-800 mb-4">2. Choisis un mode de génération</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => handleSelectModeAndConfigure('aléatoire')}
              className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-left"
            >
              <p className="text-2xl mb-2">🎲</p>
              <h3 className="font-bold text-gray-800">Aléatoire</h3>
            </button>
            <button
              onClick={() => handleSelectModeAndConfigure('loisir')}
              className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-left"
            >
              <p className="text-2xl mb-2">🎈</p>
              <h3 className="font-bold text-gray-800">Loisir</h3>
            </button>
            <button
              onClick={() => handleSelectModeAndConfigure('entrainement')}
              className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-left"
            >
              <p className="text-2xl mb-2">💪</p>
              <h3 className="font-bold text-gray-800">Entraînement</h3>
            </button>
            <button
              onClick={() => handleSelectModeAndConfigure('match')}
              className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-left"
            >
              <p className="text-2xl mb-2">🔥</p>
              <h3 className="font-bold text-gray-800">Match 6v6</h3>
            </button>
          </div>
        </div>
      )}

      {algoStep === 3 && (
        <div className="animate-fade-in">
          <button onClick={() => setAlgoStep(2)} className="text-indigo-600 text-sm font-bold mb-4 flex items-center">
            ← Retour
          </button>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Settings className="text-indigo-600" size={20} />
              <h2 className="text-xl font-bold text-gray-800">Configuration ({algoMode})</h2>
            </div>
            {algoMode !== 'match' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-700 font-bold mb-2">Nombre d'équipes</label>
                  <input
                    type="number"
                    min="2"
                    max="10"
                    value={algoConfig.numTeams}
                    onChange={e =>
                      setAlgoConfig({ ...algoConfig, numTeams: e.target.value === '' ? '' : parseInt(e.target.value, 10) })
                    }
                    onBlur={() => {
                      const clamped = Math.min(10, Math.max(2, Number(algoConfig.numTeams) || 2));
                      setAlgoConfig({ ...algoConfig, numTeams: clamped });
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-gray-50 text-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-bold mb-2">Joueurs par terrain</label>
                  <select
                    value={algoConfig.playersPerTeam}
                    onChange={e => setAlgoConfig({ ...algoConfig, playersPerTeam: parseInt(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-gray-50 text-lg font-bold"
                  >
                    <option value={4}>4 (Losange)</option>
                    <option value={5}>5 (Pentagone)</option>
                    <option value={6}>6 (Classique)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">Sélection des postes pour le 6v6 (Mode Match) :</p>
                <div className="max-h-64 overflow-y-auto pr-2 space-y-2 border-t border-b border-gray-100 py-2">
                  {poolOfPlayers.map(p => (
                    <div key={p.id} className="flex justify-between items-center bg-gray-50 p-2 rounded-lg border border-gray-200">
                      <span className="font-bold text-gray-700 text-sm truncate w-1/2">
                        {p.prenom} {p.nom}
                      </span>
                      <select
                        value={algoConfig.lockedRoles[p.id] || ''}
                        onChange={e => {
                          const newLocks = { ...algoConfig.lockedRoles };
                          if (e.target.value === '') delete newLocks[p.id];
                          else newLocks[p.id] = e.target.value;
                          setAlgoConfig({ ...algoConfig, lockedRoles: newLocks });
                        }}
                        className="w-1/2 border border-indigo-200 rounded px-2 py-1 text-xs bg-white text-indigo-700 font-bold"
                      >
                        <option value="">Auto</option>
                        <option value="P">Passeur</option>
                        <option value="Pt">Pointu</option>
                        <option value="R4">Réc-Att</option>
                        <option value="C">Central</option>
                        <option value="L">Libéro</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => {
              if (algoMode !== 'match') {
                const clamped = Math.min(10, Math.max(2, Number(algoConfig.numTeams) || 2));
                setAlgoConfig(prev => ({ ...prev, numTeams: clamped }));
              }
              setAlgoStep(4);
            }}
            className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl shadow-md flex items-center justify-center gap-2"
          >
            <Wand2 size={20} /> Lancer ({poolOfPlayers.length} joueurs)
          </button>
        </div>
      )}

      {algoStep === 4 && (
        <div className="animate-fade-in p-2 sm:p-4 relative">
          <TeamGenerator
            mode={algoMode}
            players={poolOfPlayers}
            config={algoConfig}
            selectedTeamNames={selectedTeamNames}
            currentUserId={user?.uid}
            handleSaveComposition={handleSaveComposition}
            handleUpdateComposition={handleUpdateComposition}
            loadedComposition={loadedComposition}
            goBack={() => {
              if (loadedComposition) {
                setLoadedComposition(null);
                setAlgoStep(1);
              } else {
                setAlgoStep(3);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
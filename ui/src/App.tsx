// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { createSignal, createEffect, onMount, Show, untrack, type JSX } from 'solid-js';
import { setTab, getActiveTab, getMobileMode, setMobileMode, openKindSheet, type MobileMode } from './presentation/state/uiState';
import { dispatch } from './presentation/state/appStore';
import { installTypingTracker } from './presentation/state/editorTypingTracker';
import { evalScore, stopAudio, audioRunning } from './presentation/state/audioActions';
import { isGridEmptyState } from './presentation/state/gridState';
import { syncGridFromScore } from './presentation/components/StepGrid';
import { getPreset, deleteCustomPreset, renameCustomPreset } from './presentation/state/presetsStore';
import { getSelectedPresetId, setSelectedPresetPersist } from './presentation/state/selectedPreset';
import { presetDraft } from './presentation/state/presetActions';
import { useBootstrap } from './presentation/state/useBootstrap';
import { useKeyboardShortcuts } from './presentation/state/useKeyboardShortcuts';
import { useAudioStartIndicator } from './presentation/state/useAudioStartIndicator';
import { useRouteGuards } from './presentation/state/useRouteGuards';
import { useHashRoute, openAdmin } from './presentation/state/useHashRoute';
import { installConsoleGlobals } from './presentation/components/consoleGlobals';
import { AppShellView } from './presentation/components/app/AppShellView';
import { Admin } from './presentation/pages/Admin';
import { About } from './presentation/pages/About';
import { Landing } from './presentation/components/landing/Landing';
import { WelcomeTour } from './presentation/components/tour/WelcomeTour';
import { DisclaimerGate } from './presentation/components/DisclaimerGate';
import { useConsentGate } from './presentation/state/consentGate';
import { InputFAB } from './presentation/components/InputFAB';
import { initVoiceAI } from './presentation/state/voiceAIStore';
import { selectSttLayer } from './infrastructure/stt/selectSttLayer';

export function App(): JSX.Element {
  const route = useHashRoute();
  const gate = useConsentGate();
  // «О программе» — экран про лицензию и исходники (AGPL § 6). Он должен
  // открываться без принятия условий: иначе ревьюер RuStore не увидит
  // ссылку на исходники, не приняв гейт. Поэтому этот роут живёт ВНЕ
  // inert-обёртки и без гейта.
  const aboutRoute = (): boolean => route() === 'about';
  return (<>
    {/* `display: contents` so this wrapper adds no box of its own — it
        exists only to carry `inert` while the legal gate is up, which is
        what stops clicks and Tab from reaching the app behind the
        overlay. See decisions/wavecode-disclaimer-gate.yaml. */}
    <Show when={aboutRoute()}><About /></Show>
    <div class="app-root" inert={!aboutRoute() && gate.visible() ? true : undefined}>
      <Show when={route() === 'landing'}><Landing /></Show>
      <Show when={route() === 'app'}><AppShell /></Show>
      <Show when={route() === 'admin'}><Admin /></Show>
    </div>
    <Show when={!aboutRoute()}><DisclaimerGate gate={gate} /></Show>
    {/* The tour must not start under the gate: you cannot be onboarded
        into an app you are not allowed to touch yet. */}
    <WelcomeTour blocked={gate.pending()} />
  </>);
}

function AppShell(): JSX.Element {
  const audio = useBootstrap();
  const [audioStarting, setAudioStarting] = useAudioStartIndicator(audio.ctxState);
  const { onNew, onResetAll } = useRouteGuards();
  const [mobileMode, setMobileModeSignal] = createSignal<MobileMode>(getMobileMode());
  const presetId = getSelectedPresetId;

  // Web Speech where the browser really has it (fast cloud path),
  // server Whisper everywhere else — see infrastructure/stt/
  // selectSttLayer.ts for the decision table and the
  // VITE_STT_BACKEND override.
  initVoiceAI({ sttLayer: selectSttLayer() });

  const undo = (): void => { void stopAudio(); dispatch({ type: 'undoScore' }); };
  const redo = (): void => { void stopAudio(); dispatch({ type: 'redoScore' }); };

  const onDeletePreset = (): void => {
    const id = presetId();
    if (!id.startsWith('custom-')) return;
    deleteCustomPreset(id);
    // appStore.activePresetId — гонка с useAutoSave (500ms debounce):
    // если релоад случится до flush, IDB сохранит старый custom-id
    // → после релоада dropdown показывает мёртвый id, а играет
    // содержимое 'creep' (см. decisions/fix-new-composition-flow.yaml).
    dispatch({ type: 'switchPreset', id: 'creep' });
    setSelectedPresetPersist('creep');
    const fallback = getPreset('creep');
    if (fallback) dispatch({ type: 'replaceScore', text: fallback.score });
  };
  const onRenamePreset = (): void => {
    const id = presetId();
    if (!id.startsWith('custom-')) return;
    const current = getPreset(id);
    if (!current) return;
    const raw = window.prompt('Переименовать пресет', current.name);
    if (raw === null) return;
    renameCustomPreset(id, raw);
  };
  const onToggleLayout = (): void => { /* layout toggle удалён: ИИ теперь слой поверх холста */ };
  const chooseMobileMode = (m: MobileMode): void => { setMobileMode(m); setMobileModeSignal(m); };
  // wavecode-zen-ui-phases-6-7 (фаза 6): «Сохранить пресет» из меню
  // «⋯» открывает лист «Инструменты» с полем для имени — операции
  // над композициями живут в одном месте, а не в строке транспорта.
  const onSavePreset = (): void => {
    presetDraft.setOpen(true);
    openKindSheet('tools', 'half');
  };

  useKeyboardShortcuts({
    focusAI: () => { setTab('chat'); window.setTimeout(() => { document.querySelector<HTMLTextAreaElement>('[data-ai-textarea]')?.focus(); }, 200); },
    focusScore: () => { setTab('score'); window.setTimeout(() => { document.querySelector<HTMLElement>('.cm-content')?.focus(); }, 100); },
    undoScore: undo, redoScore: redo, openAdmin,
  });

  onMount(() => {
    installTypingTracker(dispatch);
    installConsoleGlobals();
  });

  createEffect(() => {
    if (getActiveTab() === 'step' && untrack(isGridEmptyState)) {
      syncGridFromScore();
    }
  });

  return (<>
    <AppShellView
      audioRunning={audioRunning} audioStarting={audioStarting} ctxState={audio.ctxState}
      presetId={presetId} mobileMode={mobileMode}
      chooseMobileMode={chooseMobileMode} onSavePreset={onSavePreset}
      onRollback={undo} onRedo={redo} onNew={onNew}
      onDeletePreset={onDeletePreset} onRenamePreset={onRenamePreset} onResetAll={onResetAll}
      onToggleLayout={onToggleLayout} onOpenAdmin={openAdmin}
      onPlay={() => { setAudioStarting(true); void evalScore(); }} onStop={() => { void stopAudio(); }}
    />
    <InputFAB />
  </>);
}

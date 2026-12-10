// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
import { useAppBootstrap, type AudioRuntime } from './useAppBootstrap';
import { useAutoSave } from './useAutoSave';

export type { AudioRuntime };

export const useBootstrap = (): AudioRuntime => {
  useAutoSave();
  return useAppBootstrap();
};

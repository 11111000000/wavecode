// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 ООО «Сибирские ресурсы»
export { cleanLogArgs } from './cleanLogArgs';
export {
  logger,
  MAX_LOG_ENTRIES,
  type LogLevel,
  type LogEntry,
  type LogSink,
} from './logger';
export {
  shouldEmit,
  type ThrottleConfig,
  type ThrottleResult,
} from './throttle';
export {
  loadPersistedErrors,
  savePersistedErrors,
  clearPersistedErrors,
  PERSISTED_ENTRY_LIMIT,
  PERSISTED_KEY,
} from './idbBuffer';
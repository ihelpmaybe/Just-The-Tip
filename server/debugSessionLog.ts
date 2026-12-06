/** No-op — former agent session file/ingest logger removed from product builds. */
export function agentLog(
  _location: string,
  _message: string,
  _data: Record<string, unknown> = {},
  _hypothesisId = '',
  _runId = 'emu-session',
) {
  /* intentionally empty */
}

import {
  handleCodexRequest,
  type CodexFunctionContext,
} from '../../../../../packages/codex-core/src/cloudflare/codexHandler';

export const onRequestGet = (context: CodexFunctionContext) =>
  handleCodexRequest(context, 'scheherazade', 'meta');

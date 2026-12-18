import {
  handleAudioRequest,
  type AudioFunctionContext,
} from '../../../../packages/codex-core/src/cloudflare/audioHandler';

export const onRequestPost = (context: AudioFunctionContext) =>
  handleAudioRequest(context, {
    gameSlug: 'scheherazade',
    voiceName: 'Vindemiatrix',
    stylePrompt:
      'Read this Arabian Nights tale aloud in a warm, captivating, measured fireside storyteller voice, rich and evocative:',
  });

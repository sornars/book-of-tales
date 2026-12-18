import {
  handleAudioRequest,
  type AudioFunctionContext,
} from '../../../../packages/codex-core/src/cloudflare/audioHandler';

export const onRequestPost = (context: AudioFunctionContext) =>
  handleAudioRequest(context, {
    gameSlug: 'futureking',
    voiceName: 'Charon',
    stylePrompt:
      'Read this Arthurian chronicle passage aloud in a measured, rich British storyteller voice, steady and atmospheric:',
  });

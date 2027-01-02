import {
  handleAudioRequest,
  type AudioFunctionContext,
} from '../../../../packages/codex-core/src/cloudflare/audioHandler';

export const onRequestPost = (context: AudioFunctionContext) =>
  handleAudioRequest(context, {
    gameSlug: 'futureking',
    voiceName: 'Charon',
    stylePrompt:
      'Read this Arthurian chronicle passage aloud at a slightly quicker, natural British storyteller pace—rich, atmospheric, and fluid, without lingering pauses:',
  });

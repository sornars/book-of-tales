import {
  handleAudioRequest,
  type AudioFunctionContext,
} from '../../../../packages/codex-core/src/cloudflare/audioHandler';

export const onRequestPost = (context: AudioFunctionContext) =>
  handleAudioRequest(context, {
    gameSlug: 'scheherazade',
    voiceName: 'Sulafat',
    stylePrompt:
      'Read this Arabian Nights tale aloud at a slightly quicker, natural storyteller pace—warm, captivating, and fluid, without lingering pauses:',
  });

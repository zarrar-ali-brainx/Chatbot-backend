import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class TtsService {
  private readonly logger = new Logger(TtsService.name);
  private openai: OpenAI;

  constructor(private readonly configService: ConfigService) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('app.openai.apiKey'),
    });
  }

  /**
   * Synthesize speech from text using OpenAI TTS
   */
  async synthesizeSpeech(text: string): Promise<Buffer> {
    try {
      const model = this.configService.get<string>('app.openai.ttsModel') || 'tts-1';
      const voice = this.configService.get<string>('app.openai.ttsVoice') || 'alloy';

      const mp3 = await this.openai.audio.speech.create({
        model: model,
        voice: voice as 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer',
        input: text,
      });

      const buffer = Buffer.from(await mp3.arrayBuffer());
      return buffer;
    } catch (error) {
      this.logger.error('Error synthesizing speech:', error);
      throw new Error('Failed to synthesize speech');
    }
  }

  /**
   * Synthesize speech and return as base64
   */
  async synthesizeSpeechBase64(text: string): Promise<string> {
    const buffer = await this.synthesizeSpeech(text);
    return buffer.toString('base64');
  }
}


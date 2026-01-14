import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

@Injectable()
export class SttService {
  private readonly logger = new Logger(SttService.name);
  private openai: OpenAI;

  constructor(private readonly configService: ConfigService) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('app.openai.apiKey'),
    });
  }

  /**
   * Transcribe audio buffer to text using OpenAI Whisper
   */
  async transcribeAudio(audioBuffer: Buffer, mimeType: string = 'audio/webm'): Promise<string> {
    let tempFilePath: string | null = null;
    
    try {
      // Normalize mimeType - remove codec information (e.g., 'audio/webm;codecs=opus' -> 'audio/webm')
      const normalizedMimeType = mimeType.split(';')[0].trim();
      
      // Determine file extension based on normalized mime type
      let extension = 'webm'; // default
      if (normalizedMimeType.includes('webm')) {
        extension = 'webm';
      } else if (normalizedMimeType.includes('mp3') || normalizedMimeType.includes('mpeg')) {
        extension = 'mp3';
      } else if (normalizedMimeType.includes('wav')) {
        extension = 'wav';
      } else if (normalizedMimeType.includes('ogg') || normalizedMimeType.includes('oga')) {
        extension = 'ogg';
      } else if (normalizedMimeType.includes('m4a') || normalizedMimeType.includes('mp4')) {
        extension = 'm4a';
      } else if (normalizedMimeType.includes('flac')) {
        extension = 'flac';
      }
      
      // Create a temporary file with correct extension
      tempFilePath = path.join(os.tmpdir(), `audio-${Date.now()}-${Math.random().toString(36).substring(7)}.${extension}`);
      fs.writeFileSync(tempFilePath, audioBuffer);

      this.logger.debug(`Transcribing audio: ${audioBuffer.length} bytes, original type: ${mimeType}, normalized: ${normalizedMimeType}, extension: ${extension}, temp file: ${tempFilePath}`);

      // Use file path directly - OpenAI SDK accepts file paths or ReadStream
      // The file extension is important for OpenAI to detect the format
      const fileStream = fs.createReadStream(tempFilePath);

      const transcription = await this.openai.audio.transcriptions.create({
        file: fileStream,
        model: this.configService.get<string>('app.openai.whisperModel') || 'whisper-1',
        language: 'en',
      });

      this.logger.debug(`Transcription result: ${transcription.text}`);
      return transcription.text;
    } catch (error) {
      this.logger.error('Error transcribing audio:', error);
      this.logger.error('Error details:', {
        message: error?.message,
        stack: error?.stack,
        name: error?.name,
      });
      throw new Error(`Failed to transcribe audio: ${error?.message || 'Unknown error'}`);
    } finally {
      // Clean up temporary file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (cleanupError) {
          this.logger.warn(`Failed to delete temp file ${tempFilePath}:`, cleanupError);
        }
      }
    }
  }

  /**
   * Transcribe base64 audio data
   */
  async transcribeBase64Audio(base64Data: string, mimeType: string = 'audio/webm'): Promise<string> {
    try {
      // Validate input
      if (!base64Data || base64Data.length < 100) {
        throw new Error('Audio data too small or empty');
      }

      // Remove data URL prefix if present
      const base64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
      
      // Validate base64 string
      if (!/^[A-Za-z0-9+/=]*$/.test(base64)) {
        throw new Error('Invalid base64 audio data');
      }

      const audioBuffer = Buffer.from(base64, 'base64');
      
      // Validate buffer size
      if (audioBuffer.length < 1024) {
        throw new Error('Audio buffer too small (likely empty/silent chunk)');
      }

      return this.transcribeAudio(audioBuffer, mimeType);
    } catch (error) {
      this.logger.error('Error transcribing base64 audio:', error);
      throw new Error(`Failed to transcribe audio: ${error.message || 'Unknown error'}`);
    }
  }
}


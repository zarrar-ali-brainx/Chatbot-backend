import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CallSession } from '../../entities/call-session.entity';
import { ChatSession } from '../../entities/chat-session.entity';
import { ChatMessage } from '../../entities/chat-message.entity';
import { SttService } from './services/stt.service';
import { TtsService } from './services/tts.service';
import { RagChatService } from '../chat/services/rag-chat.service';

@Injectable()
export class CallService {
  private readonly logger = new Logger(CallService.name);
  private activeCalls = new Map<number, CallSession>(); // userId -> CallSession

  constructor(
    @InjectRepository(CallSession)
    private readonly callSessionRepository: Repository<CallSession>,
    @InjectRepository(ChatSession)
    private readonly chatSessionRepository: Repository<ChatSession>,
    @InjectRepository(ChatMessage)
    private readonly messageRepository: Repository<ChatMessage>,
    private readonly sttService: SttService,
    private readonly ttsService: TtsService,
    private readonly ragChatService: RagChatService,
  ) {}

  /**
   * Start a new call session
   */
  async startCall(userId: number, chatSessionId?: number): Promise<CallSession> {
    // End any existing call for this user
    const existingCall = this.activeCalls.get(userId);
    if (existingCall) {
      await this.endCall(existingCall.id, userId);
    }

    // Get or create chat session
    let chatSession: ChatSession | null = null;
    if (chatSessionId) {
      chatSession = await this.chatSessionRepository.findOne({
        where: { id: chatSessionId, user_id: userId },
      });
    }

    if (!chatSession) {
      // Create new chat session for RAG
      chatSession = this.chatSessionRepository.create({
        user_id: userId,
        chat_type: 'custom',
        session_name: 'Voice Call',
      });
      chatSession = await this.chatSessionRepository.save(chatSession);
    }

    // Create call session
    const callSession = this.callSessionRepository.create({
      user_id: userId,
      session_id: chatSession.id,
      started_at: new Date(),
      status: 'active',
    });

    const savedCallSession = await this.callSessionRepository.save(callSession);
    this.activeCalls.set(userId, savedCallSession);

    this.logger.log(`Call session ${savedCallSession.id} started for user ${userId}`);
    return savedCallSession;
  }

  /**
   * Process audio chunk: STT -> RAG -> TTS
   */
  async processAudioChunk(
    callSessionId: number,
    userId: number,
    audioData: string,
    mimeType: string = 'audio/webm',
  ): Promise<{ transcription: string; audioResponse: string; response: string }> {
    const callSession = await this.callSessionRepository.findOne({
      where: { id: callSessionId, user_id: userId },
    });

    if (!callSession) {
      throw new NotFoundException('Call session not found');
    }

    // Step 1: Speech-to-Text
    this.logger.log(`Processing audio chunk for call ${callSessionId}, mimeType: ${mimeType}, data length: ${audioData.length}`);
    let transcription: string;
    try {
      transcription = await this.sttService.transcribeBase64Audio(audioData, mimeType);
    } catch (error) {
      this.logger.error(`STT failed for call ${callSessionId}:`, error.message);
      throw error; // Re-throw to stop the flow
    }

    if (!transcription || transcription.trim().length === 0) {
      this.logger.warn(`Empty transcription for call ${callSessionId}`);
      throw new Error('No speech detected in audio');
    }
    
    this.logger.log(`Transcription successful for call ${callSessionId}: "${transcription}"`);

    // Step 2: Save user message
    const userMessage = this.messageRepository.create({
      content: transcription,
      role: 'user',
      session_id: callSession.session_id,
      user_id: userId,
    });
    await this.messageRepository.save(userMessage);

    // Step 3: Get RAG response
    const ragResponse = await this.ragChatService.getResponse(transcription, userId);

    // Step 4: Save AI response
    const aiMessage = this.messageRepository.create({
      content: ragResponse.response,
      role: 'assistant',
      session_id: callSession.session_id,
      user_id: userId,
      metadata: { sources: ragResponse.sources },
    });
    await this.messageRepository.save(aiMessage);

    // Step 5: Text-to-Speech
    const audioResponse = await this.ttsService.synthesizeSpeechBase64(ragResponse.response);

    // Update transcript
    const currentTranscript = callSession.transcript || '';
    callSession.transcript = `${currentTranscript}\nUser: ${transcription}\nAI: ${ragResponse.response}`;
    await this.callSessionRepository.save(callSession);

    return {
      transcription,
      audioResponse,
      response: ragResponse.response,
    };
  }

  /**
   * End call session
   */
  async endCall(callSessionId: number, userId: number): Promise<CallSession> {
    const callSession = await this.callSessionRepository.findOne({
      where: { id: callSessionId, user_id: userId },
    });

    if (!callSession) {
      throw new NotFoundException('Call session not found');
    }

    const endedAt = new Date();
    const duration = Math.floor((endedAt.getTime() - callSession.started_at.getTime()) / 1000);

    callSession.ended_at = endedAt;
    callSession.duration = duration;
    callSession.status = 'ended';

    const savedCallSession = await this.callSessionRepository.save(callSession);
    this.activeCalls.delete(userId);

    this.logger.log(`Call session ${callSessionId} ended. Duration: ${duration}s`);
    return savedCallSession;
  }

  /**
   * Get active call for user
   */
  getActiveCall(userId: number): CallSession | undefined {
    return this.activeCalls.get(userId);
  }

  /**
   * Get call history for user
   */
  async getCallHistory(userId: number): Promise<CallSession[]> {
    return this.callSessionRepository.find({
      where: { user_id: userId },
      order: { started_at: 'DESC' },
      take: 50,
    });
  }
}


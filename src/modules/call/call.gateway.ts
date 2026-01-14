import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CallService } from './call.service';

interface AuthenticatedSocket extends Socket {
  userId?: number;
  handshake: Socket['handshake'] & {
    auth?: { token?: string };
    headers?: { authorization?: string };
  };
}

@WebSocketGateway({
  namespace: '/call',
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
})
export class CallGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(CallGateway.name);

  constructor(
    private readonly callService: CallService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      // Authenticate via JWT token
      const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.replace('Bearer ', '');
      
      if (!token) {
        this.logger.warn(`Connection rejected: No token provided for client ${client.id}`);
        client.disconnect();
        return;
      }

      this.logger.debug(`Verifying token for client ${client.id}`);
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>('app.jwt.secret'),
      });

      // JWT payload uses 'sub' for user ID
      client.userId = payload.sub;
      this.logger.log(`Client connected: ${client.id} (User: ${payload.sub})`);
    } catch (error) {
      this.logger.error(`Connection error for client ${client.id}:`, error.message || error);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    if (client.userId) {
      // End any active call
      const activeCall = this.callService.getActiveCall(client.userId);
      if (activeCall) {
        this.callService.endCall(activeCall.id, client.userId);
      }
    }
  }

  @SubscribeMessage('call:start')
  async handleCallStart(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { chatSessionId?: number },
  ) {
    if (!client.userId) {
      client.emit('call:error', { message: 'Unauthorized' });
      return;
    }

    try {
      const callSession = await this.callService.startCall(client.userId, data.chatSessionId);
      client.emit('call:ready', {
        callSessionId: callSession.id,
        message: 'Call started',
      });
    } catch (error) {
      this.logger.error('Error starting call:', error);
      client.emit('call:error', { message: 'Failed to start call' });
    }
  }

  @SubscribeMessage('call:audio-chunk')
  async handleAudioChunk(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { callSessionId: number; audioData: string; mimeType?: string },
  ) {
    if (!client.userId) {
      client.emit('call:error', { message: 'Unauthorized' });
      return;
    }

    try {
      // Validate audio data
      if (!data.audioData || data.audioData.length < 100) {
        this.logger.debug(`Skipping small/empty audio chunk: ${data.audioData?.length || 0} bytes`);
        return; // Silently skip empty/small chunks
      }

      // Normalize mimeType
      const mimeType = data.mimeType || 'audio/webm';
      this.logger.debug(`Processing audio chunk: ${data.audioData.length} bytes, mimeType: ${mimeType}`);

      // Send processing indicator
      client.emit('call:processing', { message: 'Processing audio...' });

      const result = await this.callService.processAudioChunk(
        data.callSessionId,
        client.userId,
        data.audioData,
        mimeType,
      );

      // Send transcription (optional, for UI display)
      client.emit('call:transcription', {
        transcription: result.transcription,
        response: result.response,
      });

      // Send audio response
      client.emit('call:audio-response', {
        audioData: result.audioResponse,
        mimeType: 'audio/mpeg',
      });
    } catch (error) {
      // Only log and emit errors for unexpected failures
      // Format errors might be transient (e.g., first chunk might be malformed)
      const errorMessage = error.message || 'Failed to process audio';
      
      // Don't show format errors to user if they're likely transient
      if (errorMessage.includes('Invalid file format') || errorMessage.includes('Failed to transcribe')) {
        this.logger.warn(`Transcription error (may be transient): ${errorMessage}`);
        // Don't emit error to frontend for format issues - let subsequent chunks handle it
        return;
      }
      
      this.logger.error('Error processing audio chunk:', error);
      client.emit('call:error', { message: errorMessage });
    }
  }

  @SubscribeMessage('call:end')
  async handleCallEnd(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { callSessionId: number },
  ) {
    if (!client.userId) {
      return;
    }

    try {
      const callSession = await this.callService.endCall(data.callSessionId, client.userId);
      client.emit('call:ended', {
        callSessionId: callSession.id,
        duration: callSession.duration,
      });
    } catch (error) {
      this.logger.error('Error ending call:', error);
      client.emit('call:error', { message: 'Failed to end call' });
    }
  }
}


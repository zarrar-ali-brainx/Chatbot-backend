import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './user.entity';
import { ChatSession } from './chat-session.entity';

@Entity('call_sessions')
export class CallSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id' })
  user_id: number;

  @Column({ name: 'session_id', nullable: true })
  session_id: number;

  @Column({ type: 'timestamp', name: 'started_at' })
  started_at: Date;

  @Column({ type: 'timestamp', name: 'ended_at', nullable: true })
  ended_at: Date;

  @Column({ type: 'int', nullable: true })
  duration: number; // in seconds

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status: 'active' | 'ended' | 'failed';

  @Column({ type: 'text', nullable: true })
  transcript: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => ChatSession, { nullable: true })
  @JoinColumn({ name: 'session_id' })
  chatSession: ChatSession;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}


import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ClassChatService } from './class-chat.service';

interface SocketUser {
  userId: number;
  tenantId: number;
  roleCode: string;
  email: string;
}

/**
 * docs/huongdanxaydung.md: "Socket.IO gateway ở đây" — the first module that
 * actually needs realtime. JWT is verified once on connect (handshake.auth.token),
 * not per-message; class membership is re-checked per action against the DB.
 */
const corsOrigin = (process.env.CORS_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim());

@WebSocketGateway({ cors: { origin: corsOrigin, credentials: true }, namespace: '/class-chat' })
export class ClassChatGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ClassChatGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly classChatService: ClassChatService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) throw new Error('missing token');
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
      const user: SocketUser = {
        userId: payload.sub,
        tenantId: payload.tenantId,
        roleCode: payload.roleCode,
        email: payload.email,
      };
      client.data.user = user;
    } catch {
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect(true);
    }
  }

  @SubscribeMessage('join_class')
  async handleJoinClass(@ConnectedSocket() client: Socket, @MessageBody() data: { classId: number }) {
    const user: SocketUser | undefined = client.data.user;
    if (!user) return;
    try {
      await this.classChatService.assertMember(data.classId, user.userId, user.roleCode);
      await client.join(`class:${data.classId}`);
      client.emit('joined_class', { classId: data.classId });
    } catch {
      client.emit('error', { message: 'Bạn không thuộc lớp học này' });
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { classId: number; content: string },
  ) {
    const user: SocketUser | undefined = client.data.user;
    if (!user) return;
    try {
      const message = await this.classChatService.sendMessage(
        data.classId,
        user.userId,
        user.roleCode,
        data.content,
      );
      this.server.to(`class:${data.classId}`).emit('new_message', message);
    } catch {
      client.emit('error', { message: 'Không gửi được tin nhắn' });
    }
  }

  @SubscribeMessage('pin_message')
  async handlePinMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { classId: number; messageId: number },
  ) {
    const user: SocketUser | undefined = client.data.user;
    if (!user) return;
    try {
      const message = await this.classChatService.pinMessage(
        data.classId,
        data.messageId,
        user.userId,
        user.roleCode,
      );
      this.server.to(`class:${data.classId}`).emit('message_pinned', message);
    } catch {
      client.emit('error', { message: 'Không ghim được tin nhắn' });
    }
  }

  @SubscribeMessage('delete_message')
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { classId: number; messageId: number },
  ) {
    const user: SocketUser | undefined = client.data.user;
    if (!user) return;
    try {
      const message = await this.classChatService.deleteMessage(
        data.classId,
        data.messageId,
        user.userId,
        user.roleCode,
      );
      this.server.to(`class:${data.classId}`).emit('message_deleted', { id: message.id });
    } catch {
      client.emit('error', { message: 'Không xóa được tin nhắn' });
    }
  }
}

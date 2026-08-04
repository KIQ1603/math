import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const corsOrigin = (process.env.CORS_ORIGIN ?? 'http://localhost:3000').split(',').map((o) => o.trim());

/**
 * Pushes newly created notifications to their owner the instant they're
 * created, instead of making the client wait out its polling interval.
 * Mirrors ClassChatGateway's JWT-on-connect pattern, but there's no explicit
 * "join" message here — each socket is auto-joined to its own `user:{id}`
 * room right on connect, since a user only ever needs their own notifications.
 */
@WebSocketGateway({ cors: { origin: corsOrigin, credentials: true }, namespace: '/notifications' })
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token as string | undefined;
      if (!token) throw new Error('missing token');
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
      await client.join(`user:${payload.sub}`);
    } catch {
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect(true);
    }
  }

  /** Called by NotificationsService right after persisting a new row —
   * a no-op (no connected socket) if the user isn't currently online. */
  pushToUser(userId: number, notification: unknown) {
    this.server?.to(`user:${userId}`).emit('notification', notification);
  }
}

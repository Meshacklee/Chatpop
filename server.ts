import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

async function startServer() {
  const app = express();
  app.use(express.json());
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Socket.io for typing indicators and online presence
  const activeUsers = new Map<string, string>(); // userId -> socketId

  io.on('connection', (socket) => {
    socket.on('register', (userId: string) => {
      activeUsers.set(userId, socket.id);
      socket.join(`user:${userId}`);
      io.emit('user-status', { userId, status: 'online' });
    });

    socket.on('typing', ({ roomId, userId, isTyping }: { roomId: string, userId: string, isTyping: boolean }) => {
      socket.to(`room:${roomId}`).emit('typing-indicator', { roomId, userId, isTyping });
    });

    socket.on('join-room', (roomId: string) => {
      socket.join(`room:${roomId}`);
    });

    socket.on('leave-room', (roomId: string) => {
      socket.to(`room:${roomId}`).emit('typing-indicator', { roomId, userId: Array.from(activeUsers.entries()).find(([u, s]) => s === socket.id)?.[0], isTyping: false });
      socket.leave(`room:${roomId}`);
    });

    socket.on('disconnect', () => {
      let disconnectedUser: string | undefined;
      for (const [userId, socketId] of activeUsers.entries()) {
        if (socketId === socket.id) {
          disconnectedUser = userId;
          activeUsers.delete(userId);
          break;
        }
      }
      if (disconnectedUser) {
        io.emit('user-status', { userId: disconnectedUser, status: 'offline' });
      }
    });
  });

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', activeUsers: activeUsers.size });
  });

  app.post('/api/invite', async (req, res) => {
    const { email, inviterName, inviteLink } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    if (!resend) {
      console.warn('RESEND_API_KEY is not configured. Email will not be sent.');
      return res.status(500).json({ 
        error: 'Email service not configured', 
        simulated: true, 
        message: `In a real environment, an email would be sent to ${email} with link: ${inviteLink}` 
      });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: 'ChatPoP <onboarding@resend.dev>',
        to: [email],
        subject: `Transmission Invitation from ${inviterName}`,
        html: `
          <div style="font-family: 'Courier New', Courier, monospace; background-color: #0c0c0c; color: #ffffff; padding: 40px; border: 2px solid #2a2a2a;">
            <h1 style="color: #00ff41; font-style: italic; text-transform: uppercase;">ChatPoP Protocol Handshake</h1>
            <p style="text-transform: uppercase; font-size: 12px; color: #888888;">Identity <strong>${inviterName}</strong> has requested a secure uplink with your node.</p>
            <div style="margin: 40px 0; padding: 20px; border: 1px dashed #00ff41; background-color: rgba(0, 255, 65, 0.05);">
              <p style="font-size: 14px; margin-bottom: 20px;">Use the following handshake link to initialize your channel:</p>
              <a href="${inviteLink}" style="display: block; padding: 15px; background-color: #00ff41; color: #000000; text-decoration: none; font-weight: bold; text-align: center; text-transform: uppercase;">Initialize Uplink</a>
            </div>
            <p style="font-size: 10px; color: #444444; text-transform: uppercase;">AES-256_VERIFIED | E2EE_ENFORCED</p>
          </div>
        `,
      });

      if (error) {
        return res.status(400).json({ error });
      }

      res.status(200).json({ success: true, data });
    } catch (err) {
      console.error('Error sending email:', err);
      res.status(500).json({ error: 'Failed to send invitation email' });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ChatPoP server running at http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);

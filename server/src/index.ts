import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { apiRouter } from './routes.js';
import { RoomManager } from './roomManager.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api', apiRouter);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const roomManager = new RoomManager();

wss.on('connection', (ws) => {
  ws.on('message', (data) => {
    roomManager.handleMessage(ws, data.toString());
  });
  ws.on('close', () => {
    roomManager.handleDisconnect(ws);
  });
});

server.listen(PORT, () => {
  console.log(`S-Defence server listening on http://localhost:${PORT}`);
});

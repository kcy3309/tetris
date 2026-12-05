// ==================== Tetris 線上對戰中繼伺服器 ====================
// 部署：fnOS NAS Docker（見 Dockerfile / 部署說明.md）
// 協議：WebSocket + JSON
//   客戶端 → 伺服器：create / join / leave / <遊戲事件原樣轉發>
//   伺服器 → 客戶端：created / joined / peer_joined / peer_rejoined / peer_left / error
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '5678', 10);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  // 排除易混淆字 0/O/1/I
const CODE_LEN = 5;
const ROOM_TTL = 5 * 60 * 1000;      // 空房保留 5 分鐘（其間可重新加入）
const MAX_MSG = 64 * 1024;           // 單則消息上限 64KB

const wss = new WebSocketServer({ port: PORT, maxPayload: MAX_MSG });
const rooms = new Map();
const cleanupTimers = new Map();

function log(...a) { console.log(new Date().toISOString(), ...a); }

function genCode() {
    let code;
    do {
        code = '';
        for (let i = 0; i < CODE_LEN; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    } while (rooms.has(code));
    return code;
}

function send(ws, obj) {
    if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); } catch (e) {} }
}

function livePlayers(room) {
    return room.players.filter(p => p && p.readyState === 1);
}

function scheduleRoomCleanup(room) {
    if (cleanupTimers.has(room.code)) return;
    const t = setTimeout(() => {
        cleanupTimers.delete(room.code);
        const r = rooms.get(room.code);
        if (r && livePlayers(r).length === 0) rooms.delete(r.code);
    }, ROOM_TTL);
    cleanupTimers.set(room.code, t);
}

function cancelRoomCleanup(code) {
    const t = cleanupTimers.get(code);
    if (t) { clearTimeout(t); cleanupTimers.delete(code); }
}

function leaveRoom(ws, notify = true) {
    const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
    if (!room) return;
    const idx = room.players.indexOf(ws);
    if (idx >= 0) room.players[idx] = null;
    ws.roomCode = null;
    const others = livePlayers(room);
    if (notify && others.length > 0) send(others[0], { type: 'peer_left' });
    if (others.length === 0) scheduleRoomCleanup(room);
}

function handleMsg(ws, msg) {
    switch (msg.type) {
        case 'create': {
            leaveRoom(ws, false);
            const code = genCode();
            rooms.set(code, { code, players: [ws, null] });
            cancelRoomCleanup(code);
            ws.roomCode = code;
            send(ws, { type: 'created', code });
            log(`房间 ${code} 建立`);
            break;
        }
        case 'join': {
            const code = String(msg.code || '').toUpperCase().trim();
            const room = rooms.get(code);
            if (!room) { send(ws, { type: 'error', message: '找不到房間，請確認房號' }); return; }
            leaveRoom(ws, false);
            // 找可加入的槽位：空槽 或 断線槽（重新加入）
            let slot = -1, isRejoin = false;
            for (let i = 0; i < 2; i++) {
                const p = room.players[i];
                if (p === null) { slot = i; break; }
                if (p !== ws && p.readyState !== 1) { slot = i; isRejoin = true; break; }
                if (p === ws) { slot = i; isRejoin = true; break; }
            }
            if (slot < 0) { send(ws, { type: 'error', message: '房間已滿' }); return; }
            room.players[slot] = ws;
            ws.roomCode = code;
            cancelRoomCleanup(code);
            send(ws, { type: 'joined', code, slot });
            const other = room.players.find(p => p && p !== ws && p.readyState === 1);
            if (other) send(other, isRejoin ? { type: 'peer_rejoined', slot } : { type: 'peer_joined', slot });
            log(`玩家加入房间 ${code} slot=${slot}${isRejoin ? '（重新加入）' : ''}`);
            break;
        }
        case 'leave': {
            const code = ws.roomCode;
            leaveRoom(ws);
            if (code) log(`玩家離開房间 ${code}`);
            break;
        }
        default: {
            // 遊戲事件：原樣轉發給房間內對手
            if (!ws.roomCode) return;
            const room = rooms.get(ws.roomCode);
            if (!room) return;
            const other = room.players.find(p => p && p !== ws && p.readyState === 1);
            if (other) { try { other.send(JSON.stringify(msg)); } catch (e) {} }
        }
    }
}

wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.roomCode = null;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data) => {
        let msg;
        try { msg = JSON.parse(data.toString()); } catch (e) { return; }
        if (!msg || typeof msg.type !== 'string') return;
        try { handleMsg(ws, msg); } catch (e) { log('handle error:', e.message); }
    });
    ws.on('close', () => { leaveRoom(ws); });
    ws.on('error', () => {});
});

// 心跳：15 秒 ping，無回應即清除死連線
const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
        if (!ws.isAlive) { try { ws.terminate(); } catch (e) {} return; }
        ws.isAlive = false;
        try { ws.ping(); } catch (e) {}
    });
}, 15000);

wss.on('close', () => clearInterval(heartbeat));

log(`Tetris relay server 启动，监听端口 ${PORT}`);

module.exports = { wss, rooms };

if (require.main === module) {
    // 直接執行：常駐模式
}
// lib/signaling.js

const SIGNALING_URL = "ws://localhost:8080";

export function createSignalingConnection(role, handlers) {
  const ws = new WebSocket(SIGNALING_URL);

  ws.onopen = () => {
    console.log("✅ Conectado al signaling server");
    // Registrar rol inmediatamente
    ws.send(JSON.stringify({ type: "register", role }));
  };

  ws.onmessage = (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch (e) {
      console.error("❌ Mensaje inválido del servidor");
      return;
    }

    console.log("📨 Mensaje recibido:", msg.type);

    switch (msg.type) {
      case "peer-ready":
        handlers.onPeerReady?.();
        break;
      case "offer":
        handlers.onOffer?.(msg.sdp);
        break;
      case "answer":
        handlers.onAnswer?.(msg.sdp);
        break;
      case "ice-candidate":
        handlers.onIceCandidate?.(msg.candidate);
        break;
      case "peer-disconnected":
        handlers.onPeerDisconnected?.();
        break;
      case "error":
        console.error("❌ Error del servidor:", msg.message);
        break;
      default:
        console.warn("⚠️ Mensaje desconocido:", msg.type);
    }
  };

  ws.onclose = () => {
    console.log("🔴 Desconectado del signaling server");
    handlers.onDisconnected?.();
  };

  ws.onerror = (err) => {
    console.error("❌ Error WebSocket:", err);
  };

  // Métodos para enviar mensajes
  const send = {
    offer: (sdp) => ws.send(JSON.stringify({ type: "offer", sdp })),
    answer: (sdp) => ws.send(JSON.stringify({ type: "answer", sdp })),
    iceCandidate: (candidate) =>
      ws.send(JSON.stringify({ type: "ice-candidate", candidate })),
  };

  return { ws, send };
}

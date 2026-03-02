// lib/webrtc.js

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function createPeerConnection(onIceCandidate, onTrack, onDataChannel) {
  const pc = new RTCPeerConnection(ICE_SERVERS);

  // Cuando se descubren ICE candidates, los enviamos al servidor de señalización
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      onIceCandidate(event.candidate);
    }
  };

  // Cuando llega el stream de video (solo en el monitor)
  pc.ontrack = (event) => {
    onTrack?.(event.streams[0]);
  };

  // Cuando llega un DataChannel (solo en el monitor)
  pc.ondatachannel = (event) => {
    onDataChannel?.(event.channel);
  };

  // Log de cambios de estado de conexión
  pc.onconnectionstatechange = () => {
    console.log("🔗 Estado de conexión:", pc.connectionState);
  };

  pc.oniceconnectionstatechange = () => {
    console.log("🧊 ICE state:", pc.iceConnectionState);
  };

  return pc;
}

export async function createOffer(pc, send) {
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  send.offer(offer);
  console.log("📤 Offer creado y enviado");
}

export async function handleOffer(pc, sdp, send) {
  await pc.setRemoteDescription(new RTCSessionDescription(sdp));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  send.answer(answer);
  console.log("📤 Answer creado y enviado");
}

export async function handleAnswer(pc, sdp) {
  await pc.setRemoteDescription(new RTCSessionDescription(sdp));
  console.log("✅ Answer recibido y aplicado");
}

export async function handleIceCandidate(pc, candidate) {
  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (e) {
    console.error("❌ Error agregando ICE candidate:", e);
  }
}

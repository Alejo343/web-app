"use client";

import { useEffect, useRef, useState } from "react";
import { createSignalingConnection } from "@/lib/signaling";
import {
  createPeerConnection,
  createOffer,
  handleAnswer,
  handleIceCandidate,
} from "@/lib/webrtc";

export default function CameraPage() {
  const videoRef = useRef(null);
  const pcRef = useRef(null);
  const sendRef = useRef(null);
  const dataChannelRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("Iniciando...");
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let pc;

    async function init() {
      // 1. Obtener stream de la webcam
      setStatus("Accediendo a la cámara...");
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        videoRef.current.srcObject = stream;
        setStatus("Cámara lista. Conectando al servidor...");
      } catch (e) {
        setStatus("❌ No se pudo acceder a la cámara");
        return;
      }

      // 2. Conectar al signaling server
      const { ws, send } = createSignalingConnection("camera", {
        onPeerReady: async () => {
          setStatus("Monitor conectado. Iniciando WebRTC...");

          // 3. Crear PeerConnection
          pc = createPeerConnection(
            (candidate) => send.iceCandidate(candidate),
            null, // la cámara no recibe video
            (channel) => setupDataChannel(channel),
          );
          pcRef.current = pc;
          sendRef.current = send;

          // 4. Crear DataChannel para anotaciones
          const dataChannel = pc.createDataChannel("annotations");
          dataChannelRef.current = dataChannel;
          setupDataChannel(dataChannel);

          // 5. Agregar stream de video a la conexión
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));

          // 6. Crear y enviar Offer
          await createOffer(pc, send);
          setStatus("Esperando respuesta del monitor...");
        },

        onAnswer: async (sdp) => {
          await handleAnswer(pc, sdp);
          setStatus("✅ Conexión establecida");
          setConnected(true);
        },

        onIceCandidate: async (candidate) => {
          await handleIceCandidate(pc, candidate);
        },

        onPeerDisconnected: () => {
          setStatus("⚠️ Monitor desconectado");
          setConnected(false);
        },
      });
    }

    function setupDataChannel(channel) {
      channel.onopen = () => console.log("✅ DataChannel abierto");
      channel.onclose = () => console.log("🔴 DataChannel cerrado");
      channel.onmessage = (event) => {
        // Recibir anotaciones del monitor y dibujarlas
        try {
          const data = JSON.parse(event.data);
          drawAnnotation(data);
        } catch (e) {
          console.error("Error parsing annotation:", e);
        }
      };
    }

    function drawAnnotation(data) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");

      ctx.strokeStyle = "#00FF00";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";

      if (data.type === "start") {
        ctx.beginPath();
        ctx.moveTo(data.x * canvas.width, data.y * canvas.height);
      } else if (data.type === "draw") {
        ctx.lineTo(data.x * canvas.width, data.y * canvas.height);
        ctx.stroke();
      } else if (data.type === "clear") {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    init();

    return () => {
      pcRef.current?.close();
    };
  }, []);

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-900 gap-4">
      <h1 className="text-2xl font-bold text-white">📹 Vista Cámara</h1>

      <div
        className="text-sm px-4 py-2 rounded-full font-medium"
        style={{
          backgroundColor: connected ? "#16a34a" : "#374151",
          color: "white",
        }}
      >
        {status}
      </div>

      <div className="relative w-[640px] h-[480px]">
        {/* Video de la webcam */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover rounded-xl"
        />
        {/* Canvas para mostrar anotaciones recibidas */}
        <canvas
          ref={canvasRef}
          width={640}
          height={480}
          className="absolute top-0 left-0 w-full h-full rounded-xl pointer-events-none"
        />
      </div>

      <p className="text-gray-500 text-sm">
        Las anotaciones del monitor aparecerán sobre el video
      </p>
    </main>
  );
}

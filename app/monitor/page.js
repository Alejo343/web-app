"use client";

import { useEffect, useRef, useState } from "react";
import { createSignalingConnection } from "@/lib/signaling";
import {
  createPeerConnection,
  handleOffer,
  handleIceCandidate,
} from "@/lib/webrtc";

export default function MonitorPage() {
  const videoRef = useRef(null);
  const pcRef = useRef(null);
  const dataChannelRef = useRef(null);
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const [status, setStatus] = useState("Conectando al servidor...");
  const [connected, setConnected] = useState(false);
  const [tool, setTool] = useState("draw"); // 'draw' o 'clear'

  useEffect(() => {
    let pc;

    const { ws, send } = createSignalingConnection("monitor", {
      onPeerReady: () => {
        setStatus("Cámara conectada. Esperando video...");
      },

      onOffer: async (sdp) => {
        setStatus("Oferta recibida. Estableciendo conexión...");

        pc = createPeerConnection(
          (candidate) => send.iceCandidate(candidate),
          (stream) => {
            videoRef.current.srcObject = stream;
            // Intentar play directo
            videoRef.current.play().catch(() => {
              setStatus("▶️ Haz clic en el botón para ver el video");
            });
            setConnected(true);
          },
          null,
        );
        pcRef.current = pc;

        // Cuando llegue el DataChannel desde la cámara
        pc.ondatachannel = (event) => {
          dataChannelRef.current = event.channel;
          event.channel.onopen = () => console.log("✅ DataChannel abierto");
          event.channel.onclose = () => console.log("🔴 DataChannel cerrado");
        };

        await handleOffer(pc, sdp, send);
      },

      onIceCandidate: async (candidate) => {
        if (pc) await handleIceCandidate(pc, candidate);
      },

      onPeerDisconnected: () => {
        setStatus("⚠️ Cámara desconectada");
        setConnected(false);
      },
    });

    return () => {
      pcRef.current?.close();
    };
  }, []);

  // ─── Funciones de dibujo ──────────────────────────────────────

  function getCoords(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  }

  function sendAnnotation(data) {
    const channel = dataChannelRef.current;
    if (channel && channel.readyState === "open") {
      channel.send(JSON.stringify(data));
    }
  }

  function onPointerDown(e) {
    if (!connected) return;
    isDrawing.current = true;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoords(e, canvas);

    ctx.beginPath();
    ctx.moveTo(x * canvas.width, y * canvas.height);
    sendAnnotation({ type: "start", x, y });
  }

  function onPointerMove(e) {
    if (!isDrawing.current || !connected) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { x, y } = getCoords(e, canvas);

    ctx.strokeStyle = "#00FF00";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineTo(x * canvas.width, y * canvas.height);
    ctx.stroke();

    sendAnnotation({ type: "draw", x, y });
  }

  function onPointerUp() {
    isDrawing.current = false;
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sendAnnotation({ type: "clear" });
  }

  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-gray-900 gap-4">
      <h1 className="text-2xl font-bold text-white">🖥️ Vista Monitor</h1>

      <div
        className="text-sm px-4 py-2 rounded-full font-medium"
        style={{
          backgroundColor: connected ? "#1d4ed8" : "#374151",
          color: "white",
        }}
      >
        {status}
      </div>

      <div className="relative w-[640px] h-[480px]">
        {/* Video recibido desde la cámara */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover rounded-xl bg-black"
        />
        {/* Canvas para dibujar anotaciones */}
        <canvas
          ref={canvasRef}
          width={640}
          height={480}
          className="absolute top-0 left-0 w-full h-full rounded-xl"
          style={{ cursor: connected ? "crosshair" : "not-allowed" }}
          onMouseDown={onPointerDown}
          onMouseMove={onPointerMove}
          onMouseUp={onPointerUp}
          onMouseLeave={onPointerUp}
          onTouchStart={onPointerDown}
          onTouchMove={onPointerMove}
          onTouchEnd={onPointerUp}
        />
      </div>

      {/* Controles */}
      <div className="flex gap-4">
        <button
          onClick={() => videoRef.current?.play()}
          className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium transition"
        >
          ▶️ Iniciar video
        </button>

        <button
          onClick={clearCanvas}
          disabled={!connected}
          className="px-6 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white rounded-lg font-medium transition"
        >
          🗑️ Limpiar anotaciones
        </button>
      </div>

      <p className="text-gray-500 text-sm">
        {connected
          ? "Dibuja sobre el video para enviar anotaciones"
          : "Esperando conexión con la cámara..."}
      </p>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";

/**
 * Measures actual Socket.IO round-trip latency by pinging the server.
 */
export function LatencyBadge() {
  const [latency, setLatency] = useState<number | null>(null);

  useEffect(() => {
    const socket = io(window.location.origin, {
      transports: ["websocket", "polling"],
    });

    let attempts = 0;
    const latencies: number[] = [];

    function ping() {
      socket.emit("ping:latency", Date.now());
    }

    socket.on("pong:latency", (sentAt: number) => {
      const rtt = Date.now() - sentAt;
      latencies.push(rtt);
      attempts++;

      if (attempts >= 3) {
        // Average of pings
        const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
        setLatency(avg);
        socket.disconnect();
      } else {
        setTimeout(ping, 200);
      }
    });

    socket.on("connect", () => {
      setTimeout(ping, 100);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  if (latency === null) {
    return (
      <span style={{ fontFamily: "var(--font-display)" }} className="text-lg font-bold text-burnt">
        ...
      </span>
    );
  }

  return (
    <span style={{ fontFamily: "var(--font-display)" }} className="text-lg font-bold text-burnt">
      {latency}ms
    </span>
  );
}

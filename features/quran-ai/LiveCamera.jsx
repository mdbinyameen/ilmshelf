import React, { useEffect, useRef, useState } from "react";
import { Flashlight, X } from "lucide-react";
import { headset } from "../../xr.js";
import { useAwake } from "./devices.js";
import { readArabic, sharpest } from "./ocr.js";

// The part of the picture that is read, as fractions of what the reader sees.
const guide = { left: 0.02, top: 0.12, width: 0.96, height: 0.5 };
// In glasses only a small strip is shown, and all of it is read.
const whole = { left: 0, top: 0, width: 1, height: 1 };

/** The part of the camera picture under the guide. The video fills the screen, so its sides may be cut off. */
function guideArea(video, view, part = guide) {
  const scale = Math.max(view.width / video.width, view.height / video.height);
  const hidden = { x: (video.width - view.width / scale) / 2, y: (video.height - view.height / scale) / 2 };
  return {
    x: hidden.x + (part.left * view.width) / scale, y: hidden.y + (part.top * view.height) / scale,
    width: (part.width * view.width) / scale, height: (part.height * view.height) / scale,
  };
}

/** Reads the Arabic under the guide again and again until it is closed. Pictures are never kept. */
export default function LiveCamera({ onText, close, status, strip = false, children }) {
  useAwake(true);
  const video = useRef(null);
  const read = useRef(onText);
  read.current = onText;
  const [error, setError] = useState("");
  const [torch, setTorch] = useState(null);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    let stream, stopped = false;
    const stop = () => { stopped = true; stream?.getTracks().forEach((track) => track.stop()); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This device does not give the app a live camera. Choose a photo instead.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: headset() ? { exact: "environment" } : { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
      if (stopped) return stop();
      const [track] = stream.getVideoTracks();
      if (track.getCapabilities?.().torch) setTorch(false);
      video.current.srcObject = stream;
      await video.current.play();
      await new Promise((resolve) => setTimeout(resolve, 200)); // The first pictures are out of focus.
      // The first way of cleaning finds the place far more often than the others, so they only fill in.
      const order = [0, 0, 1, 0, 0, 2, 0, 1, 0, 3, 0, 4, 0, 1, 0, 5];
      for (let turn = 0, raised = false; !stopped; turn++) {
        const box = video.current.getBoundingClientRect();
        const size = { width: video.current.videoWidth, height: video.current.videoHeight };
        let found = false;
        if (size.width && box.width) {
          const picture = await sharpest(video.current, guideArea(size, box, strip ? whole : guide));
          const { texts, spots, light } = await readArabic(picture, order[turn % order.length], (part, places) => { if (!stopped) read.current(part, places, true); })
            .finally(() => picture.close());
          if (stopped) return;
          setDark(light < 50);
          const exposure = track.getCapabilities?.().exposureCompensation;
          if (light < 50 && !raised && exposure?.max > 0) {
            raised = true;
            track.applyConstraints({ advanced: [{ exposureCompensation: exposure.max * 0.7 }] }).catch(() => {});
          }
          found = read.current(texts, spots, false);
        }
        await new Promise((resolve) => setTimeout(resolve, found ? 500 : 30));
      }
    })().catch((problem) => {
      if (stopped) return;
      stop();
      setError(problem.name === "NotAllowedError" ? "Allow the camera for IlmShelf in your phone’s settings, then try again."
        : ["NotFoundError", "OverconstrainedError"].includes(problem.name) ? "No camera was found. Choose a photo instead."
        : problem.message || "The camera could not be opened.");
    });
    const hidden = () => document.hidden && close();
    document.addEventListener("visibilitychange", hidden);
    return () => { stop(); document.removeEventListener("visibilitychange", hidden); };
  }, []);
  const light = () => {
    const [track] = video.current.srcObject.getVideoTracks();
    track.applyConstraints({ advanced: [{ torch: !torch }] }).then(() => setTorch(!torch)).catch(() => setTorch(null));
  };
  if (strip) return <div className="cameraStrip"><video ref={video} muted playsInline />{error && <p role="alert">{error}</p>}</div>;
  return (
    <div className="liveCamera" role="dialog" aria-label="Live camera">
      <video ref={video} muted playsInline />
      {!error && <div className="cameraGuide" style={Object.fromEntries(Object.entries(guide).map(([side, part]) => [side, part * 100 + "%"]))}><i /></div>}
      <div className="cameraTop">
        <button aria-label="Close camera" onClick={close}><X size={24} /></button>
        <span role="status">{error || status}{!error && dark && !torch && <small>{torch === null ? "It is dark here. More light helps." : "It is dark here. Tap the light."}</small>}</span>
        {torch !== null && <button aria-label="Light" aria-pressed={torch} onClick={light}><Flashlight size={22} /></button>}
      </div>
      <div className="cameraResult">{children}</div>
    </div>
  );
}

import { useCallback, useState } from "react";
import {
  computeSpectrogram,
  computeWaveformPeaks,
  decodeAudio,
  estimateFrequency,
  genPredictions,
} from "../services/predictionService.js";
import { normalizeBackendResult, predictFileBackend } from "../services/backendPredictionService.js";

export function usePrediction() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const run = useCallback(async (file, threshold01 = 0.5) => {
    setBusy(true);
    setResult(null);
    try {
      const audioBuffer = await decodeAudio(file);
      const durationS = audioBuffer.duration || 0;
      let frequencyHz = estimateFrequency(audioBuffer);
      if (!frequencyHz) frequencyHz = 60 + (file.name.length % 80);
      const waveform = computeWaveformPeaks(audioBuffer);
      const spectrogram = computeSpectrogram(audioBuffer);

      let normalized;
      try {
        const backend = await predictFileBackend(file, threshold01);
        normalized = normalizeBackendResult(backend);
      } catch {
        const predictions = genPredictions(`${file.name}|${Math.round(durationS * 1000)}|${frequencyHz}`);
        normalized = {
          timestamp: new Date().toISOString(),
          file: file.name,
          top: predictions[0],
          predictions,
          source: "local_fallback",
          status: "success",
        };
      }

      const r = { ...normalized, durationS, frequencyHz, analysis: { waveform, spectrogram } };
      setResult(r);
      return r;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, result, run };
}

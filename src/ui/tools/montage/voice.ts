/** Enregistrement au micro. Le son est converti en WAV : sa durée est exacte et tous les navigateurs savent le relire. */
export async function recordVoice(): Promise<{ stop: () => Promise<Blob>; level: () => number }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const recorder = new MediaRecorder(stream);
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.start();
  const audio = new AudioContext();
  const meter = audio.createAnalyser();
  audio.createMediaStreamSource(stream).connect(meter);
  const data = new Uint8Array(meter.fftSize);
  return {
    level: () => { meter.getByteTimeDomainData(data); return Math.max(...data.map((v) => Math.abs(v - 128))) / 128; },
    stop: async () => {
      await new Promise((ok) => { recorder.onstop = ok; recorder.stop(); });
      for (const t of stream.getTracks()) t.stop();
      const buffer = await audio.decodeAudioData(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer());
      void audio.close();
      return toWav(buffer);
    },
  };
}

export function toWav(buffer: Pick<AudioBuffer, "length" | "sampleRate" | "getChannelData">): Blob {
  const samples = buffer.getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, buffer.sampleRate, true); view.setUint32(28, buffer.sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([view.buffer], { type: "audio/wav" });
}

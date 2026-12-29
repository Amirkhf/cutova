import type { Images } from "../design-maker/scene.ts";
import { gainAt, soundLength, total, type State } from "./model.ts";
import { paintAll } from "./paint.ts";
import { lengthOf } from "./timeline.ts";

export const FPS = 30;
export interface ExportResult { data: ArrayBuffer; silent: boolean }

async function mixSound(state: State, all: number, stop: () => boolean): Promise<AudioBuffer | null> {
  const { ALL_FORMATS, AudioBufferSink, BlobSource, Input } = await import("mediabunny");
  const mix = new OfflineAudioContext(2, Math.ceil(all * 48_000), 48_000);
  let heard = false;
  let at = 0;
  for (const c of state.clips) {
    const start = at;
    at += lengthOf(c);
    if (c.kind !== "video" || !c.volume) continue;
    const audio = await new Input({ source: new BlobSource(c.file), formats: ALL_FORMATS }).getPrimaryAudioTrack();
    if (!audio || !(await audio.canDecode())) continue;
    const gain = mix.createGain();
    gain.gain.value = c.volume;
    gain.connect(mix.destination);
    for await (const { buffer, timestamp } of new AudioBufferSink(audio).buffers(c.from, c.to)) {
      if (stop()) return null;
      const skip = Math.max(0, c.from - timestamp);
      const node = mix.createBufferSource();
      node.buffer = buffer;
      node.playbackRate.value = c.speed;
      node.connect(gain);
      const length = Math.min(buffer.duration - skip, c.to - Math.max(timestamp, c.from));
      if (length > 0) node.start(start + (Math.max(timestamp, c.from) - c.from) / c.speed, skip, length);
      heard = true;
    }
  }
  const decoded = new Map<Blob, AudioBuffer>();
  for (const s of state.sounds) {
    if (s.start >= all) continue;
    if (!decoded.has(s.file)) decoded.set(s.file, await mix.decodeAudioData(await s.file.arrayBuffer()));
    const node = mix.createBufferSource();
    node.buffer = decoded.get(s.file)!;
    node.loop = s.loop;
    node.loopStart = s.from;
    node.loopEnd = s.length;
    const length = soundLength(s, all);
    const gain = mix.createGain();
    // Même courbe de volume qu'à l'écran, un point tous les vingtièmes de seconde.
    const steps = Math.max(2, Math.ceil(length * 20));
    gain.gain.setValueCurveAtTime(Float32Array.from({ length: steps }, (_, i) => gainAt(s, s.start + (i / (steps - 1)) * length, state)), s.start, length);
    node.connect(gain).connect(mix.destination);
    node.start(s.start, s.from, s.loop ? undefined : length);
    node.stop(s.start + length);
    heard = true;
  }
  return heard ? mix.startRendering() : null;
}

/** Fabrique le fichier MP4, image par image, avec l'encodeur du navigateur. */
export async function exportVideo(state: State, [w, h]: [number, number], images: Images, progress: (part: number) => void, stop: () => boolean): Promise<ExportResult | null> {
  const { ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output, QUALITY_HIGH } = await import("mediabunny");
  const make = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c.getContext("2d")!; };
  const [out, base, before] = [make(), make(), make()];
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: w, height: h });
  if (!codec) throw new Error("codec");
  const all = total(state);
  const sound = await mixSound(state, all, stop);
  if (stop()) return null;
  const soundCodec = sound && (await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48_000 }));
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(out.canvas, { codec, quality: QUALITY_HIGH });
  output.addVideoTrack(video, { frameRate: FPS });
  const audio = soundCodec ? new AudioBufferSource({ codec: soundCodec, quality: QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();
  if (audio) { await audio.add(sound!); audio.close(); }

  let frame = 0;
  let start = 0;
  for (const clip of state.clips) {
    const end = start + lengthOf(clip);
    const times: number[] = [];
    for (let f = frame; f / FPS < end - 1e-6; f++) times.push(f / FPS);
    const write = async (picture: CanvasImageSource | null) => {
      const t = frame / FPS;
      paintAll(out, base, w, h, state, picture, t, before.canvas, images);
      await video.add(t, 1 / FPS);
      frame++;
      if (frame % 5 === 0) { progress(t / all); await new Promise((next) => setTimeout(next)); }
    };
    if (clip.kind === "image") for (const _ of times) { if (stop()) break; await write(clip.media); }
    else {
      const track = await new Input({ source: new BlobSource(clip.file), formats: ALL_FORMATS }).getPrimaryVideoTrack();
      if (!track) throw new Error("codec");
      let seen: CanvasImageSource | null = null;
      for await (const got of new CanvasSink(track, { poolSize: 2 }).canvasesAtTimestamps(times.map((t) => clip.from + (t - start) * clip.speed))) { if (stop()) break; seen = got?.canvas ?? seen; await write(seen); }
    }
    if (stop()) { await output.cancel(); return null; }
    before.drawImage(base.canvas, 0, 0);
    start = end;
  }
  await output.finalize();
  return { data: target.buffer!, silent: !!sound && !soundCodec };
}

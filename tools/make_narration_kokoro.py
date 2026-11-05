"""Record the Watch-tab narration with Kokoro (voice af_heart), the same free offline voice and smoothing used for the
leukemia & lymphoma awareness video, and build audio/<unit>.mp3 + js/watch-dur.js.

How it stays smooth: each sentence is voiced on its own with natural prosody, edge silence is trimmed with a 12 ms fade
(no clicks, no clipped words), sentences are joined with short pauses (longer after results marked "~"), and the whole
unit gets light voice EQ, gentle compression and loudness normalization. Because the audio is assembled sentence by
sentence, the caption / highlight timings are exact, not estimated.

Usage: ESPEAK_DATA_PATH=/tmp/espdata <kokoro-env>/bin/python tools/make_narration_kokoro.py   (see KOKORO below)"""
import json, os, subprocess, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from kokoro_onnx.config import EspeakConfig
import imageio_ffmpeg

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app")
KOKORO = os.environ.get("KOKORO_DIR", "/private/tmp/claude-501/-Users-diego-Desktop-Websites/f9d2c97c-62a2-43d0-a67c-565568e56924/scratchpad/models")
import espeakng_loader
# espeak-ng data: a path without spaces is needed; /tmp/espdata if it is complete, else the package copy
ESPEAK = "/tmp/espdata" if os.path.exists("/tmp/espdata/phontab") else espeakng_loader.get_data_path()
VOICE = "af_heart"
SPEED, SPEED_SLOW = 0.92, 0.86                  # slower for calculation / journal-entry / T-account scenes
GAP, GAP_SLOW, GAP_LONG = 0.42, 0.55, 0.85      # seconds of silence after a sentence
LEAD, TAIL = 0.35, 0.65                         # silence before / after each scene (must match js/watch.js)
SLOW = {"calc", "je", "tacct", "steps", "layers"}
SR = 24000
FF = imageio_ffmpeg.get_ffmpeg_exe()

k = Kokoro(f"{KOKORO}/kokoro-v1.0.onnx", f"{KOKORO}/voices-v1.0.bin", espeak_config=EspeakConfig(data_path=ESPEAK))
js = ("global.window=global;require('./js/watch-lessons.js');require('./js/watch.js');const V=window.WATCH_V,L=window.WATCH_LESSONS;"
      "const o={};for(const u in L)o[u]=L[u].map(s=>({k:s.k,chunks:V.chunkify(s.say)}));console.log(JSON.stringify(o))")
scenes = json.loads(subprocess.check_output(["node", "-e", js], cwd=ROOT))

def trim(a, thr=0.004):
    idx = np.where(np.abs(a) > thr)[0]
    a = a[max(idx[0] - 240, 0): idx[-1] + 1200].copy()
    f = int(0.012 * SR); ramp = np.linspace(0, 1, f, dtype=np.float32)
    a[:f] *= ramp; a[-f:] *= ramp[::-1]
    return a

def silence(sec): return np.zeros(int(round(sec * SR)), np.float32)

dur = {}; uniq = {}
for u in scenes:
    out = []; dur[u] = []; words = spoken = 0
    for sc in scenes[u]:
        slow = sc["k"] in SLOW
        sents = [c for c in sc["chunks"] if "t" in c]
        parts, segs, t = [], [], 0.0
        for i, c in enumerate(sents):
            text = c["t"].replace("~", "").strip()
            key = (text, slow)
            if key not in uniq:
                a, sr = k.create(text, voice=VOICE, speed=SPEED_SLOW if slow else SPEED, lang="en-us"); assert sr == SR
                uniq[key] = trim(a.astype(np.float32))
            a = uniq[key]
            segs.append([round(t, 3), round(t + len(a) / SR, 3)]); parts.append(a); t += len(a) / SR
            words += len(text.split()); spoken += len(a) / SR
            if i < len(sents) - 1:
                g = GAP_LONG if c.get("long") else (GAP_SLOW if slow else GAP); parts.append(silence(g)); t += g
        speech = np.concatenate(parts) if parts else silence(0.5)
        dur[u].append({"len": round(len(speech) / SR, 3), "segs": segs})
        out += [silence(LEAD), speech, silence(TAIL)]
    raw = f"/tmp/kok_{u}.wav"; sf.write(raw, np.concatenate(out), SR)
    # same voice chain as the awareness video (minus the music bed); loudnorm does not shift timing
    subprocess.run([FF, "-y", "-loglevel", "error", "-i", raw, "-af",
                    "highpass=f=70,equalizer=f=5500:t=q:w=2:g=-2,acompressor=threshold=-22dB:ratio=2.5:attack=15:release=250:makeup=2,"
                    "loudnorm=I=-16:TP=-1.5:LRA=9", "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "96k",
                    os.path.join(ROOT, "audio", u + ".mp3")], check=True)
    total = sum(len(x) for x in out) / SR
    print(f"{u}: {total / 60:.2f} min, {len(scenes[u])} scenes, speaking rate {words / spoken * 60:.0f} wpm")
with open(os.path.join(ROOT, "js", "watch-dur.js"), "w") as f:
    f.write("/* exact sentence timings per scene: {len, segs:[[start,end],...]} in seconds from speech start. Voice: Kokoro " + VOICE + " */\n")
    f.write("window.WATCH_DUR = " + json.dumps(dur) + ";\n")
    f.write('window.WATCH_VOICE = "Kokoro (af_heart) — natural offline voice";\n')
print("wrote js/watch-dur.js")

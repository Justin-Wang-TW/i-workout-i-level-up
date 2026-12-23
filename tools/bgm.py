"""遊戲配樂產生器：旋律、編曲與音色全部原創，用數學合成，不含任何取樣或外部素材。

用法：python3 tools/bgm.py [曲名 ...]（需要 numpy 與 ffmpeg），輸出到 public/bgm/*.mp3。
旋律用簡譜字串：數字 1–7，' 高八度、, 低八度，冒號後是拍數，~ 表示從前一個音滑過來，0 是休止。
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'bgm'
MAJOR = [0, 2, 4, 5, 7, 9, 11]


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def degree(tok, tonic):
    n = int(tok[0])
    return tonic + MAJOR[n - 1] + 12 * tok.count("'") - 12 * tok.count(',')


def tune(text, tonic):
    """簡譜 → [(起拍, 拍數, midi, 是否滑音)]"""
    t, out = 0.0, []
    for tok in text.replace('|', ' ').split():
        name, _, beats = tok.partition(':')
        beats = float(beats or 1)
        slide = name.startswith('~')
        name = name.lstrip('~')
        if name != '0':
            out.append((t, beats, degree(name, tonic), slide))
        t += beats
    return out, t


# ───── 音色 ─────
def pluck(midi, dur, rng, kind='zheng', bend=0.0, vib=0.0):
    """撥弦：每個泛音各自衰減；bend 是起音時低幾個半音再滑上來，vib 是吟揉深度（半音）"""
    P = {
        # 亮度、撥弦位置、基音衰減秒數、高泛音衰減、起音雜訊
        'zheng': (1.05, 0.13, 2.6, 0.26, 0.05),
        'guqin': (1.55, 0.2, 4.2, 0.34, 0.03),
        'pipa': (0.85, 0.1, 0.75, 0.2, 0.09),
        'bass': (1.9, 0.25, 2.4, 0.4, 0.03),
    }[kind]
    bright, pos, decay, hf, click = P
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(midi)
    cents = -bend * np.exp(-t / 0.055) + vib * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.25) / 0.4, 0, 1) * np.exp(-t / 1.6)
    ph = 2 * np.pi * np.cumsum(f * 2 ** (cents / 12)) / SR
    y = np.zeros(n)
    base = decay * (220 / f) ** 0.45
    for k in range(1, 34):
        fk = k * np.sqrt(1 + 0.00012 * k * k)
        if fk * f > 13000:
            break
        amp = abs(np.sin(np.pi * k * pos)) / k ** bright * rng.uniform(0.85, 1.15)
        tau = base / (1 + hf * (k - 1))
        # 兩段衰減：先快後慢，聽起來才像真的弦
        env = 0.65 * np.exp(-t / (tau * 0.45)) + 0.35 * np.exp(-t / (tau * 1.3))
        y += amp * env * np.sin(fk * ph + rng.uniform(0, 0.4))
    m = int(0.012 * SR)
    noise = np.convolve(rng.standard_normal(m), np.ones(5) / 5, 'same') * np.exp(-np.arange(m) / (0.0025 * SR))
    y[:m] += click * 6 * noise[: min(m, n)]
    y *= np.clip(t / 0.0015, 0, 1) * np.clip((dur - t) / 0.08, 0, 1)
    return y / 1.6


def band(rng, n, lo, hi):
    s = np.fft.rfft(rng.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    s *= np.exp(-(np.log((fr + 1) / np.sqrt(lo * hi)) ** 2) / (2 * (np.log(hi / lo) / 2) ** 2))
    y = np.fft.irfft(s, n)
    return y / (np.std(y) + 1e-9)


def line(notes, bpm, total, rng, kind):
    """連續吹奏／拉奏的旋律：音高、音量是連續曲線，才有滑音與換氣"""
    n = int(total * 60 / bpm * SR) + SR * 2
    pitch, amp = np.zeros(n), np.zeros(n)
    spb = 60 / bpm
    prev = None
    for start, beats, midi, slide in notes:
        a = int(start * spb * SR)
        ln = int(beats * spb * SR)
        t = np.arange(ln) / SR
        # 裝飾：滑音從前一個音來，其他只帶一點點從下方滑入
        frm, tau = (prev - midi, 0.075) if slide and prev is not None else (-0.45, 0.03)
        depth = {'xiao': 0.16, 'dizi': 0.13, 'erhu': 0.3}[kind]
        vib = depth * np.sin(2 * np.pi * (5.3 if kind == 'erhu' else 4.7) * t + rng.uniform(0, 1)) * np.clip((t - 0.22) / 0.45, 0, 1)
        pitch[a : a + ln] = midi + frm * np.exp(-t / tau) + vib
        d = ln / SR
        swell = 0.78 + 0.22 * np.sin(np.pi * np.clip(t / max(d, 0.01), 0, 1))
        atk = {'xiao': 0.09, 'dizi': 0.035, 'erhu': 0.06}[kind]
        amp[a : a + ln] = swell * np.clip(t / atk, 0, 1) ** 0.8 * np.clip((d - t) / min(0.09, d * 0.3), 0, 1)
        prev = midi
    pitch[pitch == 0] = 60
    # 平滑音量，去掉接縫的爆音
    w = int(0.012 * SR)
    c = np.cumsum(np.concatenate([[0], amp]))
    amp[w:] = ((c[w:] - c[:-w]) / w)[1:]
    ph = 2 * np.pi * np.cumsum(hz(pitch)) / SR
    y = np.zeros(n)
    if kind == 'erhu':
        for k in range(1, 15):
            fk = hz(pitch) * k
            form = 0.35 + 1.1 * np.exp(-(((fk - 950) / 420) ** 2)) + 0.7 * np.exp(-(((fk - 2300) / 700) ** 2))
            y += np.sin(k * ph) / k ** 1.15 * form * (fk < 9000)
        y = y * 0.42 + 0.012 * band(rng, n, 2000, 6000)
    else:
        parts = {'xiao': [1, 0.32, 0.16, 0.05, 0.03], 'dizi': [1, 0.62, 0.42, 0.22, 0.14, 0.08, 0.05]}[kind]
        for k, p in enumerate(parts, 1):
            y += p * np.sin(k * ph + 0.3 * k) * (amp ** (0.35 * (k - 1)))
        lo, hi = (900, 3200) if kind == 'xiao' else (2500, 6500)
        y = y * 0.6 + (0.05 if kind == 'xiao' else 0.028) * band(rng, n, lo, hi)
    return y * amp


def pad(midis, dur, rng):
    """笙一般的長音和聲"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for m in midis:
        for det in (-0.05, 0.04):
            ph = 2 * np.pi * hz(m + det) * t + rng.uniform(0, 6)
            for k, a in enumerate([1, 0.35, 0.22, 0.08], 1):
                y += a * np.sin(k * ph)
    env = np.clip(t / (dur * 0.3), 0, 1) * np.clip((dur - t) / (dur * 0.3), 0, 1)
    return y * env ** 1.4 / (len(midis) * 3)


def drum(kind, rng):
    if kind == 'big':  # 大堂鼓
        n = int(1.1 * SR)
        t = np.arange(n) / SR
        ph = 2 * np.pi * np.cumsum(62 + 55 * np.exp(-t / 0.035)) / SR
        return np.sin(ph) * np.exp(-t / 0.28) + 0.35 * np.sin(1.59 * ph) * np.exp(-t / 0.12) + 0.12 * band(rng, n, 200, 1200) * np.exp(-t / 0.02)
    if kind == 'mid':  # 小堂鼓
        n = int(0.5 * SR)
        t = np.arange(n) / SR
        ph = 2 * np.pi * np.cumsum(150 + 70 * np.exp(-t / 0.02)) / SR
        return 0.8 * np.sin(ph) * np.exp(-t / 0.11) + 0.4 * np.sin(1.6 * ph) * np.exp(-t / 0.05) + 0.12 * band(rng, n, 500, 3000) * np.exp(-t / 0.015)
    if kind == 'wood':  # 木魚
        n = int(0.25 * SR)
        t = np.arange(n) / SR
        return np.sin(2 * np.pi * 620 * t) * np.exp(-t / 0.035) + 0.4 * np.sin(2 * np.pi * 1480 * t) * np.exp(-t / 0.015)
    if kind == 'clap':  # 拍板
        n = int(0.15 * SR)
        t = np.arange(n) / SR
        return 0.35 * band(rng, n, 1500, 5000) * np.exp(-t / 0.012)
    # 磬與小鑼：不成整數比的泛音
    table = {'bell': (523.3, [1, 2.0, 2.76, 4.1, 5.4], 3.2), 'gong': (180, [1, 1.47, 2.09, 2.56, 3.4, 4.2, 5.1], 1.6)}
    f, ratios, tau = table[kind]
    n = int(tau * 2.2 * SR)
    t = np.arange(n) / SR
    y = sum(np.sin(2 * np.pi * f * r * t * (1 + (0.01 * np.exp(-t / 0.2) if kind == 'gong' else 0)) + i) * np.exp(-t * (1 + 0.55 * i) / tau) / (i + 1.3) for i, r in enumerate(ratios))
    return y * np.clip(t / 0.002, 0, 1) * np.clip((n / SR - t) / 0.3, 0, 1)


# ───── 混音 ─────
class Mix:
    def __init__(self, bpm, beats, seed, room):
        self.bpm, self.beats, self.room = bpm, beats, room
        self.n = int(round(beats * 60 / bpm * SR))
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))
        self.rng = np.random.default_rng(seed)

    def put(self, y, beat, gain, pan=0.0, send=0.35):
        """放到第幾拍；超過結尾的餘音繞回開頭，循環才沒有接縫"""
        i = int(beat * 60 / self.bpm * SR) % self.n
        idx = (np.arange(len(y)) + i) % self.n
        lr = np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * gain
        for c in (0, 1):
            v = y * lr[c]
            np.add.at(self.dry[c], idx, v)
            np.add.at(self.wet[c], idx, v * send)

    def human(self, spread=0.012):
        return self.rng.uniform(-spread, spread) * self.bpm / 60

    def pluck(self, beat, midi, gain, kind='zheng', dur=3.0, pan=0.0, send=0.35, **kw):
        g = gain * self.rng.uniform(0.86, 1.1)
        self.put(pluck(midi, dur, self.rng, kind, **kw), max(0, beat + self.human()), g, pan, send)

    def melody(self, text, tonic, at, kind, gain, pan=0.0, send=0.4):
        notes, total = tune(text, tonic)
        if kind in ('xiao', 'dizi', 'erhu'):
            self.put(line(notes, self.bpm, total, self.rng, kind), at, gain, pan, send)
            return total
        for start, beats, midi, slide in notes:
            d = min(4.5, beats * 60 / self.bpm + 1.8)
            if kind == 'pipa' and beats * 60 / self.bpm > 0.7:  # 長音用輪指
                k = int(beats * 60 / self.bpm * 11)
                for j in range(k):
                    self.pluck(at + start + j * beats / k, midi, gain * (0.62 + 0.3 * np.sin(np.pi * j / k)) * (1.3 if j == 0 else 0.8), kind, 0.8, pan, send)
            else:
                self.pluck(at + start, midi, gain, kind, d, pan, send, bend=2.0 if slide else 0.0, vib=0.18 if beats >= 1.5 else 0.0)
        return total

    def master(self, peak=0.8, rms=-19.0):
        ln = min(int(self.room * SR * 2.2), self.n)
        t = np.arange(ln) / SR
        out = np.zeros_like(self.dry)
        for c in (0, 1):
            ir = np.zeros(self.n)
            tail = self.rng.standard_normal(ln)
            tail = np.convolve(tail, np.ones(6) / 6, 'same') * np.exp(-t * 3 / self.room) * np.clip(t / 0.02, 0, 1)
            ir[:ln] = tail / np.sqrt(np.sum(tail ** 2))
            # 整首當成一個圓做迴旋，殘響也會繞回開頭
            out[c] = self.dry[c] + np.fft.irfft(np.fft.rfft(self.wet[c]) * np.fft.rfft(ir), self.n)
        fr = np.fft.rfftfreq(self.n, 1 / SR)
        eq = (fr / 45) ** 2 / (1 + (fr / 45) ** 2) / np.sqrt(1 + (fr / 9000) ** 4)
        out = np.array([np.fft.irfft(np.fft.rfft(x) * eq, self.n) for x in out])
        out *= 10 ** (rms / 20) / np.sqrt(np.mean(out ** 2))
        # 柔和限幅
        return peak * np.tanh(out / peak)


def arpeggio(m, at, roots, tonic, pattern, kind, gain, pan, bar=4):
    for b, chord in enumerate(roots):
        notes = [degree(x, tonic) for x in chord.split()]
        for i, (beat, which) in enumerate(pattern):
            if which < len(notes):
                m.pluck(at + b * bar + beat, notes[which], gain * (1.15 if i == 0 else 0.85), kind, 3.6, pan, 0.4)


# ───── 曲目 ─────
def cave():
    """洞府・雲岫：古琴與簫"""
    m = Mix(60, 80, 11, 2.6)
    c = 60
    A = "6,:2 1:1 2:1 | 3:3 5:1 | 6:1.5 5:.5 ~3:1 2:1 | 3:4 |"
    A2 = "5:1.5 3:.5 2:1 1:1 | 2:2.5 3:.5 ~2:1 | 1:1.5 2:.5 1:1 5,:1 | 6,:3.5 0:.5 |"
    B = "6:2 1':1 6:1 | 5:1.5 6:.5 ~3:2 | 2:1 3:1 5:1.5 3:.5 | 2:3.5 0:.5 |"
    B2 = "3:1.5 5:.5 6:1 5:1 | 3:1.5 2:.5 1:2 | 2:1 3:.5 2:.5 1:1 5,:1 | 6,:3.5 0:.5"
    m.melody(A + A2, c + 12, 8, 'xiao', 0.30, 0.18, 0.6)
    m.melody(B + B2, c + 12, 40, 'xiao', 0.30, 0.18, 0.6)
    am, em, cc, gg, dm = '6,, 3, 6, 1 3', '3,, 7,, 3, 5, 1', '1,, 5,, 1, 3, 5', '5,, 2, 5, 6, 2', '2,, 6,, 2, 3, 6,'
    roots = [am, am, am, em, am, em, cc, gg, cc, am, am, em, gg, gg, am, cc, gg, am, am, am]
    pat = [(0, 0), (1, 1), (1.5, 2), (2, 3), (3, 4)]
    arpeggio(m, 0, roots, c, pat, 'guqin', 0.42, -0.15)
    # 樂句之間的古琴應答
    for at, t in ((3, "6:.5 5:.5"), (6, "3:.5 ~2:.5 1:1"), (22, "0:.5 5:.5 6:.5 1':.5"), (38, "3:.5 5:.5 6:1"), (54, "0:.5 2:.5 3:.5 5:.5"), (72, "6:1 5:.5 3:.5 2:1 ~3:1 6,:3")):
        m.melody(t, c, at, 'guqin', 0.34, -0.3, 0.5)
    for b, ch in enumerate(roots[::2]):
        lo = degree(ch.split()[0], c) + 12
        m.put(pad([lo, lo + 7, lo + 12], 9.5, m.rng), b * 8, 0.07, 0.0, 0.7)
    for b in (0, 40):
        m.put(drum('bell', m.rng), b, 0.07, 0.4, 0.9)
    return m, -20


def journey():
    """修行・行氣：古箏與笛"""
    m = Mix(76, 112, 23, 1.8)
    g = 55
    A = "5,:1 1:.5 2:.5 3:1.5 5:.5 | 6:1 5:.5 3:.5 2:2 | 3:.5 5:.5 6:1 1':.5 6:.5 5:1 | 3:1 2:.5 3:.5 5:2 |"
    A2 = "6:1 1':.5 6:.5 5:1 3:1 | 2:.5 3:.5 5:1 ~3:.5 2:.5 1:1 | 2:1.5 3:.5 1:.5 6,:.5 5,:1 | 1:3.5 0:.5 |"
    B = "1':1.5 2':.5 1':.5 6:.5 5:1 | 6:1 5:.5 6:.5 ~3:2 | 5:1 6:.5 5:.5 3:.5 2:.5 1:1 | 2:3.5 0:.5 |"
    B2 = "3:1 5:1 6:1.5 1':.5 | 2':1 1':.5 6:.5 5:2 | 3:.5 5:.5 3:.5 2:.5 1:1 6,:1 | 1:3.5 0:.5"
    m.melody(A + A2, g + 12, 8, 'zheng', 0.42, -0.1)
    m.melody(B + B2, g + 12, 40, 'dizi', 0.2, 0.25, 0.5)
    m.melody(A + A2, g + 12, 72, 'dizi', 0.2, 0.25, 0.5)
    m.melody(A + A2, g + 12, 72, 'zheng', 0.2, -0.25)
    I, vi, V, ii, iii, IV = '1,, 5,, 1, 3, 5,', '6,,, 3,, 6,, 1, 3,', '5,,, 2,, 5,, 2, 5,', '2,, 6,, 2, 3, 6,', '3,, 5,, 3, 5, 1', '6,,, 1,, 5,, 1, 5,'
    a, a2 = [I, V, vi, V], [vi, V, ii, I]
    b, b2 = [vi, iii, I, V], [I, V, vi, I]
    roots = [I, vi] + a + a2 + b + b2 + a + a2 + [vi, I]
    pat = [(0, 0), (0.5, 1), (1, 2), (1.5, 3), (2, 4), (2.5, 3), (3, 2), (3.5, 1)]
    arpeggio(m, 0, roots, g, pat, 'zheng', 0.24, -0.35)
    # 刮奏
    for at in (7, 39, 71):
        for i, d in enumerate("5, 6, 1 2 3 5 6 1' 2' 3'".split()):
            m.pluck(at + i * 0.09, degree(d, g + 12), 0.13 + 0.012 * i, 'zheng', 2, -0.2 + i * 0.05, 0.5)
    m.melody("3:.5 5:.5 6:.5 1':.5 6:.5 5:.5 3:1 2:.5 3:.5 5:1 1:2", g + 12, 104, 'zheng', 0.34)
    for bar in range(28):
        if bar >= 10:
            m.put(drum('wood', m.rng), bar * 4 + 1, 0.05, 0.4)
            m.put(drum('wood', m.rng), bar * 4 + 3, 0.05, 0.4)
            m.put(drum('big', m.rng), bar * 4, 0.16, 0, 0.3)
    return m, -20


def battle():
    """降妖・斬妖：琵琶、二胡與戰鼓"""
    m = Mix(126, 160, 37, 1.3)
    f = 53
    A = "6:1.5 5:.5 6:1 1':1 | 6:1 5:.5 3:.5 5:2 | 3:1.5 2:.5 3:1 5:1 | 3:1 2:.5 1:.5 ~6,:2 |"
    A2 = "6,:1 1:.5 2:.5 3:1 5:1 | 6:1.5 1':.5 ~6:2 | 5:.5 6:.5 5:.5 3:.5 2:1 3:1 | 6,:3.5 0:.5 |"
    B = "1':2 2':1 1':1 | 6:3 5:1 | 6:1 1':.5 6:.5 5:1 ~3:1 | 5:3.5 0:.5 |"
    B2 = "3':1.5 2':.5 1':1 6:1 | 2':1.5 1':.5 6:1 5:1 | 3:.5 5:.5 6:.5 1':.5 2':1 1':1 | 6:3.5 0:.5 |"
    m.melody(A + A2, f + 12, 16, 'erhu', 0.3, 0.2, 0.4)
    m.melody(B + B2, f + 12, 48, 'erhu', 0.32, 0.2, 0.4)
    m.melody("6:.5 6:.5 1':.5 6:.5 5:.5 6:.5 3:1 | 5:.5 5:.5 6:.5 5:.5 3:.5 5:.5 2:1 | 3:.5 3:.5 5:.5 3:.5 2:.5 3:.5 1:.5 2:.5 | 6,:2 3:1 5:1", f + 12, 80, 'pipa', 0.4, -0.1)
    m.melody(A + A2, f + 12, 96, 'erhu', 0.28, 0.2, 0.4)
    m.melody(A + A2, f + 12, 96, 'pipa', 0.16, -0.3)
    m.melody(B2, f + 12, 128, 'erhu', 0.33, 0.2, 0.4)
    m.melody(B2, f + 12, 128, 'dizi', 0.13, -0.2, 0.4)
    a, c, d, e, g = "6,, 3, 6, 5,", "1, 5, 1 5,", "2, 6, 2 6,", "3, 6, 3 6,", "5,, 2, 5, 3,"
    prog = [a, a, g, a] + [a, g, c, a, a, a, g, a] + [c, a, d, g, a, g, c, a] + [a, g, c, a] + [a, g, c, a, a, a, g, a] + [a, g, c, a] + [a, g, a, e]
    for bar, ch in enumerate(prog):
        n = [degree(x, f) for x in ch.split()]
        push = 1.0 if bar >= 4 else 1.25  # 前奏沒有旋律，琵琶推前
        for i, w in enumerate([0, 0, 1, 0, 2, 1, 3, 1]):
            m.pluck(bar * 4 + i * 0.5, n[w], (0.3 if i in (0, 3, 6) else 0.2) * push, 'pipa', 0.9, -0.35, 0.2)
        m.pluck(bar * 4, n[0] - 12, 0.42, 'bass', 1.6, 0, 0.1)
        m.pluck(bar * 4 + 2.5, n[0] - 12, 0.3, 'bass', 1.0, 0, 0.1)
        for b, v in ((0, 0.5), (1.5, 0.3), (2.5, 0.42)):
            m.put(drum('big', m.rng), bar * 4 + b, v, 0, 0.22)
        for b, v in ((1, 0.2), (2, 0.12), (3, 0.24), (3.5, 0.13)):
            m.put(drum('mid', m.rng), bar * 4 + b, v, 0.25, 0.25)
        for b in (0.5, 1.5, 2.5, 3.5):
            m.put(drum('clap', m.rng), bar * 4 + b, 0.1, -0.3, 0.2)
        if bar % 4 == 3:  # 句尾過門
            for i in range(6):
                m.put(drum('mid', m.rng), bar * 4 + 2.5 + i * 0.25, 0.12 + 0.03 * i, 0.25, 0.25)
        if bar in (0, 4, 12, 20, 24, 32):
            m.put(drum('gong', m.rng), bar * 4, 0.2, 0.1, 0.5)
    return m, -18.5


def training():
    """淬體・鍛骨：穩定鼓點，方便跟著節奏練"""
    m = Mix(108, 144, 53, 1.3)
    d = 50
    A = "3:1 5:.5 6:.5 5:1 3:1 | 2:.5 3:.5 5:1 3:2 | 6:1 1':.5 6:.5 5:1 6:1 | 3:3.5 0:.5 |"
    A2 = "5:1 6:.5 5:.5 3:1 2:1 | 1:.5 2:.5 3:1 ~2:2 | 3:.5 2:.5 1:1 6,:1 1:1 | 6,:3.5 0:.5 |"
    B = "6:1.5 1':.5 2':1 1':1 | 6:1 5:.5 6:.5 3:2 | 5:1.5 6:.5 1':1 6:1 | 5:3.5 0:.5 |"
    B2 = "3':1 2':.5 1':.5 2':1 6:1 | 1':1 6:.5 5:.5 6:2 | 3:.5 5:.5 6:1 5:.5 3:.5 2:1 | 6:3.5 0:.5 |"
    m.melody(A + A2, d + 12, 16, 'dizi', 0.2, 0.2, 0.4)
    m.melody(B + B2, d + 12, 48, 'erhu', 0.26, 0.2, 0.4)
    m.melody(A + A2, d + 12, 80, 'zheng', 0.42, 0.1, 0.35)
    m.melody(B + B2, d + 12, 112, 'dizi', 0.19, 0.2, 0.4)
    m.melody(B + B2, d + 12, 112, 'erhu', 0.16, -0.1, 0.4)
    a, c, g, e = "6,, 3, 6, 1", "1, 5, 1 3", "5,, 2, 5, 2", "3,, 7,, 3, 5,"
    a4, a24, b4, b24 = [a, g, a, e], [c, g, g, a], [a, e, c, g], [a, c, g, a]
    prog = [a, a, g, a] + a4 + a24 + b4 + b24 + a4 + a24 + b4 + b24
    for bar, ch in enumerate(prog):
        n = [degree(x, d) for x in ch.split()]
        for i, w in enumerate([0, 2, 1, 2, 3, 2, 1, 2]):
            m.pluck(bar * 4 + i * 0.5, n[w] + 12, 0.25 if i % 4 == 0 else 0.17, 'zheng' if bar % 8 < 4 else 'pipa', 1.4, -0.35, 0.3)
        m.pluck(bar * 4, n[0], 0.42, 'bass', 1.6, 0, 0.1)
        m.pluck(bar * 4 + 2, n[0], 0.32, 'bass', 1.4, 0, 0.1)
        for b, v in ((0, 0.48), (2, 0.4), (2.5, 0.2)):
            m.put(drum('big', m.rng), bar * 4 + b, v, 0, 0.22)
        for b in (1, 3):
            m.put(drum('mid', m.rng), bar * 4 + b, 0.22, 0.2, 0.25)
        for b in (0.5, 1.5, 2.5, 3.5):
            m.put(drum('wood', m.rng), bar * 4 + b, 0.06, -0.35, 0.2)
        if bar % 8 == 3:
            for i in range(4):
                m.put(drum('mid', m.rng), bar * 4 + 3 + i * 0.25, 0.14 + 0.03 * i, 0.2, 0.25)
        if bar in (4, 12, 20, 28):
            m.put(drum('gong', m.rng), bar * 4, 0.14, 0.1, 0.5)
    return m, -19


def stillness():
    """入定・歸真：磬、古琴散音與長音"""
    m = Mix(50, 64, 71, 3.4)
    c = 57
    for b, ch in enumerate(('6,, 3, 6,', '1, 5, 1', '2, 6, 2', '3, 5, 3', '6,, 3, 6,', '5,, 2, 5,', '1, 5, 1', '6,, 3, 6,')):
        ns = [degree(x, c) for x in ch.split()]
        m.put(pad(ns, 11.5, m.rng), b * 8, 0.13, 0, 0.7)
        m.pluck(b * 8, ns[0], 0.4, 'guqin', 6, -0.1, 0.6, vib=0.15)
        m.pluck(b * 8 + 1.5, ns[1], 0.24, 'guqin', 5, -0.1, 0.6)
    for at, t in ((3, "6:1.5 5:.5 ~3:2"), (11, "2:1 3:1 5:2"), (20, "6:1 ~5:1 3:2"), (27, "3:1.5 ~2:.5 1:2"), (35, "1:1 2:1 3:2"), (43, "5:1.5 ~3:.5 2:2"), (52, "3:1 ~2:1 1:2")):
        m.melody(t, c, at, 'guqin', 0.32, -0.2, 0.6)
    m.melody("3:3 5:1 | 6:4 | 5:2 ~3:2 | 2:3 0:1", c + 12, 32, 'xiao', 0.13, 0.25, 0.8)
    for b in (0, 16, 32, 48):
        m.put(drum('bell', m.rng), b, 0.11, 0.3, 0.9)
    return m, -21.5


TRACKS = {'cave': cave, 'journey': journey, 'battle': battle, 'training': training, 'stillness': stillness}


def render(name):
    m, rms = TRACKS[name]()
    y = m.master(rms=rms)
    OUT.mkdir(parents=True, exist_ok=True)
    raw = (np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes()
    cmd = ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', str(OUT / f'{name}.mp3')]
    subprocess.run(cmd, input=raw, check=True)
    print(f'{name}: {m.n / SR:.3f}s peak {np.abs(y).max():.2f}')


if __name__ == '__main__':
    for track in sys.argv[1:] or TRACKS:
        render(track)

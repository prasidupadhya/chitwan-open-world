# Builds the sound pack from recordings: cuts, cleans, levels, seamless loops, and engines rebuilt from real exhaust pulses.
import numpy as np
import subprocess
import glob
import os
import json
import re
from scipy.signal import butter, sosfilt, find_peaks

SR = 44100
D = __import__("os").environ.get("SND", "music/raw/")
G = glob.glob(D + "npm/x_game*/package/public/sounds")[0] + "/"
E = D + "ESC-50/audio/"
r_ = np.random.default_rng(4)
used = set()


def rd(f):
    used.add(f)
    return np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True
        ).stdout,
        np.float32,
    ).astype(np.float64)


def g(n):
    L = [f for d in ("impact-sounds", "rpg-audio", "opengameart", "freesound") for f in glob.glob(f"{G}{d}/{n}.*")]
    assert L, n
    return rd(L[0])


def e(k):
    L = glob.glob(f"{E}{k}-*.wav")
    assert L, k
    return rd(L[0])


F = lambda x, t, f: sosfilt(butter(2, f, t, fs=SR, output="sos"), x)


def env(x, n=441):
    return np.sqrt(np.convolve(x * x, np.ones(n) / n, "same") + 1e-12)


def shot(
    x, peak=0.9, mx=2.5, hp=45, fade=0.03
):  # one-shot: trim silence, high-pass, level by loudness of the loud part
    x = F(x - x.mean(), "hp", hp)
    v = env(x)
    p = v.max()
    i = np.argmax(v > p * 0.06)
    w = np.where(v > p * 0.02)[0][-1]
    x = x[max(0, i - 60) : min(len(x), w + 400)][: int(mx * SR)]
    n = min(len(x) // 3, int(fade * SR))
    x[-n:] *= np.linspace(1, 0, n) ** 1.5
    x[:40] *= np.linspace(0, 1, 40)
    L = np.sqrt(np.sort(env(x) ** 2)[-int(max(1, 0.1 * len(x))) :].mean())
    x = x / L * 0.22
    m = np.abs(x).max()
    return x * (peak / m) if m > peak else x


def events(x, n, gap=0.25, mn=0.05, thr=0.25):  # split a recording into its separate sounds, loudest first
    v = env(F(x, "hp", 60), int(0.02 * SR))
    on = v > v.max() * thr
    k = int(gap * SR)
    idx = np.where(on)[0]
    S = np.split(idx, np.where(np.diff(idx) > k)[0] + 1)
    S = [(s[0], s[-1]) for s in S if s[-1] - s[0] > mn * SR]
    S.sort(key=lambda s: -v[s[0] : s[1]].max())
    return [x[max(0, a - int(0.02 * SR)) : b + int(0.12 * SR)] for a, b in S[:n]]


def loop(
    x, L=None, xf=0.35, hp=40, level=0.12
):  # seamless: the end is folded into the start; 0.1 s of overlap on both sides hides the MP3 delay
    x = F(x - x.mean(), "hp", hp)
    v = env(x, 4410)
    a, b = int(0.05 * SR), len(x) - int(0.05 * SR)
    q = np.where(v > v.max() * 0.01)[0]
    a = max(a, q[0])
    b = min(b, q[-1])
    x = x[a:b]
    if L:
        x = x[: int((L + xf) * SR)]
    n = int(xf * SR)
    t = np.sin(np.linspace(0, np.pi / 2, n))
    y = x[:-n].copy()
    y[:n] = x[:n] * t + x[-n:] * np.cos(np.linspace(0, np.pi / 2, n))
    y = y / np.sqrt((y * y).mean()) * level
    m = np.abs(y).max()
    y = np.tanh(y / max(m, 1) * 1) if m > 0.98 else y
    p = int(0.1 * SR)
    return np.concatenate([y[-p:], y, y[:p]])


def join(L, xf=0.6):  # longer beds from several clips
    o = L[0]
    n = int(xf * SR)
    for x in L[1:]:
        x = x / (np.sqrt((x * x).mean()) + 1e-9) * np.sqrt((o * o).mean())
        t = np.linspace(0, np.pi / 2, n)
        o = np.concatenate([o[:-n], o[-n:] * np.cos(t) + x[:n] * np.sin(t), x[n:]])
    return o


def clip(x):
    v = env(x, 2205)
    q = np.where(v > v.max() * 0.004)[0]
    return x[q[0] : q[-1]]


def pulses(x, cyc, hp=38):  # one window per firing, taken from a steady idle recording
    x = F(x, "hp", hp)
    v = env(F(x, "bp", [60, 900]), int(0.004 * SR))
    d = int(SR / cyc * 0.62)
    p, _ = find_peaks(v, distance=d, height=np.median(v) * 1.05)
    W = int(min(0.13, 1.7 / cyc) * SR)
    P = []
    for i in p:
        a = i - int(0.12 * W)
        if a < 0 or a + W > len(x):
            continue
        w = x[a : a + W] * np.concatenate(
            [
                np.sin(np.linspace(0, np.pi / 2, int(0.1 * W))) ** 2,
                np.ones(int(0.35 * W)),
                np.cos(np.linspace(0, np.pi / 2, W - int(0.1 * W) - int(0.35 * W))) ** 2,
            ]
        )
        P.append(w)
    k = np.array([np.sqrt((w * w).mean()) for w in P])
    m = np.median(k)
    return [w / q * 0.1 for w, q in zip(P, k) if 0.6 * m < q < 1.6 * m]


def rev(P, hz, sec=2.2, bright=0, jit=0.012):  # the same engine at another speed
    n = max(8, round(sec * hz))
    T = n / hz
    N = int(T * SR)
    y = np.zeros(N)
    last = -1
    W = len(P[0])
    short = min(W, int(max(0.018, 2.6 / hz) * SR))
    f = np.ones(W)
    f[short:] = np.exp(-np.arange(W - short) / (short * 0.7))
    for i in range(n):
        j = int(r_.integers(len(P)))
        j = (j + 1) % len(P) if j == last else j
        last = j
        a = int((i / hz + r_.normal(0, jit / hz)) * SR)
        w = P[j] * f * (1 + r_.normal(0, 0.07) + (0.06 if i % 2 else -0.03))
        ix = (a + np.arange(W)) % N
        np.add.at(y, ix, w)
    if bright:
        y = y + F(np.tile(y, 2), "hp", 1400)[N:] * bright
    y = np.tanh(y / np.sqrt((y * y).mean()) * 0.32) * 0.5
    y = y / np.sqrt((y * y).mean()) * 0.14
    p = int(0.1 * SR)
    return np.concatenate([y[-p:], y, y[:p]])


def rate(x):  # firings a second in a steady recording
    v = env(F(x, "bp", [50, 1000]), int(0.004 * SR))[::44]
    v = v - v.mean()
    c = np.correlate(v, v, "full")[len(v) - 1 :]
    c /= c[0]
    lo, hi = int(1000 / 70), int(1000 / 5)
    k = lo + np.argmax(c[lo:hi])
    return 1000.2 / k, c[k]


if __name__ == "__main__":
    B = {}
    A = lambda n, x: B.__setitem__(n, x)
    for i in range(5):
        A(f"step_road{i}", shot(g(f"footstep_concrete_00{i}")))
        A(f"step_grass{i}", shot(g(f"footstep_grass_00{i}")))
        A(f"step_wood{i}", shot(g(f"footstep_wood_00{i}")))
        A(f"punch{i}", shot(g(f"impactPunch_heavy_00{i}") + 0))
        A(f"body{i}", shot(g(f"impactSoft_heavy_00{i}"), mx=1))
        A(f"whoosh{i}", shot(g(f"whoosh-{i + 1}"), mx=0.7))
        A(f"clank{i}", shot(g(f"impactMetal_heavy_00{i}"), mx=1.2))
        A(f"splash{i}", shot(g(f"splash-{i + 1}"), mx=2))
        A(f"eat{i}", shot(g(f"eat-{i + 1}"), mx=1.2))
    for i in range(5):
        A(f"soft{i}", shot(g(f"impactPunch_medium_00{i}")))
    for i, x in enumerate(events(e("3-94344"), 5, 0.12, 0.03, 0.2)):
        A(f"step_gravel{i}", shot(x, mx=0.5))
    for i, x in enumerate(events(e("4-117630"), 5, 0.12, 0.03, 0.2)):
        A(f"step_leaf{i}", shot(x, mx=0.5))
    for i in (1, 2):
        A(f"slice{i - 1}", shot(g("knifeSlice" if i == 1 else "knifeSlice2"), mx=0.8))
        A(f"crash{i - 1}", shot(g(f"car_crash-{i}"), mx=2.4))
        A(f"open{i - 1}", shot(g(f"doorOpen_{i}"), mx=1.2))
        A(f"close{i - 1}", shot(g(f"doorClose_{i + 1}"), mx=1))
        A(f"coin{i - 1}", shot(g("handleCoins" if i == 1 else "handleCoins2"), mx=1))
    for i in range(3):
        A(f"draw{i}", shot(g(f"drawKnife{i + 1}"), mx=1))
        A(f"skid{i}", shot(g(f"tire_skid-{i + 1}"), mx=1.6))
        A(f"plate{i}", shot(g(f"impactPlate_heavy_00{i}"), mx=1))
    A("slap0", shot(g("slap-1")))
    A("cash0", shot(g("cash-1"), mx=1.5))
    A("dart0", shot(g("arrow-1"), mx=0.8))
    A("reload0", shot(g("reload-1"), mx=1))
    A("start_car0", shot(g("car_start-1"), mx=2.2))
    A("scream0", shot(g("scream-1"), mx=1.6))
    A("drink0", shot(g("drink-1"), mx=1.4))
    A("shutter0", shot(g("gate-1"), mx=1.6))
    for i in range(3):
        A(f"gasp{i}", shot(g(f"gasp-{i + 1}"), mx=1))
        A(f"gun{i}", shot(g(f"gunshot-{i + 1}"), mx=1.6))
        A(f"tiger{i}", shot(g(f"roar-{i + 1}"), mx=2.6))
        A(f"thump{i}", shot(g(f"ground_slam-{i + 1}"), mx=1.2))
    A("horn_car0", shot(g("car_horn-1"), mx=0.9))
    for n, k in dict(horn_car1="2-125520", horn_car2="3-153057", horn_bus0="1-19026", horn_bike0="4-175845").items():
        A(n, shot(events(e(k), 1, 0.3, 0.08, 0.2)[0], mx=1.1))
    for n, k, c, m in (
        ("dog", "4-191687", 3, 1),
        ("dog_far", "2-122104", 2, 2),
        ("cow", "1-58277", 2, 2.6),
        ("bull", "2-103424", 2, 2.6),
        ("crow", "4-136381", 3, 1.4),
        ("rooster", "3-137152", 2, 2.8),
        ("rooster_far", "5-194930", 1, 3),
        ("calf", "5-253085", 2, 2),
        ("goat", "1-69422", 1, 2),
    ):
        for i, x in enumerate(events(e(k), c, 0.35, 0.12, 0.18)):
            A(f"{n}{i}", shot(x, mx=m))
    for i in range(3):
        A(f"hen{i}", shot(g(f"chicken-{i + 1}"), mx=1.4))
        A(f"boar{i}", shot(g(f"pig-{i + 1}"), mx=1.4))
        A(f"owl{i}", shot(g(f"owl-{i + 1}"), mx=2.4))
        A(f"bird{i}", shot(g(f"bird-{i + 1}"), mx=2.2, hp=900))
    A("monkey0", shot(g("monkey-1"), mx=2))
    A("howl0", shot(g("wolf_howl-1"), mx=3))
    A("howl1", shot(g("wolf_howl-2"), mx=3))
    A("wing0", shot(g("wing_flap-1"), mx=1.4))
    A("laugh0", shot(e("4-181599"), mx=2))
    A("laugh1", shot(e("3-152997"), mx=2))
    A("cuckoo0", shot(F(e("5-242711"), "hp", 400), mx=4))
    A(
        "temple0",
        shot(
            np.concatenate(
                [rd(sorted(glob.glob(D + "VCSL/Idiophones/Struck Idiophones/Hand Bells, Nepalese/*.wav"))[0])]
            ),
            mx=4,
        ),
    )
    A("bell0", shot(g("bicycle_bell-1"), mx=1.2))
    A("boom0", shot(g("gunshot-4") + 0, mx=2))
    A("applause0", shot(g("applause-1"), mx=4))
    # beds
    A("L_birds", loop(join([clip(F(e(k), "hp", 350)) for k in ("5-243448", "5-243449", "5-243450")]), 13))
    A("L_forest", loop(join([clip(g("forest-1"))[: SR * 9], clip(g("forest-2"))[: SR * 9]]), 15))
    A("L_cricket", loop(join([clip(F(e(k), "hp", 700)) for k in ("4-202749", "4-195707")]), 8))
    A("L_frog", loop(clip(F(e("4-99644"), "hp", 200)), 4.2))
    A("L_fly", loop(clip(F(e("1-73585"), "hp", 150)), 4.2))
    A("L_wind", loop(join([clip(e(k)) for k in ("1-51036", "2-205966")]), 8.5, hp=70))
    A("L_leaves", loop(clip(F(e("1-69760"), "hp", 250)), 4.2))
    A("L_river", loop(join([clip(g("water_flow-1"))[: SR * 8], clip(g("water_flow-2"))[: SR * 8]]), 12))
    A("L_wave", loop(clip(e("1-43760")), 4.3))
    A("L_traffic", loop(join([clip(g(f"traffic-{i}"))[: SR * 8] for i in (1, 2, 3)]), 18))
    A("L_crowd", loop(join([clip(F(g("crowd-1"), "hp", 120))[: SR * 10], clip(F(e("3-152039"), "hp", 150))]), 10))
    A("L_fry", loop(clip(g("frying_sizzle-1")), 4))
    A("L_siren", loop(clip(F(e("3-62878"), "bp", [350, 4500])), 4))
    A("L_skid", loop(np.tile(clip(g("tire_skid-2"))[int(0.15 * SR) :], 1), None, 0.12))
    A("L_fire", loop(clip(g("campfire-1")), 5))
    A(
        "L_roll",
        loop(
            F(F(r_.normal(0, 1, SR * 4), "lp", 900), "hp", 90) + 0.35 * F(r_.normal(0, 1, SR * 4), "bp", [900, 2600]), 3
        ),
    )
    n = SR * 3
    k = np.zeros(n)
    k[r_.integers(0, n, 900)] = r_.random(900) ** 2
    A(
        "L_gravel",
        loop(
            F(
                np.convolve(k * r_.choice([-1, 1], n), np.exp(-np.arange(260) / 40) * r_.normal(0, 1, 260), "same"),
                "bp",
                [700, 7000],
            )
            + 0.12 * F(r_.normal(0, 1, n), "bp", [300, 2500]),
            2.4,
        ),
    )
    for n, k, ho in (
        ("bike", "3-119455", 1),
        ("scooter", "2-78651", 1),
        ("duke", "2-107228", 2),
        ("car", "4-186935", 4),
        ("diesel", "3-128160", 4),
        ("big", "5-243783", 6),
    ):
        x = clip(e(k))
        if n == "duke":
            x = x[int(2.5 * SR) :] if len(x) > 4 * SR else x
        hz, c = rate(x)
        hz *= dict(bike=1, scooter=1, duke=2, car=4, diesel=4, big=6)[n]
        P = pulses(x, hz)
        print(
            n, k, "firing %.1f/s (strength %.2f), %d pulses, %d ms" % (hz, c, len(P), len(P[0]) / SR * 1000 if P else 0)
        )
        L = dict(
            bike=(1700, 3800, 7600, 0.5),
            scooter=(1900, 4200, 7400, 0.5),
            duke=(1800, 4200, 8600, 0.5),
            car=(1100, 2600, 5200, 2),
            diesel=(900, 1900, 3600, 2),
            big=(700, 1400, 2400, 3),
        )[n]
        for i in range(3):
            A(f"E_{n}{i}", rev(P, L[i] / 60 * L[3], bright=(0, 0.25, 0.5)[i]))
        A(
            f"E_{n}_idle",
            rev(P, L[0] / 60 * L[3] * 0.62, jit=0.02)
            if n in ("duke", "scooter")
            else loop(x, 4 if len(x) > 4.5 * SR else None, 0.25, level=0.14),
        )
    for n in ("win", "lose"):
        A("M_" + n, shot(rd(f"out/{n}.mp3"), mx=4) * 1.3)
    x = rd("out/janti.mp3")
    used.discard("out/janti.mp3")
    T = int(32 * 60 / 130 * SR)
    o = int(0.02 * SR)
    y = x[o : o + T]
    y = y / np.sqrt((y * y).mean()) * 0.13
    p = int(0.1 * SR)
    A("L_janti", np.concatenate([y[-p:], y, y[:p]]))
    A("electric0", shot(g("electric-1"), mx=1.2))
    A("hiss0", shot(g("hiss-1"), mx=1.6))
    A("hiss1", shot(g("hiss-2"), mx=1.6))
    os.makedirs("s", exist_ok=True)
    [os.remove(f) for f in glob.glob("s/*")]
    from concurrent.futures import ThreadPoolExecutor

    def enc(q):
        n, x = q
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ac",
                "1",
                "-ar",
                str(SR),
                "-i",
                "-",
                "-ar",
                "44100" if n[0] in "LE" or len(x) > SR else "32000",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "72k" if n.startswith("L_") else "64k",
                f"s/{n}.mp3",
            ],
            input=x.astype(np.float32).tobytes(),
            check=True,
        )

    with ThreadPoolExecutor(4) as ex:
        list(ex.map(enc, B.items()))
    I = {}
    o = 0
    with open("snd.bin", "wb") as f:
        for n in sorted(B):
            d = open(f"s/{n}.mp3", "rb").read()
            I[n] = [o, len(d), round(len(B[n]) / SR, 3)]
            f.write(d)
            o += len(d)
    json.dump(I, open("snd.json", "w"), separators=(",", ":"))
    json.dump(sorted(re.sub(r".*/(sounds|audio|VCSL)/", "", u) for u in used), open("used.json", "w"))
    print(len(B), "sounds", round(o / 1e6, 2), "MB")
    bad = [
        (n, round(np.abs(x).max(), 2))
        for n, x in B.items()
        if not np.isfinite(x).all() or np.abs(x).max() > 1.02 or len(x) < 800
    ]
    print("bad", bad)

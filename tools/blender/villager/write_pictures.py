"""Fills the gaps round every island, lays the shade into the colour, and writes the two pictures the game reads."""
import numpy as np
from bake_model import to_srgb, write_webp
from places import MODELS


def spread(a, rounds=24):
    a = a.copy()
    have = a[:,:, 0] >= 0
    for _ in range(rounds):
        s = np.zeros_like(a)
        k = np.zeros(have.shape, np.float32)
        for d, ax in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            h = np.roll(have, d, ax)
            s += np.roll(a, d, ax)*h[:,:, None]
            k += h
        new = (~have) & (k > 0)
        a[new] = (s[new]/k[new][:, None])
        have|=new
    return a, have


def baked(name):
    a = np.load(name+".npy")
    a[a.max(2) <= 2e-4] = -1
    return a


c, h = spread(baked("colour"), 40)
c[~h] = (.1, .07, .05)
s, h = spread(baked("shade"))
s[~h] = 1
r, h = spread(baked("relief"))
r[~h] = (.5, .5, 1)
for _ in range(2):
    r = (r*4+np.roll(r, 1, 0)+np.roll(r, -1, 0)+np.roll(r, 1, 1)+np.roll(r, -1, 1))/8
v = r*2-1
v /= np.linalg.norm(v, axis=2)[:,:, None]
r = v*.5+.5
s = np.repeat(np.repeat(s, 2, 0), 2, 1)
print("relief mean", r.mean((0, 1)))
write_webp(to_srgb(1.55*c*np.maximum(.46, .36+.64*s))[::-1].astype(np.float32), MODELS
    +"/woodcutter-colour.webp", 82)
write_webp(r[::-1].astype(np.float32), MODELS+"/woodcutter-relief.webp", 90)

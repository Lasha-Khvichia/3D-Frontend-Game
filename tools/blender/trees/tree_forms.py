"""Every tree the game plants, by its numbers. A tree's name is what the game calls it (`forestShapes.ts`).

`trunk_radius` is the thickness at breast height, and what the game's block
round the trunk is made from: change it in both places.
"""

OAK = dict(kind="broadleaf", bark="oak", tiles=("oak-a", "oak-b"), tip=0.007, lift=0.06, turned=0.75)
BIRCH = dict(kind="broadleaf", bark="birch", tiles=("birch-a", "birch-b"), tip=0.005, lift=0.2, turned=0.6)

FORMS = {
    "oak-tall": dict(
        OAK, height=12.8, trunk_radius=0.3, bare_to=3.3, reach=4.3, widest_at=0.42, foot_wide=0.62, top_wide=0.3,
        masses=17, lump=0.38, leader=0.8, crook=0.5, spots=3200, step=0.33, sees=2.2, kill=0.62, cards=860, card=1.25, seed=3,
    ),
    "oak-wide": dict(
        OAK, height=11.2, trunk_radius=0.36, bare_to=2.6, reach=5.5, widest_at=0.4, foot_wide=0.7, top_wide=0.42,
        masses=21, lump=0.34, leader=0.5, crook=0.6, spots=3800, step=0.35, sees=2.4, kill=0.66, cards=980, card=1.36, seed=8,
    ),
    "birch-tall": dict(
        BIRCH, height=13.8, trunk_radius=0.17, bare_to=3.4, reach=2.5, widest_at=0.4, foot_wide=0.5, top_wide=0.2,
        masses=22, lump=0.4, leader=0.96, crook=0.45, spots=2300, step=0.28, sees=1.8, kill=0.5, cards=680, card=1.0, hang=0.6, seed=5,
    ),
    "birch-slim": dict(
        BIRCH, height=11.4, trunk_radius=0.13, bare_to=2.3, reach=2.0, widest_at=0.38, foot_wide=0.5, top_wide=0.2,
        masses=19, lump=0.42, leader=0.96, crook=0.55, spots=1700, step=0.27, sees=1.7, kill=0.48, cards=520, card=0.94, hang=0.65, seed=12,
    ),
    "spruce-old": dict(
        kind="spruce", bark="pine", tiles=("spruce-a", "spruce-b"), height=17.0, trunk_radius=0.25, bare_to=2.6,
        reach=3.3, gap=0.5, whorl=(5, 7), cards=1050, card=1.25, seed=2,
    ),
    "spruce-full": dict(
        kind="spruce", bark="pine", tiles=("spruce-a", "spruce-b"), height=12.8, trunk_radius=0.19, bare_to=0.75,
        reach=2.9, gap=0.44, whorl=(5, 7), cards=950, card=1.1, seed=9,
    ),
    "willow": dict(
        kind="broadleaf", bark="willow", tiles=("willow",), height=9.6, trunk_radius=0.34, bare_to=3.4, reach=4.3,
        widest_at=0.45, foot_wide=0.8, top_wide=0.35, masses=17, lump=0.33, leader=0.4, crook=0.6, spots=2600, step=0.34,
        sees=2.3, kill=0.66, tip=0.006, lift=0.14, turned=0.35, cards=760, card=1.7, hang=3.0, curtain=3, seed=6,
    ),
    "hazel": dict(
        kind="bush", bark="birch", tiles=("hazel",), height=2.3, trunk_radius=0.035, stems=11, shoots=4, lean=0.75,
        turned=0.8, cards=120, card=0.8, seed=4,
    ),
}
# The barks' photographs, in metres across and up.
BARK_SIZE = {"oak": (1.0, 2.0), "birch": (0.8, 1.6), "pine": (1.0, 1.0), "willow": (1.0, 1.0)}

// How the director shoots the run (daedala/director): stages that follow each other within a second share one shot (the
// captions still go stage by stage). For each shot: the kind, how far, from where (azimuth 0: from the front, positive
// toward the right; elevation above the level), the moments to slow down for, and how long before its first stage (sim s)
// to cut to it: short where stages follow closely, so a shot is not cut away before its own moment.
export const OVERVIEW = { centre: [0.0, 1.12, -0.08], radius: 1.5, eye: [0.15, 1.72, 2.55], look: [0.0, 1.1, -0.1], fov: 38 };

export const GROUPS = [
  { stages: ['press'], shot: { kind: 'push', distance: 0.34, azimuth: 25, elevation: 18, fov: 34 } },
  { stages: ['rails'], shot: { kind: 'track', follow: 'ball', distance: 0.5, azimuth: 12, elevation: 16, fov: 36 } },
  { stages: ['helix'], shot: { kind: 'orbit', distance: 0.42, azimuth: 30, elevation: 22, orbit: 14, fov: 36 } },
  { stages: ['seesaw'], shot: { kind: 'static', distance: 0.32, azimuth: 28, elevation: 16, slow: 0.4, fov: 34 } },
  { stages: ['dominoes'], shot: { lead: 0.1, kind: 'crane', distance: 0.62, azimuth: 18, elevation: 24, crane: 10, fov: 38 } },
  { stages: ['growing'], shot: { lead: 0.2, kind: 'static', distance: 0.62, azimuth: 32, elevation: 12, slow: 0.5, fov: 38 } },
  { stages: ['book'], shot: { lead: 0.25, kind: 'push', distance: 0.42, azimuth: -18, elevation: 12, slow: 0.3, fov: 36 } },
  { stages: ['fuse'], shot: { lead: 0.0, kind: 'push', distance: 0.22, azimuth: 24, elevation: 6, push: [1.25, 0.85], fov: 32 } },
  { stages: ['weight', 'bellows'], shot: { lead: 0.15, kind: 'static', distance: 0.46, azimuth: 22, elevation: 14, slow: 0.35, fov: 36 } },
  { stages: ['sail'], shot: { lead: 0.0, kind: 'track', follow: 'boat', distance: 0.44, azimuth: 14, elevation: 34, slow: 0.35, fov: 34 } },
  { stages: ['release', 'smash'], shot: { lead: 0.05, kind: 'static', distance: 0.62, azimuth: 70, elevation: 10, slow: 0.2, fov: 36 }, focus: 'pot' },
  { stages: ['tip', 'pour'], shot: { lead: 0.0, kind: 'static', distance: 0.4, azimuth: 52, elevation: 18, slow: 0.45, fov: 34 } },
  { stages: ['balance', 'sand'], shot: { lead: 0.0, kind: 'static', distance: 0.55, azimuth: 8, elevation: 20, slow: 0.85, fov: 36 }, focus: 'balance_sand' },
  { stages: ['bucket', 'gears'], shot: { lead: 0.2, kind: 'static', distance: 0.7, azimuth: 6, elevation: 4, fov: 38 }, focus: 'train' },
  { stages: ['curtain'], shot: { lead: 0.1, kind: 'crane', distance: 1.35, azimuth: 4, elevation: 4, crane: 6, fov: 40 } },
  { stages: ['lens'], shot: { lead: 0.1, kind: 'push', distance: 0.46, azimuth: 27, elevation: 20, slow: 0.6, push: [1.2, 0.9], fov: 34 } },
  { stages: ['tap', 'tea'], shot: { lead: 0.0, kind: 'push', distance: 0.34, azimuth: 24, elevation: 22, slow: 0.6, fov: 34 } },
  { stages: ['scale'], shot: { lead: 0.2, kind: 'static', distance: 0.4, azimuth: 30, elevation: 14, fov: 36 } },
  { stages: ['flag', 'bell'], shot: { lead: 0.2, kind: 'track', follow: 'carriage', distance: 0.6, azimuth: 12, elevation: 12, slow: 0.6, hold: 2.5, fov: 38 } },
];


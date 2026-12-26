import type { Point2D, RoomTemplate, TileAsset } from '../types';

function makeEllipsePolygon(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  segments = 24,
): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({
      x: cx + Math.cos(a) * rx,
      y: cy + Math.sin(a) * ry,
    });
  }
  return pts;
}

export const TILE_CATEGORY_OPTIONS = [
  'Bathroom',
  'Kitchen',
  'Bedroom',
  'Living Room',
  'Floor',
  'Wall',
  'Exterior',
] as const;

export const ADMIN_SIZE_PRESETS = [
  { label: '2×2 ft', widthCm: 60, heightCm: 60 },
  { label: '2×4 ft', widthCm: 120, heightCm: 60 },
  { label: '1×2 ft', widthCm: 60, heightCm: 30 },
  { label: '4×4 ft', widthCm: 120, heightCm: 120 },
  { label: '12×18 in', widthCm: 45, heightCm: 30 },
  { label: '1×1 ft', widthCm: 30, heightCm: 30 },
  { label: '15×60 cm Plank', widthCm: 60, heightCm: 15 },
];

export const SAMPLE_TILES: TileAsset[] = [
  {
    id: 'tile-calacatta',
    name: 'Calacatta Gold Porcelain',
    src: '/assets/tile-calacatta.jpg',
    isSample: true,
    sizeLabel: '2×4 ft',
    widthCm: 120,
    heightCm: 60,
    categories: ['Bathroom', 'Living Room', 'Wall', 'Floor'],
    finish: 'satin',
    description: 'Warm white marble veining suited for bright walls and spacious floors.',
    widthPx: 1024,
    heightPx: 1024,
    aspectRatio: 1,
    dominantColors: ['#f5f3ef', '#dcd8d1', '#b9aea0', '#8f877d'],
  },
  {
    id: 'tile-travertine',
    name: 'Roman Travertine Stone',
    src: '/assets/tile-travertine.jpg',
    isSample: true,
    sizeLabel: '2×2 ft',
    widthCm: 60,
    heightCm: 60,
    categories: ['Bathroom', 'Bedroom', 'Floor', 'Exterior'],
    finish: 'matte',
    description: 'Natural sand-toned stone finish ideal for calm floors and wet areas.',
    widthPx: 1024,
    heightPx: 1024,
    aspectRatio: 1,
    dominantColors: ['#d7ccb9', '#c4b69f', '#a89982', '#ebe4d8'],
  },
  {
    id: 'tile-sage-ceramic',
    name: 'Celadon Sage Zellige',
    src: '/assets/tile-sage-ceramic.jpg',
    isSample: true,
    sizeLabel: '1×2 ft',
    widthCm: 60,
    heightCm: 30,
    categories: ['Kitchen', 'Bathroom', 'Wall'],
    finish: 'glossy',
    description: 'Soft sage glazed ceramic face crafted for accent walls and backsplashes.',
    widthPx: 1024,
    heightPx: 1024,
    aspectRatio: 1,
    dominantColors: ['#8d9c8e', '#748476', '#a4b2a4', '#5c6b5e'],
  },
];

export const ROOM_TEMPLATES: RoomTemplate[] = [
  {
    id: 'room-bathroom-modern',
    name: 'Modern Minimalist Bathroom',
    category: 'bathroom',
    description: 'Floating oak vanity, brass mirror & walk-in glass shower',
    src: '/assets/room-bathroom-modern.jpg',
    isSample: true,
    surfaces: [
      {
        id: 'floor-main',
        label: 'Bathroom Floor',
        role: 'floor',
        // Extrapolated along the exact left & right baseboard vanishing lines down to y = 1.0
        quad: [
          { x: 0.3, y: 0.778 },
          { x: 0.867, y: 0.778 },
          { x: 1.099, y: 1.0 },
          { x: 0.118, y: 1.0 },
        ],
        widthMeters: 2.8,
        heightMeters: 2.5,
        lightingBlend: 0.88,
      },
      {
        id: 'wall-back',
        label: 'Back Wall',
        role: 'wall',
        quad: [
          { x: 0.3, y: 0.175 },
          { x: 0.867, y: 0.178 },
          { x: 0.867, y: 0.778 },
          { x: 0.3, y: 0.778 },
        ],
        widthMeters: 3.1,
        heightMeters: 2.5,
        lightingBlend: 0.85,
      },
      {
        id: 'wall-left',
        label: 'Left Window Wall',
        role: 'wall',
        quad: [
          { x: -0.05, y: -0.029 },
          { x: 0.3, y: 0.175 },
          { x: 0.3, y: 0.778 },
          { x: -0.05, y: 1.222 },
        ],
        widthMeters: 2.2,
        heightMeters: 2.5,
        lightingBlend: 0.85,
        excludePolygons: [
          [
            { x: 0.2, y: 0.105 },
            { x: 0.285, y: 0.165 },
            { x: 0.285, y: 0.768 },
            { x: 0.2, y: 0.785 },
          ],
        ],
      },
      {
        id: 'wall-right',
        label: 'Right Shower Wall',
        role: 'wall',
        quad: [
          { x: 0.867, y: 0.178 },
          { x: 1.0, y: 0.088 },
          { x: 1.0, y: 0.905 },
          { x: 0.867, y: 0.778 },
        ],
        widthMeters: 1.6,
        heightMeters: 2.5,
        lightingBlend: 0.85,
      },
    ],
    globalExcludePolygons: [
      // Round brass mirror
      makeEllipsePolygon(0.495, 0.382, 0.092, 0.118, 28),
      // Floating oak vanity + white basin + faucet
      [
        { x: 0.328, y: 0.585 },
        { x: 0.435, y: 0.585 },
        { x: 0.435, y: 0.556 },
        { x: 0.489, y: 0.556 },
        { x: 0.489, y: 0.514 },
        { x: 0.506, y: 0.514 },
        { x: 0.506, y: 0.556 },
        { x: 0.563, y: 0.556 },
        { x: 0.563, y: 0.585 },
        { x: 0.668, y: 0.585 },
        { x: 0.668, y: 0.742 },
        { x: 0.328, y: 0.742 },
      ],
    ],
  },
  {
    id: 'room-bathroom-compact',
    name: 'Compact Shower Bathroom',
    category: 'bathroom',
    description: 'Central glass enclosure, wall-hung toilet & floating sink',
    src: '/assets/room-bathroom-compact.jpg',
    isSample: true,
    surfaces: [
      {
        id: 'floor-main',
        label: 'Bathroom Floor',
        role: 'floor',
        quad: [
          { x: 0.244, y: 0.774 },
          { x: 0.755, y: 0.774 },
          { x: 0.96, y: 1.0 },
          { x: 0.036, y: 1.0 },
        ],
        widthMeters: 2.3,
        heightMeters: 2.1,
        lightingBlend: 0.9,
      },
      {
        id: 'wall-back',
        label: 'Back Shower Wall',
        role: 'wall',
        quad: [
          { x: 0.244, y: 0.068 },
          { x: 0.755, y: 0.068 },
          { x: 0.755, y: 0.774 },
          { x: 0.244, y: 0.774 },
        ],
        widthMeters: 2.4,
        heightMeters: 2.5,
        lightingBlend: 0.88,
      },
      {
        id: 'wall-left',
        label: 'Left Wall',
        role: 'wall',
        quad: [
          { x: 0.0, y: 0.0 },
          { x: 0.244, y: 0.068 },
          { x: 0.244, y: 0.774 },
          { x: 0.0, y: 1.0 },
        ],
        widthMeters: 1.9,
        heightMeters: 2.5,
        lightingBlend: 0.86,
      },
      {
        id: 'wall-right',
        label: 'Right Wall',
        role: 'wall',
        quad: [
          { x: 0.755, y: 0.068 },
          { x: 1.0, y: 0.0 },
          { x: 1.0, y: 1.0 },
          { x: 0.755, y: 0.774 },
        ],
        widthMeters: 1.9,
        heightMeters: 2.5,
        lightingBlend: 0.86,
      },
    ],
    globalExcludePolygons: [
      // Wall-hung toilet
      [
        { x: 0.045, y: 0.735 },
        { x: 0.238, y: 0.735 },
        { x: 0.238, y: 0.875 },
        { x: 0.145, y: 0.916 },
        { x: 0.045, y: 0.916 },
      ],
      // Flush plate
      [
        { x: 0.058, y: 0.518 },
        { x: 0.115, y: 0.518 },
        { x: 0.115, y: 0.594 },
        { x: 0.058, y: 0.594 },
      ],
      // Floating sink + faucet + bottle trap
      [
        { x: 0.81, y: 0.598 },
        { x: 0.91, y: 0.538 },
        { x: 1.0, y: 0.538 },
        { x: 1.0, y: 0.798 },
        { x: 0.892, y: 0.798 },
        { x: 0.892, y: 0.708 },
        { x: 0.81, y: 0.678 },
      ],
      // Right wall mirror
      [
        { x: 0.912, y: 0.142 },
        { x: 1.0, y: 0.088 },
        { x: 1.0, y: 0.488 },
        { x: 0.912, y: 0.488 },
      ],
      // Overhead rain showerhead
      [
        { x: 0.474, y: 0.22 },
        { x: 0.525, y: 0.22 },
        { x: 0.525, y: 0.272 },
        { x: 0.474, y: 0.272 },
      ],
      // Shower mixer & hand shower
      [
        { x: 0.482, y: 0.498 },
        { x: 0.562, y: 0.475 },
        { x: 0.562, y: 0.66 },
        { x: 0.482, y: 0.66 },
      ],
    ],
  },
  {
    id: 'room-kitchen',
    name: 'Minimalist Oak Kitchen',
    category: 'kitchen',
    description: 'Clean backsplash wall, oak floating shelf & flat floor',
    src: '/assets/room-kitchen.jpg',
    isSample: true,
    surfaces: [
      {
        id: 'floor-main',
        label: 'Kitchen Floor',
        role: 'floor',
        // True vanishing-point floor quad matching the left/right baseboard angles
        quad: [
          { x: 0.036, y: 0.862 },
          { x: 0.964, y: 0.862 },
          { x: 1.12, y: 1.0 },
          { x: -0.12, y: 1.0 },
        ],
        widthMeters: 3.6,
        heightMeters: 1.6,
        lightingBlend: 0.88,
      },
      {
        id: 'wall-back',
        label: 'Backsplash & Feature Wall',
        role: 'wall',
        quad: [
          { x: 0.112, y: 0.125 },
          { x: 0.89, y: 0.125 },
          { x: 0.89, y: 0.562 },
          { x: 0.112, y: 0.562 },
        ],
        widthMeters: 3.6,
        heightMeters: 1.5,
        lightingBlend: 0.86,
      },
      {
        id: 'wall-left',
        label: 'Left Side Wall',
        role: 'wall',
        quad: [
          { x: 0.0, y: 0.025 },
          { x: 0.112, y: 0.125 },
          { x: 0.112, y: 0.858 },
          { x: 0.0, y: 0.922 },
        ],
        widthMeters: 1.2,
        heightMeters: 2.5,
        lightingBlend: 0.86,
      },
      {
        id: 'wall-right',
        label: 'Right Side Wall',
        role: 'wall',
        quad: [
          { x: 0.89, y: 0.125 },
          { x: 1.0, y: 0.025 },
          { x: 1.0, y: 0.922 },
          { x: 0.89, y: 0.858 },
        ],
        widthMeters: 1.2,
        heightMeters: 2.5,
        lightingBlend: 0.86,
      },
    ],
    globalExcludePolygons: [
      // Floating oak shelf
      [
        { x: 0.078, y: 0.344 },
        { x: 0.922, y: 0.344 },
        { x: 0.922, y: 0.366 },
        { x: 0.078, y: 0.366 },
      ],
      // Countertop & lower cabinets
      [
        { x: 0.033, y: 0.562 },
        { x: 0.967, y: 0.562 },
        { x: 0.967, y: 0.864 },
        { x: 0.033, y: 0.864 },
      ],
      // Faucet
      [
        { x: 0.312, y: 0.464 },
        { x: 0.348, y: 0.464 },
        { x: 0.348, y: 0.562 },
        { x: 0.312, y: 0.562 },
      ],
      // Bowl
      [
        { x: 0.497, y: 0.53 },
        { x: 0.568, y: 0.53 },
        { x: 0.568, y: 0.564 },
        { x: 0.497, y: 0.564 },
      ],
    ],
  },
  {
    id: 'room-bedroom',
    name: 'Serene Minimalist Bedroom',
    category: 'bedroom',
    description: 'Platform linen bed, floating oak nightstands & sheer curtain',
    src: '/assets/room-bedroom.jpg',
    isSample: true,
    surfaces: [
      {
        id: 'floor-main',
        label: 'Bedroom Floor',
        role: 'floor',
        quad: [
          { x: 0.273, y: 0.654 },
          { x: 0.725, y: 0.654 },
          { x: 1.103, y: 1.0 },
          { x: -0.103, y: 1.0 },
        ],
        widthMeters: 3.8,
        heightMeters: 3.6,
        lightingBlend: 0.9,
      },
      {
        id: 'wall-back',
        label: 'Back Headboard Wall',
        role: 'wall',
        quad: [
          { x: 0.273, y: 0.228 },
          { x: 0.725, y: 0.228 },
          { x: 0.725, y: 0.654 },
          { x: 0.273, y: 0.654 },
        ],
        widthMeters: 3.8,
        heightMeters: 2.6,
        lightingBlend: 0.87,
      },
      {
        id: 'wall-left',
        label: 'Left Window Wall',
        role: 'wall',
        quad: [
          { x: 0.0, y: 0.0 },
          { x: 0.273, y: 0.228 },
          { x: 0.273, y: 0.654 },
          { x: 0.0, y: 0.905 },
        ],
        widthMeters: 3.2,
        heightMeters: 2.6,
        lightingBlend: 0.86,
      },
      {
        id: 'wall-right',
        label: 'Right Side Wall',
        role: 'wall',
        quad: [
          { x: 0.725, y: 0.228 },
          { x: 1.0, y: 0.0 },
          { x: 1.0, y: 0.905 },
          { x: 0.725, y: 0.654 },
        ],
        widthMeters: 3.2,
        heightMeters: 2.6,
        lightingBlend: 0.86,
      },
    ],
    globalExcludePolygons: [
      // Bed headboard, mattress, duvet & pillows
      [
        { x: 0.376, y: 0.517 },
        { x: 0.625, y: 0.517 },
        { x: 0.625, y: 0.6 },
        { x: 0.706, y: 0.724 },
        { x: 0.706, y: 0.79 },
        { x: 0.685, y: 0.796 },
        { x: 0.315, y: 0.796 },
        { x: 0.294, y: 0.785 },
        { x: 0.294, y: 0.724 },
        { x: 0.376, y: 0.6 },
      ],
      // Left floating nightstand & lamp
      [
        { x: 0.295, y: 0.548 },
        { x: 0.365, y: 0.548 },
        { x: 0.365, y: 0.642 },
        { x: 0.295, y: 0.642 },
      ],
      // Right floating nightstand & lamp
      [
        { x: 0.635, y: 0.548 },
        { x: 0.705, y: 0.548 },
        { x: 0.705, y: 0.642 },
        { x: 0.635, y: 0.642 },
      ],
      // Sheer white curtain on left window
      [
        { x: 0.13, y: 0.095 },
        { x: 0.272, y: 0.215 },
        { x: 0.272, y: 0.692 },
        { x: 0.132, y: 0.785 },
      ],
    ],
  },
];

export const GROUT_PRESETS = [
  { name: 'Alabaster', hex: '#ece9e3' },
  { name: 'Warm Sand', hex: '#d4cab9' },
  { name: 'Stone Grey', hex: '#a9a299' },
  { name: 'Pewter', hex: '#76716b' },
  { name: 'Charcoal', hex: '#3e3b37' },
];

export const TILE_SIZE_PRESETS = [
  { label: '2×2 ft (60×60 cm)', widthCm: 60, heightCm: 60 },
  { label: '2×4 ft (60×120 cm)', widthCm: 120, heightCm: 60 },
  { label: '1×2 ft (30×60 cm)', widthCm: 60, heightCm: 30 },
  { label: '4×4 ft (120×120 cm)', widthCm: 120, heightCm: 120 },
  { label: '12×18 in (30×45 cm)', widthCm: 45, heightCm: 30 },
  { label: '1×1 ft (30×30 cm)', widthCm: 30, heightCm: 30 },
  { label: '15×60 cm Plank', widthCm: 60, heightCm: 15 },
];

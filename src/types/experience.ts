export type ScenePhase =
  | 'black_start'
  | 'intro_cinematic'
  | 'explore'
  | 'telescope_enter'
  | 'telescope_gaze'
  | 'constellation_reveal'
  | 'camera_pullback'
  | 'birthday_message'
  | 'celebration_finale';

export type ConstellationLayer = 'anchor' | 'facial' | 'silhouette' | 'web';

export interface ConstellationStar {
  id: number;
  x: number;
  y: number;
  z: number;
  size: number;
  brightness: number;
  colorTemp: number;
  layer: ConstellationLayer;
  revealTime: number;
  twinklePhase: number;
  twinkleSpeed: number;
}

export interface ConstellationConnection {
  from: number;
  to: number;
  strength: number;
  layer: string;
  revealTime: number;
}

export interface ConstellationPortraitData {
  version: number;
  source: string;
  starCount: number;
  connectionCount: number;
  stars: ConstellationStar[];
  connections: ConstellationConnection[];
}

export interface JoystickInput {
  x: number; // -1..1 left/right
  y: number; // -1..1 forward/backward
}

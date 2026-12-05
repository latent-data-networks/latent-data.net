// The paper shader's values (DA-01 6.4). Adapted from Paper Shaders' paper texture (Apache-2.0); each value is its
// uniform, without the u_ prefix. The shader multiplies over the CSS paper, so the stock colour and light stay in tokens.css.
export const paperShader = {
  shadow: '#b8ab98', // colour of the relief's shaded side
  angle: 315, // light direction, degrees clockwise from the top: upper left
  seed: 137,
  roughness: 0.18, // fine tooth
  roughnessSize: 0.08,
  roughnessRows: 0, // 0 cotton scatter; towards 1, laid-paper rows
  fiber: 0.25,
  fiberSize: 0.18,
  drops: 0.05, // rare flecks
  folds: 0,
  crumples: 0,
  wrinkles: 0,
  scale: 1,
};

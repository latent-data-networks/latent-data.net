// The paper shader: Paper Shaders' paper texture (Apache-2.0, @paper-design/shaders) drawn once behind the page and
// multiplied over the CSS paper. Static, so nothing runs after the first frame. Without WebGL2 the CSS paper shows alone.
import { ShaderMount, paperTextureFragmentShader, getShaderNoiseTexture, getShaderColorFromString, defaultPatternSizing, ShaderFitOptions } from '@paper-design/shaders';
import { paperShader as P } from '../site/paper-shader';

// The uniforms for a set of values, as in paper-shader.ts.
export function uniformsFrom(v) {
  return {
    u_scale: v.scale, u_colorShadow: getShaderColorFromString(v.shadow), u_angle: v.angle, u_seed: v.seed,
    u_roughness: v.roughness, u_roughnessSize: v.roughnessSize, u_roughnessRows: v.roughnessRows,
    u_fiber: v.fiber, u_fiberSize: v.fiberSize, u_drops: v.drops, u_folds: v.folds, u_crumples: v.crumples, u_wrinkles: v.wrinkles,
  };
}

export async function startPaper(holder, values = P) {
  try {
    const noise = getShaderNoiseTexture();
    if (noise && !noise.complete) await noise.decode();
    const mount = new ShaderMount(holder, paperTextureFragmentShader, {
      ...Object.fromEntries(Object.entries(defaultPatternSizing).map(([k, v]) => [`u_${k}`, k === 'fit' ? ShaderFitOptions[v] : v])),
      u_image: undefined, u_isImage: false, u_imageAspectRatio: 1, u_blending: 0, u_distortion: 0, u_clip: false,
      u_colorBack: getShaderColorFromString('#ffffff'),
      u_colorPaper: getShaderColorFromString('#ffffff'),
      u_foldSizeX: 0.5, u_foldSizeY: 0.5, u_foldOffsetX: 0, u_foldOffsetY: 0, u_wrinkleSize: 0.5, u_crumpleCount: 5,
      ...uniformsFrom(values),
      u_noiseTexture: noise,
    }, undefined, 0);
    holder.dataset.paper = 'on';
    return mount;
  } catch (e) {
    holder.dataset.paper = 'off';
    console.error('paper shader', e);
    return null;
  }
}

export const MAX_CALM_PLACES = 8;

const INK = `
uniform float uLight;
uniform vec2 uScreen;
uniform vec4 uCalm[${String(MAX_CALM_PLACES)}];
uniform float uCalmEdge[${String(MAX_CALM_PLACES)}];
float clearance() {
    vec2 here = gl_FragCoord.xy * uScreen;
    float open = 1.0;
    for (int index = 0; index < ${String(MAX_CALM_PLACES)}; index++) {
        vec4 calm = uCalm[index];
        vec2 away = max(abs(here - calm.xy) - calm.zw, 0.0);
        open *= smoothstep(0.0, uCalmEdge[index], length(away));
    }
    return open;
}
vec4 ink(vec3 light) {
    vec3 glow = light * clearance();
    if (uLight < 0.5) return vec4(glow, 1.0);
    float strength = clamp(max(glow.r, max(glow.g, glow.b)), 0.0, 1.0);
    vec3 hue = glow / max(strength, 1e-4);
    float accent = smoothstep(0.16, 0.5, 1.0 - min(hue.r, hue.g));
    vec3 tint = mix(vec3(0.07, 0.07, 0.09), vec3(0.27, 0.32, 0.92), accent);
    return vec4(tint, pow(strength, 0.82));
}
`;

const WAVE = `
float wave(vec2 p, float t) {
    float ripple = sin(length(p - vec2(-0.2, 0.34)) * 7.0 - t * 1.25);
    return sin(p.x * 5.0 + t * 0.9) * 0.03
        + sin(p.y * 7.0 - t * 0.7 + p.x * 3.0) * 0.022
        + pow(max(0.0, ripple), 14.0) * 0.07;
}
`;

export const PARTICLES_VERTEX = `
attribute vec4 fromShape;
attribute vec4 toShape;
attribute vec2 chance;
attribute float layer;
uniform mat4 uFrom;
uniform mat4 uTo;
uniform vec3 uFromKind;
uniform vec3 uToKind;
uniform vec3 uPointer;
uniform float uAspect;
uniform float uBlend;
uniform float uFromShare;
uniform float uToShare;
uniform float uLayer;
uniform float uLayerLight;
uniform float uPixel;
uniform float uSide;
uniform float uTime;
varying float vAccent;
varying float vLight;
${WAVE}
vec4 placed(vec4 particle, mat4 pose, vec3 kind) {
    float light = particle.w;
    vec3 p = particle.xyz;
    if (kind.x > 0.5) {
        float height = wave(p.xy, uTime);
        p.z += height;
        light *= 0.75 + height * 11.0;
    }
    if (kind.z > 0.5) {
        float open = uLayerLight * (1.0 - smoothstep(0.0, 1.0, abs(layer - uLayer)));
        light *= 0.62 + open * 0.6;
        p.x += open * 0.16 * uSide;
        light += open * 0.35 * step(0.6, open) * step(0.01, particle.w);
    }
    if (kind.y > 0.5) {
        light *= smoothstep(-0.12, 0.45, normalize(mat3(pose) * p).z);
    }
    return vec4((pose * vec4(p, 1.0)).xyz, light);
}
void main() {
    vec4 start = placed(fromShape, uFrom, uFromKind);
    vec4 finish = placed(toShape, uTo, uToKind);
    float amount = smoothstep(chance.x * 0.38, 0.62 + chance.x * 0.38, uBlend);
    float flight = sin(amount * 3.14159);
    vec3 p = mix(start.xyz, finish.xyz, amount);
    p += flight * (0.35 + chance.y * 0.9) * vec3(
        sin(chance.y * 40.0 + uTime * 0.6),
        cos(chance.x * 47.0 - uTime * 0.5),
        sin(chance.x * 31.0)
    );
    vec4 view = viewMatrix * vec4(p, 1.0);
    vec4 clip = projectionMatrix * view;
    vec2 away = (clip.xy / clip.w - uPointer.xy) * vec2(uAspect, 1.0);
    float near = exp(-dot(away, away) * 26.0) * uPointer.z;
    clip.xy += normalize(away + 1e-4) / vec2(uAspect, 1.0) * near * 0.035 * clip.w;
    gl_Position = clip;
    float light = mix(start.w, finish.w, amount)
        * step(chance.y, mix(uFromShare, uToShare, amount));
    vLight = min(light, 1.15) + near * 0.5 * step(0.05, light);
    vAccent = smoothstep(1.25, 1.45, mix(fromShape.w, toShape.w, amount));
    gl_PointSize = uPixel * (18.6 / -view.z) * (0.75 + vLight * 0.5 + vAccent * 0.7);
}
`;

export const PARTICLES_FRAGMENT = `
${INK}
uniform float uOpacity;
varying float vAccent;
varying float vLight;
void main() {
    float disc = smoothstep(0.5, 0.28, length(gl_PointCoord - 0.5));
    vec3 tone = mix(vec3(0.93, 0.94, 1.0), vec3(0.42, 0.47, 1.0), vAccent);
    gl_FragColor = ink(tone * vLight * disc * uOpacity);
}
`;

export const LINKS_VERTEX = `
attribute vec3 link;
uniform mat4 uPose;
uniform float uTime;
varying vec3 vLink;
${WAVE}
void main() {
    vLink = link;
    vec3 p = position;
    p.z += wave(p.xy, uTime) + 0.004;
    gl_Position = projectionMatrix * viewMatrix * uPose * vec4(p, 1.0);
}
`;

export const LINKS_FRAGMENT = `
${INK}
uniform float uGrowth;
uniform float uOpacity;
uniform float uTime;
varying vec3 vLink;
void main() {
    float on = step(vLink.x, uGrowth);
    float tip = smoothstep(0.12, 0.0, uGrowth - vLink.x) * on * step(uGrowth, 1.1);
    float beat = abs(fract(vLink.y - uTime * 0.28 + vLink.z) - 0.5) * 7.0;
    float pulse = pow(max(0.0, 1.0 - beat), 2.0) * on;
    vec3 glow = vec3(0.42, 0.46, 0.92) * on * 0.62
        + vec3(0.7, 0.74, 1.0) * tip
        + vec3(0.85, 0.88, 1.0) * pulse * 0.8;
    gl_FragColor = ink(glow * uOpacity);
}
`;

export const NODES_VERTEX = `
attribute float reach;
uniform mat4 uPose;
uniform float uGrowth;
uniform float uPixel;
uniform float uSize;
uniform float uTime;
varying float vOn;
${WAVE}
void main() {
    vOn = step(reach, uGrowth);
    vec3 p = position;
    p.z += wave(p.xy, uTime) + 0.006;
    vec4 view = viewMatrix * uPose * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uPixel * uSize * (18.6 / -view.z) * (4.6 + vOn * 4.0);
}
`;

export const NODES_FRAGMENT = `
${INK}
uniform float uOpacity;
varying float vOn;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float disc = smoothstep(0.2, 0.14, d) + smoothstep(0.5, 0.2, d) * 0.22 * vOn;
    gl_FragColor = ink(mix(vec3(0.62, 0.62, 0.68), vec3(1.0), vOn) * disc * uOpacity);
}
`;

export const ARCS_VERTEX = `
attribute float along;
uniform mat4 uPose;
varying float vAlong;
varying float vFacing;
void main() {
    vAlong = along;
    vFacing = normalize(mat3(uPose) * position).z;
    gl_Position = projectionMatrix * viewMatrix * uPose * vec4(position, 1.0);
}
`;

export const ARCS_FRAGMENT = `
${INK}
uniform float uGrowth;
uniform float uHeat;
uniform float uOpacity;
uniform float uTime;
varying float vAlong;
varying float vFacing;
void main() {
    float on = step(vAlong, uGrowth);
    float beat = abs(fract(vAlong - uTime * 0.5) - 0.5) * 6.0;
    float pulse = pow(max(0.0, 1.0 - beat), 2.0);
    vec3 glow = vec3(0.4, 0.45, 1.0) * (0.35 + uHeat * 0.9) + vec3(pulse * uHeat);
    gl_FragColor = ink(glow * on * uOpacity * smoothstep(-0.02, 0.3, vFacing));
}
`;

export const PINS_VERTEX = `
attribute float place;
uniform mat4 uPose;
uniform float uPixel;
uniform float uPlace;
uniform float uSize;
varying float vFacing;
varying float vOn;
void main() {
    vOn = (abs(place - uPlace) < 0.5 || place < -0.5) ? 1.0 : 0.0;
    vFacing = normalize(mat3(uPose) * position).z;
    vec4 view = viewMatrix * uPose * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = uPixel * uSize * (18.6 / -view.z) * 22.0;
}
`;

export const PINS_FRAGMENT = `
${INK}
uniform float uOpacity;
uniform float uTime;
varying float vFacing;
varying float vOn;
void main() {
    float d = length(gl_PointCoord - 0.5);
    float dot = smoothstep(0.11, 0.08, d);
    float spread = fract(uTime * 0.6);
    float ring = smoothstep(0.03, 0.0, abs(d - spread * 0.46)) * (1.0 - spread) * vOn;
    float light = dot * (0.5 + vOn * 0.5) + ring;
    gl_FragColor = ink(vec3(light * uOpacity * smoothstep(0.0, 0.25, vFacing)));
}
`;

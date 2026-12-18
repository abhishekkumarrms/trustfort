uniform float uScrollSpeed;
uniform float uCurveStrength;
uniform float uCurveFrequency;
uniform vec2 uCurveDir;
uniform vec2 uCurvePerp;

varying vec2 vUv;

#define PI 3.141592653

void main() {
  vec3 pos = position;

  // Stretch along the direction of travel, driven by the scroll velocity.
  pos.x += sin(uv.y * PI) * uScrollSpeed;

  // Wavy displacement perpendicular to the carousel path (world space), so the
  // whole strip undulates as one continuous curve regardless of where cards are.
  vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
  float along = dot(worldPosition.xy, uCurveDir);
  worldPosition.xy += uCurvePerp * cos(along * uCurveFrequency) * uCurveStrength;

  gl_Position = projectionMatrix * viewMatrix * worldPosition;

  // VARYINGS
  vUv = uv;
}

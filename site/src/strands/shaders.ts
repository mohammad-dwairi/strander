/** The strands on screen: a middle one and six around it, as in a real cable. */
export const STRANDS = 7
/** How many points the middle line of a strand has. */
export const POINTS = 150
/** How many corners a strand has around it. */
export const SIDES = 16

/*
 * A strand is a tube around a line of points, which a texture holds: a row for each strand, with the place of a point in
 * pixels and how long the strand is up to it.
 */
export const VERTEX = `#version 300 es
precision highp float;
uniform highp sampler2D points;
uniform vec2 size;
uniform vec4 looks[${STRANDS}];
uniform vec3 colours[${STRANDS}];
out vec3 normal;
out vec3 colour;
out float turn;
out float along;
out float depth;
out float lit;
out float share;

vec4 at(int index) { return texelFetch(points, ivec2(clamp(index, 0, ${POINTS - 1}), gl_InstanceID), 0); }

void main() {
  int index = gl_VertexID / ${SIDES + 1};
  turn = float(gl_VertexID % ${SIDES + 1}) / ${SIDES}.0 * 6.2831853;
  vec4 here = at(index);
  vec3 ahead = normalize(at(index + 1).xyz - at(index - 1).xyz + vec3(1e-4, 0.0, 0.0));
  vec3 aside = abs(ahead.z) > 0.96 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 u = normalize(cross(ahead, aside));
  vec3 v = cross(u, ahead);
  vec4 look = looks[gl_InstanceID];
  normal = cos(turn) * u + sin(turn) * v;
  vec3 place = here.xyz + normal * look.x;
  float nearness = 1500.0 / (1500.0 - place.z);
  vec2 middle = size * 0.5;
  vec2 seen = (place.xy - middle) * nearness / middle;
  gl_Position = vec4(seen.x, -seen.y, -place.z / 3000.0, 1.0);
  colour = colours[gl_InstanceID];
  along = here.w / max(look.x, 1.0);
  depth = here.z;
  lit = look.y;
  share = float(index) / ${POINTS - 1}.0 - look.z;
}`

/* Three threads are twisted into each strand. The light comes from above, as on the metal of the logo. */
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 normal;
in vec3 colour;
in float turn;
in float along;
in float depth;
in float lit;
in float share;
uniform vec3 ground;
out vec4 paint;

void main() {
  if (share > 0.0) discard;
  float twist = turn * 3.0 + along * 0.85;
  float ridge = abs(sin(twist * 0.5));
  vec3 n = normalize(normal + vec3(0.0, cos(twist * 0.5) * sign(sin(twist * 0.5)) * 0.42, 0.0));
  float day = clamp(dot(n, normalize(vec3(-0.35, -0.8, 0.55))) * 0.6 + 0.4, 0.0, 1.0);
  float shine = pow(max(dot(n, normalize(vec3(-0.2, -0.62, 0.95))), 0.0), 26.0);
  float edge = smoothstep(0.0, 0.55, normal.z);
  vec3 seen = colour * (0.16 + 0.98 * day * day) * mix(0.42, 1.0, smoothstep(0.0, 0.5, ridge)) * mix(0.55, 1.0, edge);
  seen += mix(colour, vec3(1.0), 0.6) * shine * 0.5 * ridge;
  seen = mix(ground, seen, lit * mix(0.45, 1.0, smoothstep(-260.0, 20.0, depth)));
  paint = vec4(seen, 1.0);
}`

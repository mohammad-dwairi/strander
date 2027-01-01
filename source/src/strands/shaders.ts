/** The strands on screen: a middle one and six around it, as in a real cable. */
export const STRANDS = 7
/** How many points the middle line of a strand has. */
export const POINTS = 300
/** How many corners a strand has around it. */
export const SIDES = 12

/*
 * A strand is a tube around a line of points, which a texture holds: a row for each strand, with the place of a point in
 * pixels and how long the strand is up to it.
 */
export const VERTEX = `#version 300 es
precision highp float;
uniform highp sampler2D points;
/* How wide and how high the window is, how high the picture, and how far the window is below its top. */
uniform vec4 view;
uniform vec4 looks[${STRANDS}];
uniform vec3 colours[${STRANDS}];
out vec3 normal;
out vec3 colour;
out float along;
out float depth;
out float lit;
out float share;
out float glint;

vec4 at(int index) { return texelFetch(points, ivec2(clamp(index, 0, ${POINTS - 1}), gl_InstanceID), 0); }

void main() {
  int index = gl_VertexID / ${SIDES + 1};
  float turn = float(gl_VertexID % ${SIDES + 1}) / ${SIDES}.0 * 6.2831853;
  vec4 here = at(index);
  vec3 ahead = normalize(at(index + 1).xyz - at(index - 1).xyz + vec3(1e-4, 0.0, 0.0));
  vec3 aside = abs(ahead.z) > 0.96 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 u = normalize(cross(ahead, aside));
  vec3 v = cross(u, ahead);
  vec4 look = looks[gl_InstanceID];
  normal = cos(turn) * u + sin(turn) * v;
  vec3 place = here.xyz + normal * look.x;
  float nearness = 1500.0 / (1500.0 - place.z);
  vec2 middle = view.xy * 0.5;
  vec2 seen = (place.xy - middle) * nearness + middle + vec2(0.0, view.w);
  gl_Position = vec4(seen.x / middle.x - 1.0, 1.0 - 2.0 * seen.y / view.z, -place.z / 3000.0, 1.0);
  colour = colours[gl_InstanceID];
  along = here.w;
  glint = look.w;
  depth = here.z;
  lit = look.y;
  share = float(index) / ${POINTS - 1}.0 - look.z;
}`

/*
 * Polished metal: a strand has little light of its own and mirrors a dark room with a wide lamp at the top left and a narrow
 * one behind it. A slow glint runs along it.
 */
export const FRAGMENT = `#version 300 es
precision highp float;
in vec3 normal;
in vec3 colour;
in float along;
in float depth;
in float lit;
in float share;
in float glint;
uniform vec3 ground;
out vec4 paint;

void main() {
  if (share > 0.0) discard;
  vec3 n = normalize(normal);
  vec3 mirrored = vec3(2.0 * n.z * n.xy, 2.0 * n.z * n.z - 1.0);
  float lamp = dot(mirrored, normalize(vec3(-0.55, -0.72, 0.42)));
  float behind = dot(mirrored, normalize(vec3(0.75, 0.5, -0.2)));
  float wide = smoothstep(0.05, 0.85, lamp);
  float narrow = smoothstep(0.72, 0.95, behind);
  float core = smoothstep(0.86, 0.99, lamp);
  float run = pow(0.5 + 0.5 * sin(along * 0.0042 - glint), 10.0);
  vec3 seen = colour * (0.27 + 0.62 * wide + 0.3 * narrow);
  seen += mix(colour, vec3(1.0), 0.75) * core * (0.3 + 0.7 * run);
  seen += colour * run * 0.22;
  seen = mix(ground, seen, lit * mix(0.4, 1.0, smoothstep(-260.0, 60.0, depth)));
  paint = vec4(seen, 1.0);
}`

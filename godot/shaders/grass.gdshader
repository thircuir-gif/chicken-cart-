// Chunky clay grass blades (MultiMesh). COLOR.g is 0 at the root and 1 at the tip: the tip sways in
// the wind and the root is shaded darker. Each clump gets a slight tint from where it stands.
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_disabled;

uniform vec4 base_color : source_color = vec4(0.34, 0.46, 0.18, 1.0);
uniform vec4 tip_color : source_color = vec4(0.52, 0.64, 0.26, 1.0);
uniform vec4 dry_color : source_color = vec4(0.74, 0.68, 0.36, 1.0);
uniform float sway = 0.09;
uniform float wind_speed = 1.6;

varying float tip;
varying float tint;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz;
	tip = COLOR.g;
	tint = hash(floor(root.xz * 0.5));
	float gust = sin(TIME * wind_speed + root.x * 0.21 + root.z * 0.17) + 0.4 * sin(TIME * 3.1 + root.x * 0.9);
	float bend = gust * sway * tip * tip;
	VERTEX.x += bend;
	VERTEX.z += bend * 0.5;
	NORMAL = normalize(mix(NORMAL, vec3(0.0, 1.0, 0.0), 0.7));
}

void fragment() {
	vec3 tipc = mix(tip_color.rgb, dry_color.rgb, smoothstep(0.55, 1.0, tint) * 0.8);
	vec3 col = mix(base_color.rgb, tipc, tip);
	col *= mix(0.55, 1.0, smoothstep(0.0, 0.5, tip));
	col *= 0.9 + 0.2 * tint;
	ALBEDO = col;
	ROUGHNESS = 0.85;
	SPECULAR = 0.2;
	BACKLIGHT = vec3(0.25, 0.3, 0.1) * tip;
}

// Small clay plants and crops baked to one surface: colour (with baked AO) from the vertex colour,
// swaying more towards the top.
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_disabled;

uniform float sway = 0.06;
uniform float height = 0.6;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

varying float tint;

void vertex() {
	vec3 root = MODEL_MATRIX[3].xyz;
	tint = hash(floor(root.xz * 0.7));
	float k = clamp(VERTEX.y / height, 0.0, 1.5);
	float gust = sin(TIME * 1.6 + root.x * 0.21 + root.z * 0.17) + 0.4 * sin(TIME * 2.9 + root.x * 0.8);
	VERTEX.x += gust * sway * k * k;
	VERTEX.z += gust * sway * 0.5 * k * k;
}

void fragment() {
	// vertex colours hold sRGB clay colours
	vec3 c = mix(COLOR.rgb / 12.92, pow((COLOR.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, COLOR.rgb));
	ALBEDO = c * (0.92 + 0.16 * tint);
	ROUGHNESS = 0.85;
	SPECULAR = 0.25;
}

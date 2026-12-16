// A shaft of afternoon light through a gap in the barn boards: additive, soft at the edges and ends,
// with specks of dust drifting in it. Fades out when seen edge-on.
shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled;

uniform vec4 color : source_color = vec4(1.0, 0.82, 0.52, 1.0);
uniform float strength = 0.22;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void fragment() {
	float edge = smoothstep(0.0, 0.3, UV.x) * smoothstep(1.0, 0.7, UV.x);
	float along = smoothstep(0.0, 0.1, UV.y) * smoothstep(1.0, 0.35, UV.y);
	vec2 p = UV * vec2(7.0, 26.0) + vec2(sin(TIME * 0.3) * 0.4, -TIME * 0.25);
	float dust = step(0.975, hash(floor(p))) * smoothstep(0.5, 0.0, length(fract(p) - 0.5));
	float facing = abs(dot(NORMAL, VIEW));
	float a = edge * along * (strength + dust * 0.9) * smoothstep(0.05, 0.4, facing);
	ALBEDO = color.rgb * a;
}

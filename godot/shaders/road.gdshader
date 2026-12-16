// A worn farm track: two darker wheel ruts, a crumbly edge, and glossy puddles here and there.
// UV.x runs 0..1 across the road (left to right edge), UV.y along it (one unit per 4 m).
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_disabled;

uniform vec4 albedo : source_color = vec4(0.72, 0.52, 0.32, 1.0);
uniform sampler2D tex_dirt : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_mud : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_gravel : filter_linear_mipmap, repeat_enable;
uniform vec4 puddle_color : source_color = vec4(0.30, 0.34, 0.38, 1.0);
uniform float puddles = 1.0;
uniform float scale = 0.4;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = wpos.xz * scale;
	vec4 di = texture(tex_dirt, uv);
	vec4 gr = texture(tex_gravel, uv * 1.3);
	vec4 big = texture(tex_mud, wpos.xz * 0.045);
	float x = UV.x;
	float rut = 1.0 - smoothstep(0.03, 0.08, min(abs(x - 0.27), abs(x - 0.73)));
	float edge = smoothstep(0.88, 1.0, abs(x - 0.5) * 2.0 + (di.b * 1.25 - 0.85) * 0.25);
	float crown = smoothstep(0.42, 0.5, 0.5 - abs(x - 0.5)) * 0.0;
	vec3 col = albedo.rgb * di.b * 1.25;
	col = mix(col, albedo.rgb * 0.8 * gr.b * 1.25, smoothstep(0.55, 0.8, big.b * 1.25 - 0.2) * 0.6);
	col *= mix(1.0, 0.78, rut);
	col = mix(col, vec3(0.36, 0.52, 0.24) * di.b, edge * 0.55);
	// puddles sit in the ruts and the low spots
	float p = smoothstep(0.68, 0.74, big.a + rut * 0.2) * puddles * (1.0 - edge);
	col = mix(col, puddle_color.rgb, p * 0.85);
	vec2 t = (mix(di.rg, gr.rg, 0.4) * 2.0 - 1.0) * mix(0.9, 0.05, p);
	t.x += rut * 0.0;
	ALBEDO = col;
	ROUGHNESS = mix(0.92, 0.06, p);
	SPECULAR = mix(0.25, 0.6, p);
	NORMAL = normalize(mat3(VIEW_MATRIX) * normalize(vec3(t.x, 1.0, t.y)));
}

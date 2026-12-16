// Painted farm ground: grass and dry grass broken up by noise, dirt along the road edges and on slopes,
// mud and gravel in painted zones. Weights come from vertex COLOR (R road nearness, G slope, B mud,
// A gravel). Detail textures are packed like the clay ones (RG normal, B brightness / 1.25, A mask).
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform sampler2D tex_grass : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_dry : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_dirt : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_mud : filter_linear_mipmap, repeat_enable;
uniform sampler2D tex_gravel : filter_linear_mipmap, repeat_enable;
uniform vec4 col_grass : source_color = vec4(0.42, 0.58, 0.25, 1.0);
uniform vec4 col_dry : source_color = vec4(0.70, 0.66, 0.36, 1.0);
uniform vec4 col_dirt : source_color = vec4(0.55, 0.40, 0.25, 1.0);
uniform vec4 col_mud : source_color = vec4(0.33, 0.23, 0.14, 1.0);
uniform vec4 col_gravel : source_color = vec4(0.64, 0.60, 0.53, 1.0);
uniform float scale = 0.35;        // detail repeats per metre
uniform float patch_scale = 0.012; // big patches of dry grass
uniform float strength = 0.9;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 uv = wpos.xz * scale;
	vec4 g = texture(tex_grass, uv);
	vec4 dr = texture(tex_dry, uv * 0.9 + vec2(0.31, 0.17));
	vec4 di = texture(tex_dirt, uv * 1.1);
	vec4 mu = texture(tex_mud, uv * 0.7);
	vec4 gr = texture(tex_gravel, uv * 1.6);
	float patches = texture(tex_grass, wpos.xz * patch_scale).b * 1.25;
	float w_dry = smoothstep(0.85, 1.05, patches);
	float w_dirt = clamp(max(COLOR.r * COLOR.r * 0.75, smoothstep(0.35, 0.8, COLOR.g)), 0.0, 1.0);
	// let dirt bleed into the grass unevenly
	w_dirt = smoothstep(0.2, 0.75, w_dirt + (di.b * 1.25 - 0.8) * 0.6);
	float w_mud = smoothstep(0.1, 0.6, COLOR.b + (mu.b * 1.25 - 0.85));
	float w_gravel = smoothstep(0.15, 0.6, COLOR.a + (gr.b * 1.25 - 0.8) * 0.5);

	vec3 col = col_grass.rgb * g.b * 1.25;
	vec2 nxy = g.rg;
	col = mix(col, col_dry.rgb * dr.b * 1.25, w_dry);
	nxy = mix(nxy, dr.rg, w_dry);
	col = mix(col, col_dirt.rgb * di.b * 1.25, w_dirt);
	nxy = mix(nxy, di.rg, w_dirt);
	col = mix(col, col_gravel.rgb * gr.b * 1.25, w_gravel);
	nxy = mix(nxy, gr.rg, w_gravel);
	col = mix(col, col_mud.rgb * mu.b * 1.25, w_mud);
	nxy = mix(nxy, mu.rg, w_mud);
	float wet = mu.a * w_mud;
	col *= mix(1.0, 0.7, wet);

	vec2 t = (nxy * 2.0 - 1.0) * strength;
	vec3 n_world = normalize(vec3(t.x, 1.0, t.y));
	ALBEDO = col;
	ROUGHNESS = mix(0.95, 0.25, wet);
	SPECULAR = 0.25;
	NORMAL = normalize(mat3(VIEW_MATRIX) * n_world);
}

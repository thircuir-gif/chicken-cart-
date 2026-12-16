// Hand-made clay: two scales of triplanar detail (big lumps + fine prints/grain), per-kind brightness
// pattern, optional rust (metal) and wet (mud) masks, baked vertex AO and a warm rim.
// Packed detail texture: RG normal, B brightness / 1.25, A mask. Works on the Compatibility renderer.
shader_type spatial;
render_mode blend_mix, depth_draw_opaque, cull_back;

uniform vec4 albedo : source_color = vec4(0.8, 0.6, 0.45, 1.0);
uniform float roughness : hint_range(0.0, 1.0) = 0.8;
uniform sampler2D detail : filter_linear_mipmap, repeat_enable;
uniform float detail_scale = 3.0;
uniform float lump_scale = 0.35;
uniform float strength = 1.0;
uniform float pattern = 0.7;          // how much the texture's brightness shows
uniform float rim_amount = 0.25;
uniform bool use_vertex_ao = false;
uniform vec4 mask_color : source_color = vec4(0.52, 0.26, 0.12, 1.0);
uniform float mask_amount = 0.0;      // rust on metal
uniform bool world_space = false;     // ground-like pieces that should line up across meshes
uniform bool vertex_albedo = false;   // merged scenery: sRGB colour in COLOR.rgb, AO factor in COLOR.a

varying vec3 tri_pos;
varying vec3 tri_nrm;

void vertex() {
	if (world_space) {
		tri_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
		tri_nrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
	} else {
		tri_pos = VERTEX;
		tri_nrm = NORMAL;
	}
}

vec3 unpack_n(vec4 t, float s) {
	vec2 xy = (t.rg * 2.0 - 1.0) * s;
	return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}

// Whiteout-blended triplanar normal (in tri space) and the blended texel.
vec3 tri_normal(vec3 p, vec3 n, vec3 w, float s, out vec4 texel) {
	vec4 sx = texture(detail, p.zy);
	vec4 sy = texture(detail, p.xz);
	vec4 sz = texture(detail, p.xy);
	texel = sx * w.x + sy * w.y + sz * w.z;
	vec3 tx = unpack_n(sx, s);
	vec3 ty = unpack_n(sy, s);
	vec3 tz = unpack_n(sz, s);
	tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);
	ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
	tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
	return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
}

void fragment() {
	vec3 n = normalize(tri_nrm);
	vec3 w = pow(abs(n), vec3(4.0));
	w /= (w.x + w.y + w.z);
	vec4 lump_t;
	vec3 n1 = tri_normal(tri_pos * lump_scale + vec3(0.37, 0.11, 0.73), n, w, strength * 0.8, lump_t);
	vec4 fine_t;
	vec3 n2 = tri_normal(tri_pos * detail_scale, n1, w, strength, fine_t);
	vec3 col = albedo.rgb;
	if (vertex_albedo) {
		col = mix(COLOR.rgb / 12.92, pow((COLOR.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, COLOR.rgb)) * COLOR.a;
	}
	col *= mix(1.0, fine_t.b * 1.25, pattern);
	col *= mix(0.93, 1.06, lump_t.b * 1.25 - 0.4);
	col = mix(col, mask_color.rgb * mix(0.8, 1.1, lump_t.b), fine_t.a * mask_amount);
	if (use_vertex_ao && !vertex_albedo) {
		col *= mix(0.55, 1.0, COLOR.r);
	}
	ALBEDO = col;
	ROUGHNESS = mix(roughness, 0.95, fine_t.a * mask_amount);
	SPECULAR = 0.3;
	mat3 to_view = world_space ? mat3(VIEW_MATRIX) : mat3(VIEW_MATRIX) * MODEL_NORMAL_MATRIX;
	NORMAL = normalize(to_view * n2);
	RIM = rim_amount;
	RIM_TINT = 0.6;
}

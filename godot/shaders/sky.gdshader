// Painted late-afternoon sky: a warm gradient, a glow round the sun, a soft sun disc and slow drifting
// clay-puff clouds (skipped in the radiance pass, so ambient light stays cheap).
shader_type sky;

uniform vec3 top_color : source_color = vec3(0.20, 0.40, 0.78);
uniform vec3 horizon_color : source_color = vec3(0.98, 0.80, 0.62);
uniform vec3 ground_color : source_color = vec3(0.56, 0.50, 0.40);
uniform vec3 cloud_color : source_color = vec3(1.0, 0.94, 0.86);
uniform vec3 cloud_shade : source_color = vec3(0.78, 0.66, 0.64);
uniform vec3 sun_color : source_color = vec3(1.0, 0.86, 0.62);
uniform float cloud_cover = 0.42;
uniform float drift = 0.006;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int k = 0; k < 4; k++) {
		v += a * noise(p);
		p = p * 2.03 + vec2(1.7, 9.2);
		a *= 0.5;
	}
	return v;
}

void sky() {
	vec3 d = EYEDIR;
	float h = d.y;
	vec3 sd = normalize(LIGHT0_DIRECTION);
	float sun_dot = max(dot(d, sd), 0.0);
	vec3 col = mix(horizon_color, top_color, pow(clamp(h, 0.0, 1.0), 0.5));
	col += sun_color * pow(sun_dot, 6.0) * 0.28;
	if (h < 0.0) {
		col = mix(horizon_color, ground_color, clamp(-h * 5.0, 0.0, 1.0));
	}
	col = mix(col, sun_color * 1.5, smoothstep(0.9990, 0.9996, sun_dot));
	if (!AT_CUBEMAP_PASS && h > 0.0) {
		vec2 uv = d.xz / (h + 0.22) + vec2(TIME * drift, TIME * drift * 0.35);
		float n = fbm(uv * 1.2);
		float puff = smoothstep(1.0 - cloud_cover, 1.0 - cloud_cover + 0.16, n);
		float lit = fbm(uv * 1.2 - sd.xz * 0.12);
		vec3 cc = mix(cloud_shade, cloud_color, clamp((n - lit) * 3.0 + 0.55, 0.0, 1.0));
		cc += sun_color * pow(sun_dot, 3.0) * 0.25;
		col = mix(col, cc, puff * smoothstep(0.02, 0.18, h) * 0.92);
	}
	COLOR = col;
}

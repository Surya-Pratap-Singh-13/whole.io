(() => {
    'use strict';

    const VERT_SRC = `
        attribute vec3 aPos;
        attribute vec3 aNormal;
        attribute vec3 aColor;
        attribute float aPaint;

        uniform mat4 uViewProj;
        uniform mat4 uLightViewProj;
        uniform mat4 uModel;
        uniform mat3 uNormalMat;
        uniform vec3 uPrimaryColor;
        uniform vec3 uSecondaryColor;
        uniform vec3 uCameraPos;
        uniform float uFogStart;
        uniform float uFogEnd;

        varying vec3 vNormal;
        varying vec3 vColor;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying vec4 vLightPos;
        varying float vFogFactor;
        varying float vSelfLit;
        varying float vFacade;

        void main() {
            vec4 worldPos = uModel * vec4(aPos, 1.0);
            vWorldPos = worldPos.xyz;
            vLocalPos = aPos;
            vLightPos = uLightViewProj * worldPos;
            vec3 toCam = uCameraPos - worldPos.xyz;
            float camDist = length(toCam);
            vViewDir = camDist > 0.001 ? toCam / camDist : vec3(0.0, 0.0, 1.0);
            vFogFactor = clamp((camDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
            vNormal = normalize(uNormalMat * aNormal);

            vec3 col = aColor;
            vSelfLit = 0.0;
            vFacade = 0.0;
            if (aPaint > 4.5) {
                col = uPrimaryColor * aColor.r;
                vFacade = 1.0;
            } else if (aPaint > 3.5) {
                col = uPrimaryColor * aColor.r;
                vSelfLit = 1.0;
            } else if (aPaint > 2.5) {
                col = aColor;
                vSelfLit = 1.0;
            } else if (aPaint > 1.5) {
                col = uSecondaryColor * aColor.r;
            } else if (aPaint > 0.5) {
                col = uPrimaryColor * aColor.r;
            }
            vColor = col;
            gl_Position = uViewProj * worldPos;
        }
    `;

    const FRAG_SRC = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif

        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform sampler2D uShadowMap;
        uniform float uShadowEnabled;
        uniform float uShadowTexel;
        uniform float uFogEnabled;
        uniform float uTime;
        uniform float uEmissive;
        uniform float uAlpha;

        varying vec3 vNormal;
        varying vec3 vColor;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        varying vec3 vLocalPos;
        varying vec4 vLightPos;
        varying float vFogFactor;
        varying float vSelfLit;
        varying float vFacade;

        float unpackDepth(vec4 c) {
            return (c.r * 255.0 + c.g) / 255.0;
        }

        float calcShadow(vec4 lightPos, float ndl) {
            if (uShadowEnabled < 0.5) return 1.0;
            vec3 proj = lightPos.xyz / max(0.0001, lightPos.w);
            proj.xy = proj.xy * 0.5 + 0.5;
            float depth = proj.z * 0.5 + 0.5;
            if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || depth > 0.995) {
                return 1.0;
            }
            float bias = max(0.0020 * (1.0 - ndl), 0.0006);
            float shadow = 0.0;
            shadow += (depth - bias > unpackDepth(texture2D(uShadowMap, proj.xy))) ? 0.0 : 1.0;
            shadow += (depth - bias > unpackDepth(texture2D(uShadowMap, proj.xy + vec2( uShadowTexel,  uShadowTexel)))) ? 0.0 : 1.0;
            shadow += (depth - bias > unpackDepth(texture2D(uShadowMap, proj.xy + vec2(-uShadowTexel,  uShadowTexel)))) ? 0.0 : 1.0;
            shadow += (depth - bias > unpackDepth(texture2D(uShadowMap, proj.xy + vec2( uShadowTexel, -uShadowTexel)))) ? 0.0 : 1.0;
            shadow += (depth - bias > unpackDepth(texture2D(uShadowMap, proj.xy + vec2(-uShadowTexel, -uShadowTexel)))) ? 0.0 : 1.0;
            return mix(0.32, 1.0, shadow * 0.2);
        }

        vec3 acesFilm(vec3 x) {
            return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }

        void main() {
            float emissiveAmt = max(uEmissive, vSelfLit * 0.88);
            vec3 litColor;
            if (emissiveAmt > 0.5) {
                litColor = vColor * mix(1.0, 1.16, vSelfLit);
            } else {
                vec3 n = normalize(vNormal);
                vec3 viewDir = normalize(vViewDir);
                float ndl = max(dot(n, uSunDir), 0.0);
                float shadowTerm = calcShadow(vLightPos, ndl);
                float fill = max(dot(n, normalize(vec3(-uSunDir.x, -uSunDir.y, 0.45))), 0.0);
                float hemi = 0.5 + 0.5 * n.z;
                vec3 ambient = mix(vec3(0.36, 0.42, 0.54), vec3(0.76, 0.82, 0.92), hemi);
                vec3 sunCol = vec3(0.76, 0.72, 0.62) * ndl * shadowTerm;
                vec3 fillCol = vec3(0.18, 0.24, 0.34) * fill;

                vec3 halfVec = normalize(uSunDir + viewDir);
                float nh = max(dot(n, halfVec), 0.0);
                float specPower = vWorldPos.z > 4.0 ? 44.0 : 28.0;
                float spec = (nh > 0.001 ? pow(nh, specPower) * 0.34 : 0.0) * shadowTerm;
                float ndv = max(dot(n, viewDir), 0.0);
                float fresnel = ndv < 0.999 ? pow(1.0 - ndv, 3.0) * 0.18 : 0.0;

                vec3 baseCol = vColor;
                float windowGlow = 0.0;
                if (vFacade > 0.5 && abs(n.z) < 0.35) {
                    float u = (abs(n.x) > 0.5) ? vLocalPos.y : vLocalPos.x;
                    float gx = u * 2.5 + 10.0;
                    float gy = vLocalPos.z * 2.35;
                    float cellX = fract(gx);
                    float cellY = fract(gy);
                    if (abs(cellY - 0.06) < 0.045) {
                        baseCol *= 0.82;
                    } else if (abs(u) < 0.72 && vLocalPos.z > 0.18 && cellX > 0.18 && cellX < 0.82 && cellY > 0.22 && cellY < 0.82) {
                        if (cellX < 0.24 || cellX > 0.76 || cellY < 0.28 || cellY > 0.76) {
                            baseCol = vec3(0.14, 0.17, 0.22);
                        } else {
                            vec2 cellId = floor(vec2(gx, gy));
                            float winSeed = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
                            vec3 glassGrad = mix(vec3(0.12, 0.22, 0.36), vec3(0.50, 0.84, 0.96), cellY);
                            if (winSeed > 0.76) {
                                glassGrad = mix(glassGrad, vec3(1.0, 0.86, 0.48), 0.72);
                                windowGlow = 0.28;
                            }
                            baseCol = glassGrad;
                            spec *= 2.4;
                        }
                    }
                } else if (vWorldPos.z < -0.5 && vWorldPos.z > -4.0 && abs(n.z) > 0.85) {
                    // Subtle animated water shimmer on harbor/ocean tiles
                    float wave = sin(vWorldPos.x * 0.08 + uTime * 2.4) * cos(vWorldPos.y * 0.08 - uTime * 1.9);
                    baseCol = clamp(baseCol + vec3(wave * 0.035), 0.0, 1.0);
                    spec += max(0.0, wave) * 0.14 * shadowTerm;
                } else if (vWorldPos.z > -3.5 && vWorldPos.z < 2.1 && abs(n.z) > 0.85) {
                    float micro = sin(vWorldPos.x * 0.18) * cos(vWorldPos.y * 0.18) * 0.020;
                    baseCol = clamp(baseCol + vec3(micro), 0.0, 1.0);
                }

                litColor = baseCol * (ambient + sunCol + fillCol + vec3(windowGlow)) + vec3(spec) + mix(vec3(0.35), uFogColor, 0.55) * fresnel;

                if (vWorldPos.z < -4.0) {
                    float pitDepth = smoothstep(-145.0, -4.0, vWorldPos.z);
                    litColor *= mix(0.04, 1.0, pitDepth);
                } else if (vWorldPos.z > 2.2) {
                    float baseAo = mix(0.82, 1.0, clamp((vWorldPos.z - 2.0) / 16.0, 0.0, 1.0));
                    litColor *= baseAo;
                }
                litColor = acesFilm(litColor * 1.08);
            }

            float expFog = uFogEnabled > 0.5 ? (1.0 - exp(-pow(vFogFactor, 1.35) * 1.45)) : 0.0;
            vec3 finalColor = mix(litColor, uFogColor, expFog * (1.0 - emissiveAmt * 0.45));

            gl_FragColor = vec4(finalColor, uAlpha);
        }
    `;

    const SHADOW_VERT_SRC = `
        attribute vec3 aPos;
        uniform mat4 uLightViewProj;
        uniform mat4 uModel;
        varying float vDepth;
        void main() {
            vec4 lp = uLightViewProj * uModel * vec4(aPos, 1.0);
            vDepth = lp.z * 0.5 + 0.5;
            gl_Position = lp;
        }
    `;

    const SHADOW_FRAG_SRC = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        varying float vDepth;
        vec4 packDepth(float d) {
            float s = clamp(d, 0.0, 0.99999) * 255.0;
            float hi = floor(s) / 255.0;
            float lo = fract(s);
            return vec4(hi, lo, 0.0, 1.0);
        }
        void main() {
            gl_FragColor = packDepth(vDepth);
        }
    `;

    function hexToRgb(hex) {
        if (!hex || hex[0] !== '#') return [0.75, 0.8, 0.88];
        let r, g, b;
        if (hex.length === 4) {
            r = parseInt(hex[1] + hex[1], 16);
            g = parseInt(hex[2] + hex[2], 16);
            b = parseInt(hex[3] + hex[3], 16);
        } else {
            r = parseInt(hex.slice(1, 3), 16);
            g = parseInt(hex.slice(3, 5), 16);
            b = parseInt(hex.slice(5, 7), 16);
        }
        return [r / 255, g / 255, b / 255];
    }

    function hslToRgb(h, s, l) {
        const hue = ((h % 1) + 1) % 1;
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs(((hue * 6) % 2) - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        const sector = Math.floor(hue * 6);
        if (sector === 0) { r = c; g = x; }
        else if (sector === 1) { r = x; g = c; }
        else if (sector === 2) { g = c; b = x; }
        else if (sector === 3) { g = x; b = c; }
        else if (sector === 4) { r = x; b = c; }
        else { r = c; b = x; }
        return [r + m, g + m, b + m];
    }

    function resolveHoleSkinColors(h, animTime = 0) {
        const skin = h.skin || {};
        const style = skin.style || 'swirl';
        if (style === 'rainbow') {
            const baseHue = (animTime * 0.24 + (h.isPlayer ? 0 : 0.35)) % 1;
            return {
                style,
                ringCol: hslToRgb(baseHue, 0.92, 0.62),
                innerCol: hslToRgb((baseHue + 0.33) % 1, 0.92, 0.64),
                pitCol: hslToRgb((baseHue + 0.66) % 1, 0.68, 0.14),
            };
        }
        const ringCol = hexToRgb(skin.ring || '#22d3ee');
        const innerCol = hexToRgb(skin.inner || skin.ring || '#38bdf8');
        const pitRaw = hexToRgb(skin.pit || '#082f49');
        const pitCol = [
            Math.min(1, pitRaw[0] * 0.55 + 0.02),
            Math.min(1, pitRaw[1] * 0.55 + 0.025),
            Math.min(1, pitRaw[2] * 0.55 + 0.035),
        ];
        return { style, ringCol, innerCol, pitCol };
    }

    // 4x4 Column-Major Matrix Math
    function mat4Identity(out = new Float32Array(16)) {
        out.fill(0);
        out[0] = out[5] = out[10] = out[15] = 1;
        return out;
    }

    function mat4Multiply(out, a, b) {
        for (let c = 0; c < 4; c++) {
            const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
            out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
            out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
            out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
            out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
        }
        return out;
    }

    function mat4Perspective(out, fovy, aspect, near, far) {
        const f = 1.0 / Math.tan(fovy / 2);
        const nf = 1 / (near - far);
        out.fill(0);
        out[0] = f / aspect;
        out[5] = f;
        out[10] = (far + near) * nf;
        out[11] = -1;
        out[14] = 2 * far * near * nf;
        return out;
    }

    function mat4Ortho(out, left, right, bottom, top, near, far) {
        const lr = 1 / (left - right);
        const bt = 1 / (bottom - top);
        const nf = 1 / (near - far);
        out.fill(0);
        out[0] = -2 * lr;
        out[5] = -2 * bt;
        out[10] = 2 * nf;
        out[12] = (left + right) * lr;
        out[13] = (top + bottom) * bt;
        out[14] = (far + near) * nf;
        out[15] = 1;
        return out;
    }

    function mat4LookAt(out, eye, target, up) {
        let fx = target[0] - eye[0];
        let fy = target[1] - eye[1];
        let fz = target[2] - eye[2];
        const fl = Math.hypot(fx, fy, fz) || 1;
        fx /= fl; fy /= fl; fz /= fl;

        let sx = fy * up[2] - fz * up[1];
        let sy = fz * up[0] - fx * up[2];
        let sz = fx * up[1] - fy * up[0];
        const sl = Math.hypot(sx, sy, sz) || 1;
        sx /= sl; sy /= sl; sz /= sl;

        const ux = sy * fz - sz * fy;
        const uy = sz * fx - sx * fz;
        const uz = sx * fy - sy * fx;

        out[0] = sx; out[4] = sy; out[8] = sz; out[12] = -(sx * eye[0] + sy * eye[1] + sz * eye[2]);
        out[1] = ux; out[5] = uy; out[9] = uz; out[13] = -(ux * eye[0] + uy * eye[1] + uz * eye[2]);
        out[2] = -fx; out[6] = -fy; out[10] = -fz; out[14] = fx * eye[0] + fy * eye[1] + fz * eye[2];
        out[3] = 0; out[7] = 0; out[11] = 0; out[15] = 1;
        return out;
    }

    function mat4Invert(out, m) {
        const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
        const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
        const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
        const m30 = m[12], m31 = m[13], m32 = m[14], m33 = m[15];

        const b00 = m00 * m11 - m01 * m10;
        const b01 = m00 * m12 - m02 * m10;
        const b02 = m00 * m13 - m03 * m10;
        const b03 = m01 * m12 - m02 * m11;
        const b04 = m01 * m13 - m03 * m11;
        const b05 = m02 * m13 - m03 * m12;
        const b06 = m20 * m31 - m21 * m30;
        const b07 = m20 * m32 - m22 * m30;
        const b08 = m20 * m33 - m23 * m30;
        const b09 = m21 * m32 - m22 * m31;
        const b10 = m21 * m33 - m23 * m31;
        const b11 = m22 * m33 - m23 * m32;

        let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
        if (!det) return null;
        det = 1.0 / det;

        out[0] = (m11 * b11 - m12 * b10 + m13 * b09) * det;
        out[1] = (m02 * b10 - m01 * b11 - m03 * b09) * det;
        out[2] = (m31 * b05 - m32 * b04 + m33 * b03) * det;
        out[3] = (m22 * b04 - m21 * b05 - m23 * b03) * det;
        out[4] = (m12 * b08 - m10 * b11 - m13 * b07) * det;
        out[5] = (m00 * b11 - m02 * b08 + m03 * b07) * det;
        out[6] = (m32 * b02 - m30 * b05 - m33 * b01) * det;
        out[7] = (m20 * b05 - m22 * b02 + m23 * b01) * det;
        out[8] = (m10 * b10 - m11 * b08 + m13 * b06) * det;
        out[9] = (m01 * b08 - m00 * b10 - m03 * b06) * det;
        out[10] = (m30 * b04 - m31 * b02 + m33 * b00) * det;
        out[11] = (m21 * b02 - m20 * b04 - m23 * b00) * det;
        out[12] = (m11 * b07 - m10 * b09 - m12 * b06) * det;
        out[13] = (m00 * b09 - m01 * b07 + m02 * b06) * det;
        out[14] = (m31 * b01 - m30 * b03 - m32 * b00) * det;
        out[15] = (m20 * b03 - m21 * b01 + m22 * b00) * det;
        return out;
    }

    function composeModelMatrix(out, normOut, x, y, z, rx, ry, rz, sx, sy, sz) {
        const cx = Math.cos(rx), sxr = Math.sin(rx);
        const cy = Math.cos(ry), syr = Math.sin(ry);
        const cz = Math.cos(rz), szr = Math.sin(rz);

        // Rotation Rz * Ry * Rx
        const r00 = cz * cy;
        const r01 = cz * syr * sxr - szr * cx;
        const r02 = cz * syr * cx + szr * sxr;

        const r10 = szr * cy;
        const r11 = szr * syr * sxr + cz * cx;
        const r12 = szr * syr * cx - cz * sxr;

        const r20 = -syr;
        const r21 = cy * sxr;
        const r22 = cy * cx;

        out[0] = r00 * sx; out[4] = r01 * sy; out[8] = r02 * sz; out[12] = x;
        out[1] = r10 * sx; out[5] = r11 * sy; out[9] = r12 * sz; out[13] = y;
        out[2] = r20 * sx; out[6] = r21 * sy; out[10] = r22 * sz; out[14] = z;
        out[3] = 0; out[7] = 0; out[11] = 0; out[15] = 1;

        if (normOut) {
            const isx = sx ? 1 / sx : 1;
            const isy = sy ? 1 / sy : 1;
            const isz = sz ? 1 / sz : 1;
            normOut[0] = r00 * isx; normOut[3] = r01 * isy; normOut[6] = r02 * isz;
            normOut[1] = r10 * isx; normOut[4] = r11 * isy; normOut[7] = r12 * isz;
            normOut[2] = r20 * isx; normOut[5] = r21 * isy; normOut[8] = r22 * isz;
        }
        return out;
    }

    // Geometry Builder (10 floats/vert: x, y, z, nx, ny, nz, r, g, b, paint)
    class MeshBuilder {
        constructor() {
            this.data = [];
        }
        pushTri(p1, p2, p3, n, col, paint = 0) {
            const pts = [p1, p2, p3];
            for (let i = 0; i < 3; i++) {
                const p = pts[i];
                this.data.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], paint);
            }
        }
        pushQuad(p1, p2, p3, p4, n, col, paint = 0) {
            this.pushTri(p1, p2, p3, n, col, paint);
            this.pushTri(p1, p3, p4, n, col, paint);
        }
        addBox(cx, cy, cz, sx, sy, sz, col, paint = 0) {
            const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
            const x0 = cx - hx, x1 = cx + hx;
            const y0 = cy - hy, y1 = cy + hy;
            const z0 = cz - hz, z1 = cz + hz;
            // +Z top
            this.pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, paint);
            // -Z bottom
            this.pushQuad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [0, 0, -1], col, paint);
            // +X front
            this.pushQuad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], col, paint);
            // -X back
            this.pushQuad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0], col, paint);
            // +Y right
            this.pushQuad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0], col, paint);
            // -Y left
            this.pushQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, paint);
        }
        addCylinder(cx, cy, z0, z1, rBot, rTop, segs, col, paint = 0, axis = 'z', capTop = true, capBot = true) {
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2;
                const a1 = ((i + 1) / segs) * Math.PI * 2;
                const c0 = Math.cos(a0), s0 = Math.sin(a0);
                const c1 = Math.cos(a1), s1 = Math.sin(a1);
                const am = (a0 + a1) * 0.5;
                const nx = Math.cos(am), ny = Math.sin(am);

                if (axis === 'z') {
                    const p0 = [cx + c0 * rBot, cy + s0 * rBot, z0];
                    const p1 = [cx + c1 * rBot, cy + s1 * rBot, z0];
                    const p2 = [cx + c1 * rTop, cy + s1 * rTop, z1];
                    const p3 = [cx + c0 * rTop, cy + s0 * rTop, z1];
                    this.pushQuad(p0, p1, p2, p3, [nx, ny, 0.2], col, paint);
                    if (capTop && rTop > 0) this.pushTri([cx, cy, z1], p3, p2, [0, 0, 1], col, paint);
                    if (capBot && rBot > 0) this.pushTri([cx, cy, z0], p1, p0, [0, 0, -1], col, paint);
                } else {
                    // Wheel oriented along Y axle (width z0..z1 mapped to y0..y1)
                    const p0 = [cx + c0 * rBot, z0, cy + s0 * rBot];
                    const p1 = [cx + c1 * rBot, z0, cy + s1 * rBot];
                    const p2 = [cx + c1 * rTop, z1, cy + s1 * rTop];
                    const p3 = [cx + c0 * rTop, z1, cy + s0 * rTop];
                    this.pushQuad(p0, p1, p2, p3, [nx, 0, ny], col, paint);
                    if (capTop && rTop > 0) this.pushTri([cx, z1, cy], p3, p2, [0, 1, 0], col, paint);
                    if (capBot && rBot > 0) this.pushTri([cx, z0, cy], p1, p0, [0, -1, 0], col, paint);
                }
            }
        }
        addPyramid(cx, cy, z0, z1, sx, sy, col, paint = 0) {
            const hx = sx * 0.5, hy = sy * 0.5;
            const apex = [cx, cy, z1];
            const p0 = [cx - hx, cy - hy, z0];
            const p1 = [cx + hx, cy - hy, z0];
            const p2 = [cx + hx, cy + hy, z0];
            const p3 = [cx - hx, cy + hy, z0];
            this.pushTri(p0, p1, apex, [0, -0.7, 0.7], col, paint);
            this.pushTri(p1, p2, apex, [0.7, 0, 0.7], col, paint);
            this.pushTri(p2, p3, apex, [0, 0.7, 0.7], col, paint);
            this.pushTri(p3, p0, apex, [-0.7, 0, 0.7], col, paint);
        }
        addDisc(cx, cy, cz, r, segs, col, paint = 0) {
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2;
                const a1 = ((i + 1) / segs) * Math.PI * 2;
                this.pushTri(
                    [cx, cy, cz],
                    [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cz],
                    [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cz],
                    [0, 0, 1],
                    col,
                    paint
                );
            }
        }
        addRing(cx, cy, z0, z1, rIn, rOut, segs, col, paint = 0) {
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2;
                const a1 = ((i + 1) / segs) * Math.PI * 2;
                const c0 = Math.cos(a0), s0 = Math.sin(a0);
                const c1 = Math.cos(a1), s1 = Math.sin(a1);
                const i0 = [cx + c0 * rIn, cy + s0 * rIn, z1];
                const i1 = [cx + c1 * rIn, cy + s1 * rIn, z1];
                const o0 = [cx + c0 * rOut, cy + s0 * rOut, z1];
                const o1 = [cx + c1 * rOut, cy + s1 * rOut, z1];
                this.pushQuad(i0, o0, o1, i1, [0, 0, 1], col, paint);

                const b0 = [cx + c0 * rOut, cy + s0 * rOut, z0];
                const b1 = [cx + c1 * rOut, cy + s1 * rOut, z0];
                this.pushQuad(b0, b1, o1, o0, [(c0 + c1) * 0.5, (s0 + s1) * 0.5, 0], col, paint);
            }
        }
        build(gl) {
            const buf = gl.createBuffer();
            const arr = new Float32Array(this.data);
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
            return { buffer: buf, count: arr.length / 10 };
        }
    }

    function compileShader(gl, type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader error:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    function createMeshes(gl) {
        const meshes = {};

        // Unit Hole Disc (radius 1 at z = 0)
        {
            const mb = new MeshBuilder();
            mb.addDisc(0, 0, 0, 1.0, 64, [0, 0, 0]);
            meshes.holeDisc = mb.build(gl);
        }

        // 3D Pit Shaft (inward-facing cylinder from z=2.0 down to z=-160, radius 1)
        {
            const mb = new MeshBuilder();
            const segs = 64;
            const zTop = 2.0;
            const zBot = -160;
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2;
                const a1 = ((i + 1) / segs) * Math.PI * 2;
                const c0 = Math.cos(a0), s0 = Math.sin(a0);
                const c1 = Math.cos(a1), s1 = Math.sin(a1);
                const stripe = i % 2 === 0 ? [1.0, 1.0, 1.0] : [0.62, 0.62, 0.62];
                const am = (a0 + a1) * 0.5;
                const norm = [-Math.cos(am), -Math.sin(am), 0.15];
                // Inward wound triangles (aPaint=1 tints walls with skin pit color)
                mb.pushQuad(
                    [c0, s0, zTop],
                    [c1, s1, zTop],
                    [c1, s1, zBot],
                    [c0, s0, zBot],
                    norm,
                    stripe,
                    1
                );
            }
            mb.addDisc(0, 0, zBot + 1, 1.05, segs, [0.0, 0.0, 0.02]);
            meshes.holePit = mb.build(gl);
        }

        // 3D Neon Hole Rim Collar
        {
            const mb = new MeshBuilder();
            mb.addRing(0, 0, 0.2, 4.6, 0.95, 1.14, 64, [1, 1, 1], 1);
            meshes.holeRim = mb.build(gl);
        }

        // 3D Shark Jaw Teeth (18 inward-pointing white teeth around hole rim)
        {
            const mb = new MeshBuilder();
            const teeth = 18;
            const rBase = 0.98;
            const rTip = 0.72;
            const zBot = 2.6;
            const zTop = 5.6;
            const zTip = 3.8;
            const halfSpan = (Math.PI / teeth) * 0.62;
            const white = [0.98, 0.99, 1.0];
            const shade = [0.82, 0.88, 0.94];
            for (let i = 0; i < teeth; i++) {
                const aM = (i / teeth) * Math.PI * 2;
                const aL = aM - halfSpan;
                const aR = aM + halfSpan;
                const pL = [Math.cos(aL) * rBase, Math.sin(aL) * rBase, zBot];
                const pR = [Math.cos(aR) * rBase, Math.sin(aR) * rBase, zBot];
                const pTop = [Math.cos(aM) * (rBase * 0.97), Math.sin(aM) * (rBase * 0.97), zTop];
                const pTip = [Math.cos(aM) * rTip, Math.sin(aM) * rTip, zTip];
                mb.pushTri(pL, pTop, pTip, [0, 0, 1], white, 3);
                mb.pushTri(pTop, pR, pTip, [0, 0, 1], white, 3);
                mb.pushTri(pR, pL, pTip, [0, 0, -1], shade);
            }
            meshes.sharkTeeth = mb.build(gl);
        }

        // 3D Flame / Starburst Outer Crown Spikes
        {
            const mb = new MeshBuilder();
            const spikes = 16;
            const rBase = 1.06;
            const rTip = 1.32;
            const halfSpan = (Math.PI / spikes) * 0.52;
            for (let i = 0; i < spikes; i++) {
                const aM = (i / spikes) * Math.PI * 2;
                const aL = aM - halfSpan;
                const aR = aM + halfSpan;
                const pL = [Math.cos(aL) * rBase, Math.sin(aL) * rBase, 2.2];
                const pR = [Math.cos(aR) * rBase, Math.sin(aR) * rBase, 2.2];
                const pTop = [Math.cos(aM) * rBase, Math.sin(aM) * rBase, 4.6];
                const pTip = [Math.cos(aM) * rTip, Math.sin(aM) * rTip, 2.6];
                mb.pushTri(pL, pTop, pTip, [0, 0, 1], [1, 1, 1], 4);
                mb.pushTri(pTop, pR, pTip, [0, 0, 1], [1, 1, 1], 4);
            }
            meshes.flameCrown = mb.build(gl);
        }

        // 3D Vortex Ring inside pit
        {
            const mb = new MeshBuilder();
            for (let k = 0; k < 3; k++) {
                const baseA = (k * Math.PI * 2) / 3;
                for (let s = 0; s < 7; s++) {
                    const a0 = baseA + s * 0.17;
                    const a1 = a0 + 0.17;
                    const rIn = 0.68, rOut = 0.80;
                    mb.pushQuad(
                        [Math.cos(a0) * rIn, Math.sin(a0) * rIn, 0],
                        [Math.cos(a0) * rOut, Math.sin(a0) * rOut, 0],
                        [Math.cos(a1) * rOut, Math.sin(a1) * rOut, 0],
                        [Math.cos(a1) * rIn, Math.sin(a1) * rIn, 0],
                        [0, 0, 1],
                        [1, 1, 1],
                        1
                    );
                }
            }
            meshes.vortex = mb.build(gl);
        }

        // 3D Wheel (radius 1, width 1 along Y)
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, -0.5, 0.5, 1, 1, 12, [0.1, 0.12, 0.16], 0, 'y');
            // Hubcap & tread bar
            mb.addBox(0, 0, 0, 0.65, 1.06, 0.65, [0.55, 0.6, 0.68], 0);
            meshes.wheel = mb.build(gl);
        }

        // 3D Car Body (unit scale around r=22 -> normalized to r=1, scaled by obj.r in render)
        function buildCarBody(variant) {
            const mb = new MeshBuilder();
            const len = 1.56;
            const wid = 0.86;
            // Lower chassis
            mb.addBox(0, 0, 0.24, len, wid, 0.28, [1.0, 1.0, 1.0], 1);
            // Bumpers
            mb.addBox(len * 0.51, 0, 0.18, 0.08, wid * 0.94, 0.14, [0.15, 0.18, 0.24]);
            mb.addBox(-len * 0.51, 0, 0.18, 0.08, wid * 0.94, 0.14, [0.15, 0.18, 0.24]);
            // Cabin
            mb.addBox(-0.08, 0, 0.52, len * 0.56, wid * 0.80, 0.30, [1.0, 1.0, 1.0], 1);
            // Windshield & rear glass
            mb.addBox(0.24, 0, 0.50, 0.18, wid * 0.74, 0.22, [0.08, 0.13, 0.22]);
            mb.addBox(-0.40, 0, 0.50, 0.14, wid * 0.72, 0.20, [0.08, 0.13, 0.22]);
            // Side windows
            mb.addBox(-0.08, 0, 0.51, len * 0.44, wid * 0.82, 0.16, [0.10, 0.16, 0.26]);

            // Headlight housings (self-lit)
            mb.addBox(len * 0.50, -wid * 0.30, 0.25, 0.06, 0.16, 0.09, [1.0, 0.96, 0.72], 3);
            mb.addBox(len * 0.50, wid * 0.30, 0.25, 0.06, 0.16, 0.09, [1.0, 0.96, 0.72], 3);

            if (variant === 'sport') {
                // Racing stripes & rear spoiler wing
                mb.addBox(0.05, -0.09, 0.39, len * 0.96, 0.07, 0.02, [0.96, 0.98, 1.0]);
                mb.addBox(0.05, 0.09, 0.39, len * 0.96, 0.07, 0.02, [0.96, 0.98, 1.0]);
                mb.addBox(-0.08, -0.09, 0.68, len * 0.54, 0.07, 0.02, [0.96, 0.98, 1.0]);
                mb.addBox(-0.08, 0.09, 0.68, len * 0.54, 0.07, 0.02, [0.96, 0.98, 1.0]);
                // Spoiler
                mb.addBox(-len * 0.46, -wid * 0.26, 0.44, 0.06, 0.05, 0.14, [0.1, 0.12, 0.16]);
                mb.addBox(-len * 0.46, wid * 0.26, 0.44, 0.06, 0.05, 0.14, [0.1, 0.12, 0.16]);
                mb.addBox(-len * 0.47, 0, 0.52, 0.16, wid * 0.90, 0.04, [0.12, 0.15, 0.20]);
            } else if (variant === 'police') {
                // White patrol doors & roof
                mb.addBox(-0.04, 0, 0.25, len * 0.38, wid * 1.02, 0.26, [0.96, 0.98, 1.0]);
                mb.addBox(-0.08, 0, 0.67, len * 0.48, wid * 0.78, 0.04, [0.96, 0.98, 1.0]);
            }
            return mb.build(gl);
        }
        meshes.car_sedan = buildCarBody('sedan');
        meshes.car_sport = buildCarBody('sport');
        meshes.car_police = buildCarBody('police');

        // 3D Bus
        {
            const mb = new MeshBuilder();
            const len = 1.85;
            const wid = 0.88;
            mb.addBox(0, 0, 0.44, len, wid, 0.68, [1.0, 1.0, 1.0], 1);
            // Roof
            mb.addBox(0, 0, 0.79, len * 0.96, wid * 0.92, 0.05, [0.92, 0.94, 0.98]);
            // Roof AC pods
            mb.addBox(-len * 0.22, 0, 0.85, 0.34, 0.44, 0.09, [0.75, 0.80, 0.88]);
            mb.addBox(len * 0.14, 0, 0.85, 0.30, 0.44, 0.09, [0.75, 0.80, 0.88]);
            // Panoramic front windshield & side windows
            mb.addBox(len * 0.49, 0, 0.54, 0.06, wid * 0.86, 0.32, [0.08, 0.13, 0.22]);
            mb.addBox(0, 0, 0.56, len * 0.84, wid * 1.02, 0.24, [0.10, 0.16, 0.26]);
            // Headlights (self-lit)
            mb.addBox(len * 0.50, -wid * 0.30, 0.22, 0.05, 0.16, 0.09, [1.0, 0.96, 0.72], 3);
            mb.addBox(len * 0.50, wid * 0.30, 0.22, 0.05, 0.16, 0.09, [1.0, 0.96, 0.72], 3);
            meshes.bus = mb.build(gl);
        }

        // Small Unit Cube (for taillights, police strobes, debris particles)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0, 1, 1, 1, [1, 1, 1], 1);
            meshes.unitBox = mb.build(gl);
        }

        // Headlight Cone (ground projected wedge along +X)
        {
            const mb = new MeshBuilder();
            mb.pushQuad([0.46, -0.14, 0], [2.4, -0.58, 0], [2.4, 0.58, 0], [0.46, 0.14, 0], [0, 0, 1], [1.0, 0.96, 0.72]);
            meshes.headlightBeam = mb.build(gl);
        }

        // Soft Shadow Disc
        {
            const mb = new MeshBuilder();
            mb.addDisc(0, 0, 0, 1.0, 20, [0.02, 0.03, 0.06]);
            meshes.shadowDisc = mb.build(gl);
        }

        // Paintable Light Pool Disc (for streetlamps & ground glows)
        {
            const mb = new MeshBuilder();
            mb.addDisc(0, 0, 0, 1.0, 20, [1, 1, 1], 1);
            meshes.lightPool = mb.build(gl);
        }

        // Shockwave Ring
        {
            const mb = new MeshBuilder();
            mb.addRing(0, 0, 0, 1.5, 0.88, 1.0, 64, [1, 1, 1], 1);
            meshes.shockwave = mb.build(gl);
        }

        // 3D House (procedural windowed walls + pitched roof + door frame + chimney)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.42, 1.65, 1.65, 0.84, [1, 1, 1], 5);
            mb.addPyramid(0, 0, 0.84, 1.50, 1.84, 1.84, [1, 1, 1], 2);
            mb.addBox(0.84, 0, 0.22, 0.06, 0.36, 0.46, [0.14, 0.16, 0.20]);
            mb.addBox(0.85, 0, 0.22, 0.05, 0.26, 0.38, [0.36, 0.24, 0.16]);
            mb.addBox(-0.42, 0.42, 1.18, 0.26, 0.26, 0.46, [0.72, 0.36, 0.28]);
            meshes.house = mb.build(gl);
        }

        // 3D Shop (procedural windowed facade + awning + parapet + rooftop AC unit)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.48, 1.72, 1.72, 0.96, [1, 1, 1], 5);
            mb.addBox(0, 0, 1.00, 1.80, 1.80, 0.10, [1, 1, 1], 2);
            mb.addBox(0.28, -0.28, 1.16, 0.46, 0.46, 0.24, [0.72, 0.36, 0.26]);
            mb.addBox(0.88, 0, 0.46, 0.24, 1.52, 0.12, [0.94, 0.32, 0.28]);
            mb.addBox(0.87, 0, 0.22, 0.05, 1.32, 0.38, [0.46, 0.82, 0.96]);
            meshes.shop = mb.build(gl);
        }

        // 3D Apartment & Tower (procedural glass/brick window grid + balconies + rooftop AC & stairwell)
        function buildSkyscraper(levels, hasSpire, hasBalconies = false) {
            const mb = new MeshBuilder();
            const h = levels * 0.46;
            mb.addBox(0, 0, h * 0.5, 1.68, 1.68, h, [1, 1, 1], 5);
            mb.addBox(0.85, 0, 0.20, 0.06, 0.42, 0.40, [0.16, 0.20, 0.26]);
            if (hasBalconies) {
                for (let lv = 1; lv < levels; lv++) {
                    const bz = lv * 0.44 + 0.08;
                    mb.addBox(0.92, 0, bz, 0.18, 0.96, 0.08, [0.22, 0.26, 0.34]);
                    mb.addBox(-0.92, 0, bz, 0.18, 0.96, 0.08, [0.22, 0.26, 0.34]);
                }
            }
            mb.addBox(0, 0, h + 0.05, 1.76, 1.76, 0.10, [1, 1, 1], 2);
            mb.addBox(0, 0, h + 0.22, 0.82, 0.82, 0.24, [0.64, 0.70, 0.78], 2);
            mb.addBox(0.45, -0.42, h + 0.19, 0.42, 0.38, 0.18, [0.72, 0.36, 0.26]);
            if (hasSpire) {
                mb.addCylinder(0, 0, h + 0.34, h + 0.94, 0.08, 0.02, 8, [0.96, 0.32, 0.36]);
                mb.addBox(0, 0, h + 0.96, 0.10, 0.10, 0.10, [1.0, 0.28, 0.36], 3);
            }
            return mb.build(gl);
        }
        meshes.apartment = buildSkyscraper(3, false, true);
        meshes.tower = buildSkyscraper(5, true, false);

        // 3D Gas Station (canopy + glowing neon trim + fuel pumps + convenience shop)
        {
            const mb = new MeshBuilder();
            mb.addBox(-0.48, 0, 0.38, 0.76, 1.48, 0.76, [1, 1, 1], 5);
            mb.addBox(0.32, 0, 0.76, 0.96, 1.62, 0.14, [0.96, 0.98, 1.0]);
            mb.addBox(0.32, 0, 0.82, 1.00, 1.66, 0.07, [1, 1, 1], 4);
            mb.addBox(0.32, -0.58, 0.36, 0.12, 0.12, 0.72, [0.88, 0.92, 0.96]);
            mb.addBox(0.32, 0.58, 0.36, 0.12, 0.12, 0.72, [0.88, 0.92, 0.96]);
            mb.addBox(0.32, -0.24, 0.22, 0.24, 0.18, 0.44, [0.94, 0.22, 0.24]);
            mb.addBox(0.32, 0.24, 0.22, 0.24, 0.18, 0.44, [0.16, 0.56, 0.96]);
            meshes.gas_station = mb.build(gl);
        }

        // 3D Tree (trunk + vibrant pure RGB green canopy)
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 0.62, 0.24, 0.18, 8, [0.58, 0.32, 0.12]);
            mb.addCylinder(0, 0, 0.52, 1.15, 0.96, 0.56, 10, [0.06, 0.92, 0.20]);
            mb.addCylinder(0, 0, 0.98, 1.62, 0.74, 0.18, 10, [0.16, 1.0, 0.28]);
            meshes.tree = mb.build(gl);
        }

        // 3D Bush (vibrant pure RGB green)
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 0.58, 0.96, 0.68, 10, [0.08, 0.94, 0.24]);
            mb.addCylinder(0.24, 0.15, 0.25, 0.84, 0.62, 0.35, 8, [0.22, 1.0, 0.34]);
            meshes.bush = mb.build(gl);
        }

        // 3D Street Lamp
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 1.85, 0.16, 0.10, 8, [0.64, 0.70, 0.78]);
            mb.addBox(0.22, 0, 1.85, 0.55, 0.12, 0.09, [0.75, 0.80, 0.88]);
            mb.addBox(0.42, 0, 1.76, 0.24, 0.24, 0.14, [1.0, 0.94, 0.52], 3);
            meshes.lamp = mb.build(gl);
        }

        // 3D Traffic Cone
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.08, 1.5, 1.5, 0.16, [1.0, 0.38, 0.0]);
            mb.addCylinder(0, 0, 0.16, 0.85, 0.65, 0.34, 10, [1.0, 0.45, 0.05]);
            mb.addCylinder(0, 0, 0.85, 1.25, 0.34, 0.22, 10, [1.0, 1.0, 1.0]);
            mb.addCylinder(0, 0, 1.25, 1.65, 0.22, 0.06, 10, [1.0, 0.45, 0.05]);
            meshes.cone = mb.build(gl);
        }

        // 3D Fire Hydrant
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 1.1, 0.55, 0.52, 10, [1.0, 0.12, 0.18]);
            mb.addCylinder(0, 0, 1.1, 1.45, 0.64, 0.24, 10, [1.0, 0.22, 0.26]);
            mb.addBox(0, 0, 0.75, 1.4, 0.32, 0.28, [0.85, 0.90, 0.96]);
            meshes.hydrant = mb.build(gl);
        }

        // 3D Bench
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.32, 1.9, 0.82, 0.14, [0.72, 0.38, 0.08]);
            mb.addBox(0, -0.34, 0.62, 1.9, 0.14, 0.52, [0.64, 0.32, 0.06]);
            mb.addBox(-0.72, 0, 0.16, 0.14, 0.72, 0.32, [0.22, 0.26, 0.34]);
            mb.addBox(0.72, 0, 0.16, 0.14, 0.72, 0.32, [0.22, 0.26, 0.34]);
            meshes.bench = mb.build(gl);
        }

        // 3D Trash Bin
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 1.25, 0.68, 0.78, 10, [0.32, 0.38, 0.48]);
            mb.addCylinder(0, 0, 1.25, 1.42, 0.84, 0.62, 10, [0.18, 0.22, 0.30]);
            meshes.trash = mb.build(gl);
        }

        // 3D Person
        {
            const mb = new MeshBuilder();
            mb.addBox(0, -0.22, 0.38, 0.36, 0.30, 0.76, [0.15, 0.22, 0.35]);
            mb.addBox(0, 0.22, 0.38, 0.36, 0.30, 0.76, [0.15, 0.22, 0.35]);
            mb.addBox(0, 0, 1.05, 0.55, 0.82, 0.72, [1, 1, 1], 1);
            mb.addCylinder(0, 0, 1.42, 1.95, 0.34, 0.32, 10, [0.98, 0.88, 0.58]);
            meshes.person = mb.build(gl);
        }

        // 3D Fence
        {
            const mb = new MeshBuilder();
            mb.addBox(-0.65, 0, 0.45, 0.16, 0.16, 0.90, [0.76, 0.54, 0.30]);
            mb.addBox(0.65, 0, 0.45, 0.16, 0.16, 0.90, [0.76, 0.54, 0.30]);
            mb.addBox(0, 0, 0.70, 1.60, 0.12, 0.18, [0.90, 0.68, 0.38]);
            mb.addBox(0, 0, 0.35, 1.60, 0.12, 0.16, [0.90, 0.68, 0.38]);
            meshes.fence = mb.build(gl);
        }

        // 3D Cyberpunk Billboard
        {
            const mb = new MeshBuilder();
            mb.addCylinder(-0.55, 0, 0, 1.4, 0.12, 0.10, 8, [0.22, 0.28, 0.38]);
            mb.addCylinder(0.55, 0, 0, 1.4, 0.12, 0.10, 8, [0.22, 0.28, 0.38]);
            mb.addBox(0, 0, 1.55, 1.75, 0.18, 0.95, [0.12, 0.16, 0.24]);
            mb.addBox(0, 0, 1.55, 1.60, 0.24, 0.78, [1, 1, 1], 4);
            meshes.billboard = mb.build(gl);
        }

        // 3D Hovering Drone
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.2, 0.75, 0.55, 0.22, [0.18, 0.22, 0.30]);
            mb.addBox(0, 0, 0.2, 1.35, 0.12, 0.08, [0.45, 0.52, 0.64]);
            mb.addBox(0, 0, 0.2, 0.12, 1.35, 0.08, [0.45, 0.52, 0.64]);
            for (const [rx, ry] of [[-0.65, 0], [0.65, 0], [0, -0.65], [0, 0.65]]) {
                mb.addCylinder(rx, ry, 0.22, 0.32, 0.32, 0.32, 10, [1, 1, 1], 4);
            }
            meshes.drone = mb.build(gl);
        }

        // 3D Palm Tree
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 0.65, 0.24, 0.18, 8, [0.58, 0.38, 0.18]);
            mb.addCylinder(0.08, 0, 0.65, 1.35, 0.18, 0.12, 8, [0.66, 0.44, 0.22]);
            mb.addBox(0.55, 0, 1.38, 1.15, 0.28, 0.09, [0.12, 0.92, 0.24]);
            mb.addBox(-0.42, 0, 1.38, 1.15, 0.28, 0.09, [0.12, 0.92, 0.24]);
            mb.addBox(0.08, 0.52, 1.38, 0.28, 1.15, 0.09, [0.22, 1.0, 0.32]);
            mb.addBox(0.08, -0.52, 1.38, 0.28, 1.15, 0.09, [0.22, 1.0, 0.32]);
            meshes.palm = mb.build(gl);
        }

        // 3D Market Tent
        {
            const mb = new MeshBuilder();
            mb.addPyramid(0, 0, 0.35, 1.35, 1.75, 1.75, [1, 1, 1], 1);
            mb.addBox(0, 0, 0.18, 1.55, 1.55, 0.36, [1, 1, 1], 2);
            meshes.tent = mb.build(gl);
        }

        // 3D Sandstone Ruin
        {
            const mb = new MeshBuilder();
            mb.addBox(-0.45, -0.35, 0.65, 0.42, 0.42, 1.30, [0.88, 0.72, 0.44]);
            mb.addBox(0.45, 0.25, 0.45, 0.42, 0.42, 0.90, [0.82, 0.66, 0.38]);
            mb.addBox(0, 0, 1.25, 1.45, 0.46, 0.24, [0.92, 0.78, 0.50]);
            meshes.ruin = mb.build(gl);
        }

        // 3D Stepped Pyramid & Great Pyramid
        function buildPyramid(isGreat) {
            const mb = new MeshBuilder();
            const tiers = isGreat ? 5 : 4;
            for (let t = 0; t < tiers; t++) {
                const sz = 1.78 - t * (1.35 / tiers);
                const h = isGreat ? 0.36 : 0.32;
                mb.addBox(0, 0, t * h + h * 0.5, sz, sz, h, [1, 1, 1], 1);
            }
            const topZ = tiers * (isGreat ? 0.36 : 0.32);
            mb.addPyramid(0, 0, topZ, topZ + 0.48, 0.54, 0.54, [1, 1, 1], 2);
            return mb.build(gl);
        }
        meshes.pyramid = buildPyramid(false);
        meshes.great_pyramid = buildPyramid(true);

        // 3D Wooden Cart
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.45, 1.55, 0.95, 0.42, [0.68, 0.40, 0.16]);
            mb.addBox(0.92, -0.28, 0.32, 0.55, 0.08, 0.08, [0.55, 0.32, 0.12]);
            mb.addBox(0.92, 0.28, 0.32, 0.55, 0.08, 0.08, [0.55, 0.32, 0.12]);
            mb.addCylinder(0, 0, -0.58, -0.46, 0.32, 0.32, 10, [0.36, 0.20, 0.08], 0, 'y');
            mb.addCylinder(0, 0, 0.46, 0.58, 0.32, 0.32, 10, [0.36, 0.20, 0.08], 0, 'y');
            meshes.cart = mb.build(gl);
        }

        // 3D Barrel / Oil Drum
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 1.45, 0.72, 0.72, 12, [1, 1, 1], 1);
            mb.addCylinder(0, 0, 0.25, 0.38, 0.76, 0.76, 12, [0.18, 0.22, 0.28]);
            mb.addCylinder(0, 0, 1.05, 1.18, 0.76, 0.76, 12, [0.18, 0.22, 0.28]);
            meshes.barrel = mb.build(gl);
        }

        // 3D Medieval Market Stall
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.32, 1.55, 1.15, 0.64, [0.64, 0.38, 0.14]);
            mb.addBox(-0.68, -0.48, 0.88, 0.12, 0.12, 1.12, [0.46, 0.26, 0.10]);
            mb.addBox(0.68, -0.48, 0.88, 0.12, 0.12, 1.12, [0.46, 0.26, 0.10]);
            mb.addBox(-0.68, 0.48, 0.88, 0.12, 0.12, 1.12, [0.46, 0.26, 0.10]);
            mb.addBox(0.68, 0.48, 0.88, 0.12, 0.12, 1.12, [0.46, 0.26, 0.10]);
            mb.addPyramid(0, 0, 1.38, 1.85, 1.82, 1.45, [1, 1, 1], 1);
            meshes.stall = mb.build(gl);
        }

        // 3D Watchtower & Castle Keep
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 1.65, 0.78, 0.72, 12, [1, 1, 1], 1);
            mb.addCylinder(0, 0, 1.65, 1.88, 0.86, 0.86, 12, [0.58, 0.62, 0.68]);
            mb.addPyramid(0, 0, 1.88, 2.55, 1.32, 1.32, [1, 1, 1], 2);
            meshes.watchtower = mb.build(gl);
        }
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.65, 1.62, 1.62, 1.30, [1, 1, 1], 1);
            for (const [cx, cy] of [[-0.74, -0.74], [0.74, -0.74], [-0.74, 0.74], [0.74, 0.74]]) {
                mb.addCylinder(cx, cy, 0, 1.68, 0.34, 0.32, 10, [0.72, 0.76, 0.82]);
                mb.addPyramid(cx, cy, 1.68, 2.18, 0.64, 0.64, [1, 1, 1], 2);
            }
            mb.addBox(0, 0, 1.55, 0.86, 0.86, 0.75, [0.78, 0.82, 0.88]);
            mb.addPyramid(0, 0, 1.92, 2.55, 1.05, 1.05, [1, 1, 1], 2);
            meshes.castle_keep = mb.build(gl);
        }

        // 3D Shipping Container (Stacked in Dockyard)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.44, 1.82, 0.92, 0.88, [1, 1, 1], 1);
            for (let rx = -0.65; rx <= 0.65; rx += 0.32) {
                mb.addBox(rx, 0, 0.44, 0.08, 0.96, 0.82, [0.92, 0.92, 0.92], 1);
            }
            meshes.container = mb.build(gl);
        }

        // 3D Industrial Forklift
        {
            const mb = new MeshBuilder();
            mb.addBox(-0.12, 0, 0.28, 1.20, 0.82, 0.38, [1, 1, 1], 1);
            mb.addBox(-0.18, 0, 0.65, 0.65, 0.68, 0.44, [0.15, 0.18, 0.24]);
            mb.addBox(0.55, -0.22, 0.65, 0.10, 0.10, 1.15, [0.22, 0.26, 0.34]);
            mb.addBox(0.55, 0.22, 0.65, 0.10, 0.10, 1.15, [0.22, 0.26, 0.34]);
            mb.addBox(0.84, -0.20, 0.12, 0.56, 0.10, 0.06, [0.68, 0.74, 0.82]);
            mb.addBox(0.84, 0.20, 0.12, 0.56, 0.10, 0.06, [0.68, 0.74, 0.82]);
            meshes.forklift = mb.build(gl);
        }

        // 3D Cargo Warehouse
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.45, 1.85, 1.35, 0.90, [1, 1, 1], 5);
            mb.addPyramid(0, 0, 0.90, 1.25, 1.92, 1.42, [1, 1, 1], 2);
            mb.addBox(0.93, 0, 0.28, 0.05, 0.75, 0.56, [0.20, 0.25, 0.34]);
            meshes.warehouse = mb.build(gl);
        }

        // 3D Cargo Crane & Mega Gantry Crane
        function buildCrane(isMega) {
            const mb = new MeshBuilder();
            const h = isMega ? 2.55 : 2.10;
            mb.addBox(-0.55, -0.55, h * 0.5, 0.22, 0.22, h, [1, 1, 1], 1);
            mb.addBox(0.55, -0.55, h * 0.5, 0.22, 0.22, h, [1, 1, 1], 1);
            mb.addBox(-0.55, 0.55, h * 0.5, 0.22, 0.22, h, [1, 1, 1], 1);
            mb.addBox(0.55, 0.55, h * 0.5, 0.22, 0.22, h, [1, 1, 1], 1);
            mb.addBox(0.25, 0, h, 2.25, 1.35, 0.24, [1, 1, 1], 2);
            mb.addBox(-0.35, 0, h + 0.24, 0.65, 0.65, 0.36, [0.98, 0.98, 0.98]);
            return mb.build(gl);
        }
        meshes.crane = buildCrane(false);
        meshes.gantry_crane = buildCrane(true);

        // 3D Docked Cargo Ship
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.35, 1.95, 0.92, 0.65, [0.85, 0.22, 0.20]);
            mb.addBox(-0.68, 0, 0.92, 0.42, 0.76, 0.58, [0.96, 0.98, 1.0]);
            mb.addBox(0.18, -0.22, 0.82, 0.88, 0.36, 0.32, [0.12, 0.56, 0.98]);
            mb.addBox(0.18, 0.22, 0.82, 0.88, 0.36, 0.32, [0.16, 0.82, 0.42]);
            meshes.cargo_ship = mb.build(gl);
        }

        // 3D Center Landmarks: Clock Tower & Cyber Spire
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.65, 1.35, 1.35, 1.30, [1, 1, 1], 1);
            mb.addBox(0, 0, 1.85, 1.05, 1.05, 1.10, [1, 1, 1], 1);
            mb.addBox(0, 0, 2.05, 1.12, 0.56, 0.56, [1.0, 0.94, 0.56], 3);
            mb.addBox(0, 0, 2.05, 0.56, 1.12, 0.56, [1.0, 0.94, 0.56], 3);
            mb.addPyramid(0, 0, 2.40, 3.25, 1.15, 1.15, [1, 1, 1], 2);
            meshes.clock_tower = mb.build(gl);
        }
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.75, 1.45, 1.45, 1.50, [0.16, 0.20, 0.32]);
            mb.addCylinder(0, 0, 1.50, 2.65, 0.65, 0.24, 12, [1, 1, 1], 1);
            mb.addRing(0, 0, 1.65, 1.82, 0.78, 0.95, 24, [1, 1, 1], 2);
            mb.addRing(0, 0, 2.15, 2.30, 0.52, 0.68, 24, [1, 1, 1], 4);
            mb.addCylinder(0, 0, 2.65, 3.35, 0.10, 0.02, 8, [0.22, 0.95, 1.0], 3);
            meshes.cyber_spire = mb.build(gl);
        }

        // 3D Tombstone / Cross (Skull & Mummy challenges)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.14, 1.15, 0.85, 0.28, [0.42, 0.46, 0.54]);
            mb.addBox(0, 0, 0.78, 0.82, 0.34, 1.05, [0.64, 0.68, 0.76]);
            mb.addBox(0, 0, 1.38, 0.52, 0.32, 0.24, [0.68, 0.72, 0.80]);
            mb.addBox(0, 0.18, 0.86, 0.14, 0.06, 0.58, [0.88, 0.92, 0.98]);
            mb.addBox(0, 0.18, 0.96, 0.42, 0.06, 0.14, [0.88, 0.92, 0.98]);
            meshes.tombstone = mb.build(gl);
        }

        // 3D Police Station (Red Hooded Man challenge)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.55, 1.72, 1.35, 1.10, [0.90, 0.94, 0.98]);
            mb.addBox(0, 0, 0.96, 1.78, 1.40, 0.26, [0.12, 0.32, 0.82]);
            mb.addBox(0, 0, 1.18, 1.56, 1.18, 0.18, [0.22, 0.28, 0.38]);
            mb.addBox(-0.22, 0, 1.34, 0.34, 0.22, 0.16, [0.95, 0.15, 0.22], 3);
            mb.addBox(0.22, 0, 1.34, 0.34, 0.22, 0.16, [0.18, 0.55, 1.0], 3);
            mb.addBox(0, -0.69, 0.36, 0.48, 0.06, 0.68, [0.15, 0.23, 0.42]);
            meshes.police_station = mb.build(gl);
        }

        // 3D Zoo Animal (Rabbit & Doge challenges)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.48, 1.05, 0.56, 0.48, [1, 1, 1], 1);
            mb.addBox(0.55, 0, 0.72, 0.44, 0.42, 0.42, [1, 1, 1], 1);
            mb.addBox(0.58, -0.14, 1.02, 0.12, 0.10, 0.26, [1, 1, 1], 2);
            mb.addBox(0.58, 0.14, 1.02, 0.12, 0.10, 0.26, [1, 1, 1], 2);
            mb.addBox(-0.34, -0.18, 0.18, 0.16, 0.16, 0.36, [0.9, 0.9, 0.9], 1);
            mb.addBox(-0.34, 0.18, 0.18, 0.16, 0.16, 0.36, [0.9, 0.9, 0.9], 1);
            mb.addBox(0.32, -0.18, 0.18, 0.16, 0.16, 0.36, [0.9, 0.9, 0.9], 1);
            mb.addBox(0.32, 0.18, 0.18, 0.16, 0.16, 0.36, [0.9, 0.9, 0.9], 1);
            meshes.animal = mb.build(gl);
        }

        // 3D Pirate / Harbor Boat (Pirate challenge)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.28, 1.65, 0.76, 0.44, [0.58, 0.32, 0.14]);
            mb.addBox(0.86, 0, 0.32, 0.38, 0.44, 0.36, [0.52, 0.28, 0.12]);
            mb.addCylinder(0.05, 0, 0.48, 1.85, 0.08, 0.06, 8, [0.42, 0.24, 0.10]);
            mb.addBox(0.08, 0, 1.24, 0.08, 0.98, 0.88, [0.96, 0.97, 0.99]);
            mb.addBox(0.08, 0, 1.88, 0.06, 0.42, 0.24, [0.12, 0.12, 0.16]);
            meshes.boat = mb.build(gl);
        }

        // 3D Cyber Android (Terminator challenge)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.45, 0.48, 0.58, 0.65, [0.64, 0.70, 0.78]);
            mb.addBox(0, 0, 1.02, 0.42, 0.44, 0.42, [0.76, 0.82, 0.90]);
            mb.addBox(0.22, 0, 1.06, 0.08, 0.32, 0.12, [1.0, 0.18, 0.25], 3);
            mb.addBox(0, -0.38, 0.56, 0.16, 0.16, 0.52, [0.52, 0.58, 0.68]);
            mb.addBox(0, 0.38, 0.56, 0.16, 0.16, 0.52, [0.52, 0.58, 0.68]);
            meshes.android = mb.build(gl);
        }

        // 3D Ghost (Creature from the Black Lagoon challenge)
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0.12, 1.15, 0.68, 0.48, 12, [0.84, 0.98, 1.0], 3);
            mb.addBox(0.45, -0.16, 0.82, 0.12, 0.14, 0.16, [0.06, 0.12, 0.24]);
            mb.addBox(0.45, 0.16, 0.82, 0.12, 0.14, 0.16, [0.06, 0.12, 0.24]);
            meshes.ghost = mb.build(gl);
        }

        // 3D Zombie Prop (Frankenstein challenge)
        {
            const mb = new MeshBuilder();
            mb.addBox(0, 0, 0.45, 0.44, 0.54, 0.68, [0.34, 0.44, 0.36]);
            mb.addBox(0, 0, 1.02, 0.40, 0.42, 0.42, [0.52, 0.86, 0.38]);
            mb.addBox(0.42, -0.26, 0.66, 0.48, 0.14, 0.14, [0.52, 0.86, 0.38]);
            mb.addBox(0.42, 0.26, 0.66, 0.48, 0.14, 0.14, [0.52, 0.86, 0.38]);
            meshes.zombie_prop = mb.build(gl);
        }

        // 3D Halloween Pumpkin (Dracula challenge)
        {
            const mb = new MeshBuilder();
            mb.addCylinder(0, 0, 0, 0.95, 0.72, 0.68, 12, [0.98, 0.48, 0.08]);
            mb.addCylinder(0, 0, 0.95, 1.24, 0.12, 0.08, 8, [0.16, 0.56, 0.18]);
            mb.addBox(0.68, -0.22, 0.56, 0.08, 0.16, 0.16, [1.0, 0.92, 0.22], 3);
            mb.addBox(0.68, 0.22, 0.56, 0.08, 0.16, 0.16, [1.0, 0.92, 0.22], 3);
            meshes.pumpkin = mb.build(gl);
        }

        return meshes;
    }

    function create(canvas) {
        const gl = canvas.getContext('webgl', {
            antialias: true,
            stencil: true,
            alpha: false,
            powerPreference: 'high-performance',
        });
        if (!gl) return null;

        const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
        if (!vs || !fs) return null;

        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.bindAttribLocation(prog, 0, 'aPos');
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            console.error('Program link error:', gl.getProgramInfoLog(prog));
            return null;
        }

        let shadowProg = null;
        let shadowLocs = null;
        const svs = compileShader(gl, gl.VERTEX_SHADER, SHADOW_VERT_SRC);
        const sfs = compileShader(gl, gl.FRAGMENT_SHADER, SHADOW_FRAG_SRC);
        if (svs && sfs) {
            shadowProg = gl.createProgram();
            gl.attachShader(shadowProg, svs);
            gl.attachShader(shadowProg, sfs);
            gl.bindAttribLocation(shadowProg, 0, 'aPos');
            gl.linkProgram(shadowProg);
            if (gl.getProgramParameter(shadowProg, gl.LINK_STATUS)) {
                shadowLocs = {
                    aPos: gl.getAttribLocation(shadowProg, 'aPos'),
                    uLightViewProj: gl.getUniformLocation(shadowProg, 'uLightViewProj'),
                    uModel: gl.getUniformLocation(shadowProg, 'uModel'),
                };
            } else {
                shadowProg = null;
            }
        }
        gl.useProgram(prog);

        const locs = {
            aPos: gl.getAttribLocation(prog, 'aPos'),
            aNormal: gl.getAttribLocation(prog, 'aNormal'),
            aColor: gl.getAttribLocation(prog, 'aColor'),
            aPaint: gl.getAttribLocation(prog, 'aPaint'),
            uViewProj: gl.getUniformLocation(prog, 'uViewProj'),
            uLightViewProj: gl.getUniformLocation(prog, 'uLightViewProj'),
            uModel: gl.getUniformLocation(prog, 'uModel'),
            uNormalMat: gl.getUniformLocation(prog, 'uNormalMat'),
            uPrimaryColor: gl.getUniformLocation(prog, 'uPrimaryColor'),
            uSecondaryColor: gl.getUniformLocation(prog, 'uSecondaryColor'),
            uSunDir: gl.getUniformLocation(prog, 'uSunDir'),
            uCameraPos: gl.getUniformLocation(prog, 'uCameraPos'),
            uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
            uFogStart: gl.getUniformLocation(prog, 'uFogStart'),
            uFogEnd: gl.getUniformLocation(prog, 'uFogEnd'),
            uShadowMap: gl.getUniformLocation(prog, 'uShadowMap'),
            uShadowEnabled: gl.getUniformLocation(prog, 'uShadowEnabled'),
            uShadowTexel: gl.getUniformLocation(prog, 'uShadowTexel'),
            uFogEnabled: gl.getUniformLocation(prog, 'uFogEnabled'),
            uTime: gl.getUniformLocation(prog, 'uTime'),
            uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
            uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
        };

        gl.enableVertexAttribArray(locs.aPos);
        gl.enableVertexAttribArray(locs.aNormal);
        gl.enableVertexAttribArray(locs.aColor);
        gl.enableVertexAttribArray(locs.aPaint);
        gl.uniform3f(locs.uPrimaryColor, 1, 1, 1);
        gl.uniform3f(locs.uSecondaryColor, 1, 1, 1);

        const gfxConfig = {
            shadows: true,
            shadowSize: 1536,
            bloom: true,
            fog: true,
        };

        let shadowFBO = null;
        let shadowTex = null;
        let shadowDepthRB = null;
        let activeShadowSize = 0;

        function ensureShadowTarget(size) {
            if (!shadowProg) return false;
            if (shadowFBO && activeShadowSize === size) return true;
            if (shadowFBO) gl.deleteFramebuffer(shadowFBO);
            if (shadowTex) gl.deleteTexture(shadowTex);
            if (shadowDepthRB) gl.deleteRenderbuffer(shadowDepthRB);

            shadowTex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, shadowTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

            shadowDepthRB = gl.createRenderbuffer();
            gl.bindRenderbuffer(gl.RENDERBUFFER, shadowDepthRB);
            gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);

            shadowFBO = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTex, 0);
            gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, shadowDepthRB);

            const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.bindTexture(gl.TEXTURE_2D, null);
            gl.bindRenderbuffer(gl.RENDERBUFFER, null);

            if (status !== gl.FRAMEBUFFER_COMPLETE) {
                shadowFBO = null;
                activeShadowSize = 0;
                return false;
            }
            activeShadowSize = size;
            return true;
        }
        ensureShadowTarget(gfxConfig.shadowSize);

        const meshes = createMeshes(gl);
        let groundMesh = null;

        const projMat = new Float32Array(16);
        const viewMat = new Float32Array(16);
        const viewProjMat = new Float32Array(16);
        const invViewProjMat = new Float32Array(16);
        const lightProjMat = new Float32Array(16);
        const lightViewMat = new Float32Array(16);
        const lightViewProjMat = new Float32Array(16);
        const modelMat = new Float32Array(16);
        const normMat = new Float32Array(9);
        const identModel = mat4Identity();
        const identNorm = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

        let currentBuffer = null;
        function bindMesh(mesh) {
            if (currentBuffer === mesh.buffer) return;
            currentBuffer = mesh.buffer;
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
            gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, 40, 0);
            gl.vertexAttribPointer(locs.aNormal, 3, gl.FLOAT, false, 40, 12);
            gl.vertexAttribPointer(locs.aColor, 3, gl.FLOAT, false, 40, 24);
            gl.vertexAttribPointer(locs.aPaint, 1, gl.FLOAT, false, 40, 36);
        }

        function bindShadowMesh(mesh) {
            if (currentBuffer === mesh.buffer) return;
            currentBuffer = mesh.buffer;
            gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
            gl.vertexAttribPointer(shadowLocs.aPos, 3, gl.FLOAT, false, 40, 0);
        }

        function drawMesh(mesh, x, y, z, rx, ry, rz, sx, sy, sz, pCol, sCol, emissive = 0, alpha = 1) {
            bindMesh(mesh);
            composeModelMatrix(modelMat, normMat, x, y, z, rx, ry, rz, sx, sy, sz);
            gl.uniformMatrix4fv(locs.uModel, false, modelMat);
            gl.uniformMatrix3fv(locs.uNormalMat, false, normMat);
            if (pCol) gl.uniform3fv(locs.uPrimaryColor, pCol);
            if (sCol) gl.uniform3fv(locs.uSecondaryColor, sCol);
            gl.uniform1f(locs.uEmissive, emissive);
            gl.uniform1f(locs.uAlpha, alpha);
            gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        }

        function drawShadowMesh(mesh, x, y, z, rx, ry, rz, sx, sy, sz) {
            bindShadowMesh(mesh);
            composeModelMatrix(modelMat, null, x, y, z, rx, ry, rz, sx, sy, sz);
            gl.uniformMatrix4fv(shadowLocs.uModel, false, modelMat);
            gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
        }

        const MAP_THEMES = {
            metro: {
                road: [0.20, 0.24, 0.32],
                sidewalk: [0.56, 0.62, 0.70],
                park: [0.12, 0.84, 0.28],
                path: [0.78, 0.74, 0.62],
                plaza: [0.36, 0.42, 0.50],
                lane: [0.98, 0.84, 0.28],
                border: [0.85, 0.28, 0.32],
                fog: [0.18, 0.32, 0.52],
                outerGround: [0.16, 0.44, 0.24],
            },
            cyberpunk: {
                road: [0.06, 0.08, 0.14],
                sidewalk: [0.16, 0.20, 0.32],
                park: [0.08, 0.36, 0.52],
                path: [0.0, 0.88, 1.0],
                plaza: [0.12, 0.14, 0.24],
                lane: [1.0, 0.18, 0.82],
                border: [0.0, 0.92, 1.0],
                fog: [0.08, 0.10, 0.20],
                outerGround: [0.04, 0.05, 0.11],
            },
            desert: {
                road: [0.21, 0.24, 0.29],
                sidewalk: [0.84, 0.78, 0.64],
                park: [0.16, 0.78, 0.34],
                path: [0.12, 0.72, 0.88],
                plaza: [0.87, 0.72, 0.44],
                lane: [0.98, 0.88, 0.34],
                border: [0.88, 0.52, 0.18],
                fog: [0.46, 0.72, 0.94],
                outerGround: [0.82, 0.67, 0.40],
            },
            medieval: {
                road: [0.25, 0.27, 0.31],
                sidewalk: [0.66, 0.62, 0.54],
                park: [0.18, 0.78, 0.26],
                path: [0.72, 0.62, 0.46],
                plaza: [0.54, 0.50, 0.44],
                lane: [0.78, 0.74, 0.66],
                border: [0.58, 0.42, 0.24],
                fog: [0.28, 0.50, 0.74],
                outerGround: [0.16, 0.46, 0.20],
            },
            dockyard: {
                road: [0.24, 0.28, 0.34],
                sidewalk: [0.42, 0.46, 0.52],
                park: [0.12, 0.48, 0.76],
                path: [0.96, 0.76, 0.14],
                plaza: [0.34, 0.38, 0.44],
                lane: [0.98, 0.78, 0.12],
                border: [0.08, 0.44, 0.76],
                fog: [0.16, 0.34, 0.52],
                outerGround: [0.08, 0.30, 0.52],
            },
        };

        let activeTheme = MAP_THEMES.metro;

        function outerHash(seed) {
            const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
            return s - Math.floor(s);
        }

        function addOuterRingCoords(worldSize, countPerSide, minOffset, maxOffset, seedBase, fn) {
            for (let side = 0; side < 4; side++) {
                for (let i = 0; i < countPerSide; i++) {
                    const seed = seedBase + side * 100 + i;
                    const t = (i + 0.15 + outerHash(seed) * 0.7) / countPerSide;
                    const along = -600 + t * (worldSize + 1200);
                    const dist = minOffset + outerHash(seed + 17) * (maxOffset - minOffset);
                    let x = 0, y = 0;
                    if (side === 0) { x = along; y = -dist; }
                    else if (side === 1) { x = along; y = worldSize + dist; }
                    else if (side === 2) { x = -dist; y = along; }
                    else { x = worldSize + dist; y = along; }
                    fn(x, y, side, seed);
                }
            }
        }

        function isGroundParkBlock(gx, gy, blockCount, parkBlocks, mapId) {
            if (gx >= 0 && gx < blockCount && gy >= 0 && gy < blockCount) {
                return parkBlocks.has(`${gx},${gy}`);
            }
            return ((((gx + gy) % 3) + 3) % 3) === 0;
        }

        function addNaturalOuterWorld(mb, worldSize, mapId, theme) {
            const skirtPad = 4600;
            const zBase = -1.8;

            if (mapId === 'desert') {
                // Vast golden desert sand sea outside the oasis city walls
                mb.pushQuad(
                    [-skirtPad, -skirtPad, zBase], [worldSize + skirtPad, -skirtPad, zBase],
                    [worldSize + skirtPad, worldSize + skirtPad, zBase], [-skirtPad, worldSize + skirtPad, zBase],
                    [0, 0, 1], [0.82, 0.66, 0.38]
                );
                // Rolling sand mountains & desert dune ridges on all 4 sides
                addOuterRingCoords(worldSize, 15, 260, 1350, 41, (x, y, side, seed) => {
                    const w = 240 + outerHash(seed + 1) * 320;
                    const d = 220 + outerHash(seed + 2) * 280;
                    const h = 55 + outerHash(seed + 3) * 145;
                    const tone = 0.74 + outerHash(seed + 4) * 0.16;
                    mb.addPyramid(x, y, zBase, zBase + h, w, d, [tone, tone * 0.78, tone * 0.42]);
                });
                // Tall outer sandstone sand-mountains & monumental horizon pyramids
                addOuterRingCoords(worldSize, 6, 720, 1500, 67, (x, y, side, seed) => {
                    const base = 280 + outerHash(seed + 1) * 240;
                    const h = 165 + outerHash(seed + 2) * 175;
                    const isPyramid = outerHash(seed + 5) > 0.35;
                    const col = isPyramid ? [0.91, 0.75, 0.42] : [0.76, 0.56, 0.30];
                    mb.addPyramid(x, y, zBase, zBase + h, base, base, col);
                });
            } else if (mapId === 'medieval') {
                // Emerald countryside outside the castle moat
                mb.pushQuad(
                    [-skirtPad, -skirtPad, zBase], [worldSize + skirtPad, -skirtPad, zBase],
                    [worldSize + skirtPad, worldSize + skirtPad, zBase], [-skirtPad, worldSize + skirtPad, zBase],
                    [0, 0, 1], [0.16, 0.48, 0.20]
                );
                // Royal castle moat wrapping around the arena
                const moatOut = 260;
                mb.pushQuad(
                    [-moatOut, -moatOut, -1.4], [worldSize + moatOut, -moatOut, -1.4],
                    [worldSize + moatOut, worldSize + moatOut, -1.4], [-moatOut, worldSize + moatOut, -1.4],
                    [0, 0, 1], [0.12, 0.42, 0.72]
                );
                // 4 Stone bridges crossing the moat
                const mid = worldSize * 0.5;
                mb.addBox(mid, -moatOut * 0.5, -0.4, 130, moatOut + 20, 2.0, [0.54, 0.50, 0.44]);
                mb.addBox(mid, worldSize + moatOut * 0.5, -0.4, 130, moatOut + 20, 2.0, [0.54, 0.50, 0.44]);
                mb.addBox(-moatOut * 0.5, mid, -0.4, moatOut + 20, 130, 2.0, [0.54, 0.50, 0.44]);
                mb.addBox(worldSize + moatOut * 0.5, mid, -0.4, moatOut + 20, 130, 2.0, [0.54, 0.50, 0.44]);

                // Distant craggy snow-capped mountain peaks
                addOuterRingCoords(worldSize, 8, 860, 1480, 89, (x, y, side, seed) => {
                    const w = 320 + outerHash(seed + 1) * 260;
                    const h = 185 + outerHash(seed + 2) * 185;
                    mb.addPyramid(x, y, zBase, zBase + h, w, w, [0.38, 0.42, 0.48]);
                    mb.addPyramid(x, y, zBase + h * 0.68, zBase + h + 2, w * 0.34, w * 0.34, [0.92, 0.95, 0.98]);
                });
            } else if (mapId === 'dockyard') {
                // Deep harbor ocean surrounding the dockyard island
                mb.pushQuad(
                    [-skirtPad, -skirtPad, -2.8], [worldSize + skirtPad, -skirtPad, -2.8],
                    [worldSize + skirtPad, worldSize + skirtPad, -2.8], [-skirtPad, worldSize + skirtPad, -2.8],
                    [0, 0, 1], [0.08, 0.30, 0.52]
                );
                // Concrete harbor quay apron & 4 breakwater piers
                const apron = 130;
                mb.pushQuad([-apron, -apron, -0.8], [worldSize + apron, -apron, -0.8], [worldSize + apron, worldSize + apron, -0.8], [-apron, worldSize + apron, -0.8], [0, 0, 1], [0.34, 0.38, 0.44]);
                const mid = worldSize * 0.5;
                mb.addBox(mid, -560, -0.2, 140, 880, 2.4, [0.38, 0.42, 0.48]);
                mb.addBox(mid, worldSize + 560, -0.2, 140, 880, 2.4, [0.38, 0.42, 0.48]);
                mb.addBox(-560, mid, -0.2, 880, 140, 2.4, [0.38, 0.42, 0.48]);
                mb.addBox(worldSize + 560, mid, -0.2, 880, 140, 2.4, [0.38, 0.42, 0.48]);

                // Corner harbor lighthouses with glowing beacons
                for (const [lx, ly] of [[-210, -210], [worldSize + 210, -210], [-210, worldSize + 210], [worldSize + 210, worldSize + 210]]) {
                    mb.addCylinder(lx, ly, -2.8, 155, 38, 22, 10, [0.92, 0.94, 0.96]);
                    mb.addCylinder(lx, ly, 60, 105, 33, 28, 10, [0.88, 0.20, 0.22]);
                    mb.addBox(lx, ly, 168, 30, 30, 24, [1.0, 0.88, 0.32], 3);
                }
                // Distant coastal hills
                addOuterRingCoords(worldSize, 6, 900, 1450, 113, (x, y, side, seed) => {
                    const w = 340 + outerHash(seed + 1) * 260;
                    const h = 110 + outerHash(seed + 2) * 140;
                    mb.addPyramid(x, y, -2.8, h, w, w, [0.22, 0.34, 0.30]);
                });
            }
        }

        function buildCityGround(worldSize, blockSize, roadWidth, parkBlocks, mapId = 'metro') {
            activeTheme = MAP_THEMES[mapId] || MAP_THEMES.metro;
            if (groundMesh) gl.deleteBuffer(groundMesh.buffer);
            const mb = new MeshBuilder();
            const blockCount = worldSize / blockSize;
            const hasOuterCityGrid = (mapId === 'metro' || mapId === 'cyberpunk');
            const outerBlocks = hasOuterCityGrid ? 3 : 0;
            const minBlock = -outerBlocks;
            const maxBlock = blockCount + outerBlocks - 1;
            const gridMin = minBlock * blockSize;
            const gridMax = (maxBlock + 1) * blockSize;
            const skirtPad = 4600;

            if (hasOuterCityGrid) {
                // Far outer terrain skirt beyond the extended city blocks
                mb.pushQuad(
                    [-skirtPad, -skirtPad, -0.4], [worldSize + skirtPad, -skirtPad, -0.4],
                    [worldSize + skirtPad, worldSize + skirtPad, -0.4], [-skirtPad, worldSize + skirtPad, -0.4],
                    [0, 0, 1], activeTheme.road
                );
            } else {
                addNaturalOuterWorld(mb, worldSize, mapId, activeTheme);
            }

            // Road base across playable arena (and outer city blocks for metro/cyberpunk)
            mb.pushQuad(
                [gridMin, gridMin, 0], [gridMax, gridMin, 0], [gridMax, gridMax, 0], [gridMin, gridMax, 0],
                [0, 0, 1], activeTheme.road
            );

            // City blocks & raised 3D sidewalks
            for (let gy = minBlock; gy <= maxBlock; gy++) {
                for (let gx = minBlock; gx <= maxBlock; gx++) {
                    const isPark = isGroundParkBlock(gx, gy, blockCount, parkBlocks, mapId);
                    const bx = gx * blockSize + roadWidth / 2;
                    const by = gy * blockSize + roadWidth / 2;
                    const bw = blockSize - roadWidth;
                    const cx = bx + bw * 0.5;
                    const cy = by + bw * 0.5;

                    // Raised 3D sidewalk curb
                    mb.addBox(cx, cy, 0.9, bw, bw, 1.8, activeTheme.sidewalk);

                    const pad = 18;
                    const innerW = bw - pad * 2;
                    if (isPark) {
                        mb.pushQuad(
                            [bx + pad, by + pad, 1.9],
                            [bx + pad + innerW, by + pad, 1.9],
                            [bx + pad + innerW, by + pad + innerW, 1.9],
                            [bx + pad, by + pad + innerW, 1.9],
                            [0, 0, 1], activeTheme.park
                        );
                        // Cross park paths / oasis channels
                        mb.pushQuad(
                            [cx - 10, by + pad, 2.0], [cx + 10, by + pad, 2.0],
                            [cx + 10, by + pad + innerW, 2.0], [cx - 10, by + pad + innerW, 2.0],
                            [0, 0, 1], activeTheme.path
                        );
                        mb.pushQuad(
                            [bx + pad, cy - 10, 2.0], [bx + pad + innerW, cy - 10, 2.0],
                            [bx + pad + innerW, cy + 10, 2.0], [bx + pad, cy + 10, 2.0],
                            [0, 0, 1], activeTheme.path
                        );
                        // Central park medallion / fountain stone
                        const med = 24;
                        mb.pushQuad(
                            [cx - med, cy - med, 2.12], [cx + med, cy - med, 2.12],
                            [cx + med, cy + med, 2.12], [cx - med, cy + med, 2.12],
                            [0, 0, 1], activeTheme.sidewalk
                        );
                    } else {
                        mb.pushQuad(
                            [bx + pad, by + pad, 1.9],
                            [bx + pad + innerW, by + pad, 1.9],
                            [bx + pad + innerW, by + pad + innerW, 1.9],
                            [bx + pad, by + pad + innerW, 1.9],
                            [0, 0, 1], activeTheme.plaza
                        );
                    }
                }
            }

            // Road dashed lane lines & intersection crosswalks
            const laneCol = activeTheme.lane;
            const crossCol = [0.88, 0.91, 0.96];
            for (let i = minBlock; i <= maxBlock + 1; i++) {
                const pos = i * blockSize;
                for (let d = gridMin + 24; d < gridMax; d += 44) {
                    mb.pushQuad([d, pos - 1.6, 0.16], [d + 20, pos - 1.6, 0.16], [d + 20, pos + 1.6, 0.16], [d, pos + 1.6, 0.16], [0, 0, 1], laneCol);
                    mb.pushQuad([pos - 1.6, d, 0.16], [pos + 1.6, d, 0.16], [pos + 1.6, d + 20, 0.16], [pos - 1.6, d + 20, 0.16], [0, 0, 1], laneCol);
                }
                if (i > minBlock && i <= maxBlock) {
                    for (let j = minBlock + 1; j <= maxBlock; j++) {
                        const iy = j * blockSize;
                        for (let s = -26; s <= 26; s += 13) {
                            mb.pushQuad([pos - 46, iy + s - 3, 0.18], [pos - 32, iy + s - 3, 0.18], [pos - 32, iy + s + 3, 0.18], [pos - 46, iy + s + 3, 0.18], [0, 0, 1], crossCol);
                            mb.pushQuad([pos + 32, iy + s - 3, 0.18], [pos + 46, iy + s - 3, 0.18], [pos + 46, iy + s + 3, 0.18], [pos + 32, iy + s + 3, 0.18], [0, 0, 1], crossCol);
                            mb.pushQuad([pos + s - 3, iy - 46, 0.18], [pos + s + 3, iy - 46, 0.18], [pos + s + 3, iy - 32, 0.18], [pos + s - 3, iy - 32, 0.18], [0, 0, 1], crossCol);
                            mb.pushQuad([pos + s - 3, iy + 32, 0.18], [pos + s + 3, iy + 32, 0.18], [pos + s + 3, iy + 46, 0.18], [pos + s - 3, iy + 46, 0.18], [0, 0, 1], crossCol);
                        }
                    }
                }
            }

            // 3D Arena boundary curb marking playable limits
            const wallCol = activeTheme.border;
            mb.addBox(worldSize * 0.5, -8, 7, worldSize + 16, 16, 14, wallCol);
            mb.addBox(worldSize * 0.5, worldSize + 8, 7, worldSize + 16, 16, 14, wallCol);
            mb.addBox(-8, worldSize * 0.5, 7, 16, worldSize, 14, wallCol);
            mb.addBox(worldSize + 8, worldSize * 0.5, 7, 16, worldSize, 14, wallCol);

            groundMesh = mb.build(gl);
        }

        function unproject(ndcX, ndcY, ndcZ) {
            const m = invViewProjMat;
            const x = m[0] * ndcX + m[4] * ndcY + m[8] * ndcZ + m[12];
            const y = m[1] * ndcX + m[5] * ndcY + m[9] * ndcZ + m[13];
            const z = m[2] * ndcX + m[6] * ndcY + m[10] * ndcZ + m[14];
            const w = m[3] * ndcX + m[7] * ndcY + m[11] * ndcZ + m[15];
            const invW = w ? 1 / w : 1;
            return [x * invW, y * invW, z * invW];
        }

        const sunLen = Math.hypot(0.56, -0.44, 0.70);
        const sunDir = [0.56 / sunLen, -0.44 / sunLen, 0.70 / sunLen];
        const fogColor = [0.16, 0.28, 0.48];

        return {
            resize(viewW, viewH, dpr) {
                canvas.width = Math.floor(viewW * dpr);
                canvas.height = Math.floor(viewH * dpr);
                gl.viewport(0, 0, canvas.width, canvas.height);
            },

            buildCityGround,

            setGraphicsConfig(nextCfg = {}) {
                if (typeof nextCfg.shadows === 'boolean') gfxConfig.shadows = nextCfg.shadows;
                if (typeof nextCfg.bloom === 'boolean') gfxConfig.bloom = nextCfg.bloom;
                if (typeof nextCfg.fog === 'boolean') gfxConfig.fog = nextCfg.fog;
                if (typeof nextCfg.shadowSize === 'number' && nextCfg.shadowSize >= 512) {
                    gfxConfig.shadowSize = nextCfg.shadowSize;
                    ensureShadowTarget(gfxConfig.shadowSize);
                }
            },

            getGraphicsConfig() {
                return { ...gfxConfig };
            },

            renderShadowPass(cam, visibleObjects, fallingObjects = [], animTime = 0) {
                if (!gfxConfig.shadows || !shadowProg || !shadowFBO) return;
                const dist = 545 / Math.max(0.24, cam.zoom || 1);
                const extent = Math.max(580, Math.min(1600, dist * 1.15));
                const texelWorld = (extent * 2) / Math.max(1, activeShadowSize);
                const cx = Math.round((cam.x || 0) / texelWorld) * texelWorld;
                const cy = Math.round((cam.y || 0) / texelWorld) * texelWorld;

                const lightDist = 1400;
                const eye = [cx + sunDir[0] * lightDist, cy + sunDir[1] * lightDist, sunDir[2] * lightDist];
                mat4Ortho(lightProjMat, -extent, extent, -extent, extent, 150, 3200);
                mat4LookAt(lightViewMat, eye, [cx, cy, 0], [0, 0, 1]);
                mat4Multiply(lightViewProjMat, lightProjMat, lightViewMat);

                gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO);
                gl.viewport(0, 0, activeShadowSize, activeShadowSize);
                gl.disable(gl.STENCIL_TEST);
                gl.disable(gl.BLEND);
                gl.enable(gl.DEPTH_TEST);
                gl.clearColor(1, 1, 1, 1);
                gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

                gl.useProgram(shadowProg);
                gl.disableVertexAttribArray(locs.aNormal);
                gl.disableVertexAttribArray(locs.aColor);
                gl.disableVertexAttribArray(locs.aPaint);
                gl.enableVertexAttribArray(shadowLocs.aPos);
                gl.uniformMatrix4fv(shadowLocs.uLightViewProj, false, lightViewProjMat);
                currentBuffer = null;

                function castShadowObj(obj, fallT = 0) {
                    let z = obj.zBase ?? 2.0;
                    let rx = 0, ry = 0, rz = obj.angle;
                    let s = 1;
                    if (fallT > 0) {
                        z = (obj.zBase ?? 2.0) - fallT * fallT * 135;
                        s = Math.max(0.42, 1 - fallT * 0.38);
                        if (obj.fallDirX !== undefined) {
                            const tilt = Math.min(1.25, fallT * 1.55);
                            const cosA = Math.cos(-rz), sinA = Math.sin(-rz);
                            const ldx = obj.fallDirX * cosA - obj.fallDirY * sinA;
                            const ldy = obj.fallDirX * sinA + obj.fallDirY * cosA;
                            ry = tilt * ldx;
                            rx = -tilt * ldy;
                        } else {
                            rx = (obj.fallTiltX || 0.9) * fallT * 1.4;
                            ry = (obj.fallTiltY || 0.7) * fallT * 1.4;
                        }
                    }
                    if (obj.type === 'car' || obj.type === 'bus') {
                        const meshKey = obj.type === 'bus' ? 'bus' : `car_${obj.variant || 'sedan'}`;
                        const scale = obj.r * s;
                        drawShadowMesh(meshes[meshKey], obj.x, obj.y, z + 1.4 * s, rx, ry, rz, scale, scale, scale);
                        return;
                    }
                    const mesh = meshes[obj.type] || meshes.trash;
                    const scale = obj.r * s;
                    if (obj.type === 'drone' && fallT === 0) {
                        z += 14 + Math.sin(animTime * 3.5 + obj.id) * 3.2;
                        rz += animTime * 2.2;
                    } else if (obj.type === 'ghost' && fallT === 0) {
                        z += 8 + Math.sin(animTime * 4.0 + obj.id) * 3.5;
                    }
                    drawShadowMesh(mesh, obj.x, obj.y, z, rx, ry, rz, scale, scale, scale);
                }

                for (let i = 0; i < visibleObjects.length; i++) {
                    castShadowObj(visibleObjects[i], 0);
                }
                for (let i = 0; i < fallingObjects.length; i++) {
                    castShadowObj(fallingObjects[i], fallingObjects[i].fallProgress || 0);
                }

                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
                gl.viewport(0, 0, canvas.width, canvas.height);
                gl.useProgram(prog);
                gl.enableVertexAttribArray(locs.aPos);
                gl.enableVertexAttribArray(locs.aNormal);
                gl.enableVertexAttribArray(locs.aColor);
                gl.enableVertexAttribArray(locs.aPaint);
                currentBuffer = null;
            },

            beginFrame(cam, viewW, viewH, animTime = 0) {
                const aspect = Math.max(0.25, viewW / Math.max(1, viewH));
                const portraitBoost = aspect < 1 ? Math.min(1.55, 1 / Math.pow(aspect, 0.5)) : 1;
                const dist = (545 / Math.max(0.24, cam.zoom)) * portraitBoost;
                const pitch = cam.pitch ?? 0.68; // ~39 deg immersive 3D street angle
                const yaw = cam.yaw ?? 0;
                const fov = cam.fov ?? 0.80;
                const sx = cam.shakeX || 0;
                const sy = cam.shakeY || 0;

                const horiz = Math.cos(pitch) * dist;
                const fwdX = Math.sin(yaw);
                const fwdY = Math.cos(yaw);
                const rightX = fwdY;
                const rightY = -fwdX;
                const eye = [
                    cam.x + sx - fwdX * horiz,
                    cam.y + sy - fwdY * horiz,
                    Math.sin(pitch) * dist,
                ];

                mat4Perspective(projMat, fov, aspect, 12, Math.max(5200, dist * 5.0 + 1800));
                mat4LookAt(viewMat, eye, [cam.x + sx, cam.y + sy, 0], [0, 0, 1]);
                mat4Multiply(viewProjMat, projMat, viewMat);
                mat4Invert(invViewProjMat, viewProjMat);

                const fogColor = activeTheme.fog;
                gl.clearColor(fogColor[0], fogColor[1], fogColor[2], 1.0);
                gl.clearStencil(0);
                gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

                gl.useProgram(prog);
                gl.uniformMatrix4fv(locs.uViewProj, false, viewProjMat);
                gl.uniformMatrix4fv(locs.uLightViewProj, false, lightViewProjMat);
                gl.uniform3fv(locs.uSunDir, sunDir);
                gl.uniform3fv(locs.uCameraPos, eye);
                gl.uniform3fv(locs.uFogColor, fogColor);
                gl.uniform1f(locs.uFogStart, Math.max(1200, dist * 2.6));
                gl.uniform1f(locs.uFogEnd, Math.max(3200, dist * 5.2 + 1200));
                gl.uniform1f(locs.uFogEnabled, gfxConfig.fog ? 1.0 : 0.0);
                gl.uniform1f(locs.uTime, animTime);
                const shadowsActive = Boolean(gfxConfig.shadows && shadowFBO && shadowTex);
                gl.uniform1f(locs.uShadowEnabled, shadowsActive ? 1.0 : 0.0);
                gl.uniform1f(locs.uShadowTexel, 1.0 / Math.max(1, activeShadowSize || 1024));
                if (shadowsActive) {
                    gl.activeTexture(gl.TEXTURE0);
                    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
                    gl.uniform1i(locs.uShadowMap, 0);
                }

                return {
                    eye,
                    fwdX,
                    fwdY,
                    rightX,
                    rightY,
                    worldToScreen(wx, wy, wz) {
                        const m = viewProjMat;
                        const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
                        const cy = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
                        const cw = m[3] * wx + m[7] * wy + m[11] * wz + m[15];
                        if (cw <= 0.01) return null;
                        return {
                            x: (cx / cw * 0.5 + 0.5) * viewW,
                            y: (0.5 - cy / cw * 0.5) * viewH,
                        };
                    },
                    screenToGround(sx, sy) {
                        const nx = (sx / Math.max(1, viewW)) * 2 - 1;
                        const ny = 1 - (sy / Math.max(1, viewH)) * 2;
                        const p0 = unproject(nx, ny, -1);
                        const p1 = unproject(nx, ny, 1);
                        const dz = p1[2] - p0[2];
                        if (Math.abs(dz) < 1e-4) return null;
                        const t = -p0[2] / dz;
                        return { x: p0[0] + t * (p1[0] - p0[0]), y: p0[1] + t * (p1[1] - p0[1]) };
                    },
                };
            },

            drawArenaBase(holes, skidMarks, visibleObjects, animTime) {
                // 1. Stencil mask for alive holes
                gl.enable(gl.STENCIL_TEST);
                gl.disable(gl.DEPTH_TEST);
                gl.disable(gl.BLEND);
                gl.disable(gl.CULL_FACE);
                gl.colorMask(false, false, false, false);
                gl.depthMask(false);
                gl.stencilFunc(gl.ALWAYS, 1, 0xFF);
                gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);

                for (let i = 0; i < holes.length; i++) {
                    const h = holes[i];
                    if (!h.alive) continue;
                    drawMesh(meshes.holeDisc, h.x, h.y, 0, 0, 0, 0, h.radius, h.radius, 1, null, null, 1, 1);
                }

                // 2. City ground & road markings ONLY outside holes (stencil != 1)
                gl.colorMask(true, true, true, true);
                gl.depthMask(true);
                gl.enable(gl.DEPTH_TEST);
                gl.stencilFunc(gl.NOTEQUAL, 1, 0xFF);
                gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);

                if (groundMesh) {
                    bindMesh(groundMesh);
                    gl.uniformMatrix4fv(locs.uModel, false, identModel);
                    gl.uniformMatrix3fv(locs.uNormalMat, false, identNorm);
                    gl.uniform1f(locs.uEmissive, 0);
                    gl.uniform1f(locs.uAlpha, 1);
                    gl.drawArrays(gl.TRIANGLES, 0, groundMesh.count);
                }

                // Tire skid marks on asphalt (outside holes)
                if (skidMarks.length > 0) {
                    gl.enable(gl.BLEND);
                    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                    gl.depthMask(false);
                    const skidCol = [0.04, 0.06, 0.10];
                    for (let i = 0; i < skidMarks.length; i++) {
                        const sm = skidMarks[i];
                        const dx = sm.x2 - sm.x1;
                        const dy = sm.y2 - sm.y1;
                        const len = Math.hypot(dx, dy);
                        if (len < 0.5) continue;
                        const ang = Math.atan2(dy, dx);
                        const alpha = Math.min(0.7, (sm.life / sm.maxLife) * 0.7);
                        drawMesh(meshes.unitBox, (sm.x1 + sm.x2) * 0.5, (sm.y1 + sm.y2) * 0.5, 0.22, 0, 0, ang, len, sm.width, 0.2, skidCol, null, 1, alpha);
                    }
                    gl.depthMask(true);
                    gl.disable(gl.BLEND);
                }

                // Soft contact shadows fallback when real-time shadow map is off
                if (!gfxConfig.shadows || !shadowFBO) {
                    gl.enable(gl.BLEND);
                    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                    gl.depthMask(false);
                    for (let i = 0; i < visibleObjects.length; i++) {
                        const obj = visibleObjects[i];
                        const isVehicle = obj.type === 'car' || obj.type === 'bus';
                        const sx = isVehicle ? obj.r * 0.96 : obj.r * 1.02;
                        const sy = isVehicle ? obj.r * 0.56 : obj.r * 1.02;
                        const shadowOff = isVehicle ? obj.r * 0.16 : obj.r * 0.28;
                        drawMesh(
                            meshes.shadowDisc,
                            obj.x - sunDir[0] * shadowOff,
                            obj.y - sunDir[1] * shadowOff,
                            (obj.zBase ?? 2.0) + 0.14, 0, 0, obj.angle, sx, sy, 1, null, null, 1, 0.36
                        );
                    }
                    gl.depthMask(true);
                    gl.disable(gl.BLEND);
                }

                // 3. Deep 3D pit shafts & swirling vortex ONLY inside holes (stencil == 1)
                gl.stencilFunc(gl.EQUAL, 1, 0xFF);
                gl.enable(gl.CULL_FACE);
                gl.cullFace(gl.BACK);
                for (let i = 0; i < holes.length; i++) {
                    const h = holes[i];
                    if (!h.alive) continue;
                    const sc = resolveHoleSkinColors(h, animTime);
                    drawMesh(meshes.holePit, h.x, h.y, 0, 0, 0, 0, h.radius, h.radius, 1, sc.pitCol, null, 0, 1);
                }
                gl.disable(gl.CULL_FACE);

                // Swirling gravitational vortex layers inside pit
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                gl.depthMask(false);
                for (let i = 0; i < holes.length; i++) {
                    const h = holes[i];
                    if (!h.alive) continue;
                    const sc = resolveHoleSkinColors(h, animTime);
                    const pulseScale = sc.style === 'pulse' ? (1 + Math.sin(animTime * 4.8 + i) * 0.06) : 1;
                    const spinMult = sc.style === 'double' ? 1.35 : 1.0;
                    drawMesh(meshes.vortex, h.x, h.y, -16, 0, 0, animTime * 2.4 * spinMult + i, h.radius * pulseScale, h.radius * pulseScale, 1, sc.innerCol, null, 1, 0.44);
                    drawMesh(meshes.vortex, h.x, h.y, -46, 0, 0, -animTime * 3.1 * spinMult + i, h.radius * 0.72 * pulseScale, h.radius * 0.72 * pulseScale, 1, sc.ringCol, null, 1, 0.34);
                    drawMesh(meshes.vortex, h.x, h.y, -84, 0, 0, animTime * 4.2 * spinMult + i, h.radius * 0.48, h.radius * 0.48, 1, sc.innerCol, null, 1, 0.24);
                }
                gl.depthMask(true);
                gl.disable(gl.BLEND);

                gl.disable(gl.STENCIL_TEST);
            },

            drawHoleRims(holes, animTime = 0) {
                gl.disable(gl.BLEND);
                gl.enable(gl.DEPTH_TEST);
                const JAW_SKINS = { shark: 1, teeth: 1, whale: 1, dracula: 1, godzilla: 1, monstrous: 1 };
                const CROWN_SKINS = { magma: 1, solar: 1, volcano: 1, fire_bat: 1, gold: 1, prism: 1, cloud_rainbow: 1, unicorn: 1, gangnam: 1, hole_in_one: 1 };
                for (let i = 0; i < holes.length; i++) {
                    const h = holes[i];
                    if (!h.alive) continue;
                    const sc = resolveHoleSkinColors(h, animTime);
                    drawMesh(meshes.holeRim, h.x, h.y, 0, 0, 0, 0, h.radius, h.radius, 1, sc.ringCol, null, 1, 1);
                    if (sc.style === 'double') {
                        drawMesh(meshes.holeRim, h.x, h.y, 0.8, 0, 0, 0, h.radius * 0.90, h.radius * 0.90, 0.7, sc.innerCol, null, 1, 1);
                    }
                    const sid = h.skin && h.skin.id;
                    if (JAW_SKINS[sid]) {
                        drawMesh(meshes.sharkTeeth, h.x, h.y, 0, 0, 0, 0, h.radius, h.radius, 1, null, null, 0, 1);
                    } else if (CROWN_SKINS[sid]) {
                        drawMesh(meshes.flameCrown, h.x, h.y, 0, 0, 0, animTime * 0.45, h.radius, h.radius, 1, sc.innerCol, null, 1, 1);
                    }
                }

                // Soft outer neon rim bloom & Titan / Player beacon rings (additive glow when bloom is enabled)
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gfxConfig.bloom ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
                gl.depthMask(false);
                for (let i = 0; i < holes.length; i++) {
                    const h = holes[i];
                    if (!h.alive) continue;
                    const sc = resolveHoleSkinColors(h, animTime);
                    const bloomScale = sc.style === 'pulse' ? (1.14 + Math.sin(animTime * 5 + i) * 0.05) : 1.14;
                    const bloomAlpha = (sc.style === 'pulse' ? (0.32 + Math.sin(animTime * 5 + i) * 0.08) : 0.30) * (gfxConfig.bloom ? 1.15 : 0.9);
                    drawMesh(meshes.shockwave, h.x, h.y, 2.3, 0, 0, animTime * 0.8, h.radius * bloomScale, h.radius * bloomScale, 1, sc.ringCol, null, 1, bloomAlpha);
                    if (gfxConfig.bloom) {
                        drawMesh(meshes.shockwave, h.x, h.y, 2.1, 0, 0, -animTime * 0.5, h.radius * 1.24, h.radius * 1.24, 1, sc.ringCol, null, 1, 0.16);
                    }
                    if (h.isPlayer) {
                        const playerPulse = 1.20 + Math.sin(animTime * 4.2) * 0.03;
                        drawMesh(meshes.shockwave, h.x, h.y, 2.6, 0, 0, -animTime * 1.1, h.radius * playerPulse, h.radius * playerPulse, 1, sc.innerCol, null, 1, 0.42);
                    }
                    if (!h.isTitan) continue;
                    const pulse = 1.16 + Math.sin(animTime * 5 + i) * 0.05;
                    const auraCol = [0.96, 0.62, 0.04]; // Gold (#f59e0b)
                    drawMesh(meshes.shockwave, h.x, h.y, 3.8, 0, 0, animTime, h.radius * pulse, h.radius * pulse, 1, auraCol, null, 1, 0.80);
                }
                gl.depthMask(true);
                gl.disable(gl.BLEND);
            },

            drawObject(obj, fallT = 0, animTime = 0) {
                const isVehicle = obj.type === 'car' || obj.type === 'bus' || obj.type === 'forklift' || obj.type === 'cart';
                let z = obj.zBase ?? 2.0;
                let rx = 0, ry = 0, rz = obj.angle;
                let s = 1;
                const clipInsidePit = fallT > 0.18;

                if (fallT > 0) {
                    z = (obj.zBase ?? 2.0) - fallT * fallT * 135;
                    s = Math.max(0.42, 1 - fallT * 0.38);
                    if (obj.fallDirX !== undefined) {
                        const tilt = Math.min(1.25, fallT * 1.55);
                        const cosA = Math.cos(-rz), sinA = Math.sin(-rz);
                        const ldx = obj.fallDirX * cosA - obj.fallDirY * sinA;
                        const ldy = obj.fallDirX * sinA + obj.fallDirY * cosA;
                        ry = tilt * ldx;
                        rx = -tilt * ldy;
                    } else {
                        rx = (obj.fallTiltX || 0.9) * fallT * 1.4;
                        ry = (obj.fallTiltY || 0.7) * fallT * 1.4;
                    }
                }
                if (clipInsidePit) {
                    gl.enable(gl.STENCIL_TEST);
                    gl.stencilFunc(gl.EQUAL, 1, 0xFF);
                    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
                }

                if (obj.type === 'car' || obj.type === 'bus') {
                    const bounce = obj.moving && fallT === 0 ? Math.abs(Math.sin(obj.bouncePhase)) * 0.8 : 0;
                    const pitchBrake = obj.braking && fallT === 0 ? 0.08 : 0;
                    const pCol = hexToRgb(obj.color);
                    const meshKey = obj.type === 'bus' ? 'bus' : `car_${obj.variant || 'sedan'}`;
                    const scale = obj.r * s;

                    drawMesh(meshes[meshKey], obj.x, obj.y, z + bounce + 1.4 * s, rx, ry + pitchBrake, rz, scale, scale, scale, pCol, null, 0, 1);

                    // 3D Spinning & Steering Wheels
                    const isBus = obj.type === 'bus';
                    const wheelPositions = isBus ? [-0.60, 0, 0.60] : [-0.46, 0.45];
                    const cos = Math.cos(rz), sin = Math.sin(rz);
                    const wRadius = 0.17 * scale;
                    const wThick = 0.12 * scale;
                    const wyOff = (isBus ? 0.45 : 0.43) * scale;
                    for (let wi = 0; wi < wheelPositions.length; wi++) {
                        const wxLocal = wheelPositions[wi] * scale;
                        const isFront = wi === wheelPositions.length - 1;
                        const wSteer = isFront ? (obj.steerAngle || 0) : 0;
                        for (const side of [-1, 1]) {
                            const wyLocal = side * wyOff;
                            const gx = obj.x + wxLocal * cos - wyLocal * sin;
                            const gy = obj.y + wxLocal * sin + wyLocal * cos;
                            drawMesh(
                                meshes.wheel,
                                gx, gy, z + wRadius,
                                rx, ry + obj.wheelPhase, rz + wSteer,
                                wRadius, wThick, wRadius,
                                null, null, 0, 1
                            );
                        }
                    }

                    // Taillights / Brake lights
                    const rearX = -(isBus ? 0.93 : 0.78) * scale;
                    const lightCol = obj.braking ? [1.0, 0.12, 0.24] : [0.65, 0.08, 0.10];
                    const lightScale = obj.braking ? 0.18 * scale : 0.12 * scale;
                    for (const side of [-1, 1]) {
                        const lyLocal = side * 0.28 * scale;
                        const lx = obj.x + rearX * cos - lyLocal * sin;
                        const ly = obj.y + rearX * sin + lyLocal * cos;
                        drawMesh(meshes.unitBox, lx, ly, z + 0.26 * scale, rx, ry, rz, 0.06 * scale, lightScale, 0.09 * scale, lightCol, null, obj.braking ? 1 : 0, 1);
                    }

                    // Police 3D roof strobe lightbar
                    if (obj.variant === 'police') {
                        const strobe = Math.floor(animTime * 11 + obj.id) % 2 === 0;
                        const bx = obj.x - 0.08 * scale * cos;
                        const by = obj.y - 0.08 * scale * sin;
                        const bz = z + 0.74 * scale;
                        for (const side of [-1, 1]) {
                            const sxLocal = side * 0.14 * scale;
                            const pColStrobe = (side < 0 ? strobe : !strobe) ? [1.0, 0.15, 0.20] : [0.18, 0.52, 1.0];
                            drawMesh(
                                meshes.unitBox,
                                bx - sxLocal * sin, by + sxLocal * cos, bz,
                                rx, ry, rz,
                                0.11 * scale, 0.22 * scale, 0.08 * scale,
                                pColStrobe, null, 1, 1
                            );
                        }
                    }

                    // Panic hazard corner blinkers
                    if (obj.panicking && Math.sin(animTime * 20 + obj.id) > 0) {
                        const hazCol = [1.0, 0.82, 0.10];
                        for (const hx of [-0.74, 0.74]) {
                            for (const hy of [-0.38, 0.38]) {
                                const px = obj.x + (hx * cos - hy * sin) * scale;
                                const py = obj.y + (hx * sin + hy * cos) * scale;
                                drawMesh(meshes.unitBox, px, py, z + 0.30 * scale, rx, ry, rz, 0.09 * scale, 0.09 * scale, 0.09 * scale, hazCol, null, 1, 1);
                            }
                        }
                    }
                    if (clipInsidePit) gl.disable(gl.STENCIL_TEST);
                    return;
                }

                // Non-vehicle 3D city objects
                const pCol = hexToRgb(obj.color);
                const sCol = hexToRgb(obj.roofColor);
                const mesh = meshes[obj.type] || meshes.trash;
                const scale = obj.r * s;

                if ((obj.type === 'tree' || obj.type === 'bush' || obj.type === 'palm') && fallT === 0) {
                    const sway = Math.sin(animTime * 2.2 + obj.x * 0.02 + obj.y * 0.02);
                    rx = sway * 0.04;
                    ry = Math.cos(animTime * 1.8 + obj.y * 0.02) * 0.04;
                } else if (obj.type === 'drone' && fallT === 0) {
                    z += 14 + Math.sin(animTime * 3.5 + obj.id) * 3.2;
                    rz += animTime * 2.2;
                } else if (obj.type === 'ghost' && fallT === 0) {
                    z += 8 + Math.sin(animTime * 4.0 + obj.id) * 3.5;
                    rz = Math.atan2(obj.vy || 0.01, obj.vx || 1);
                } else if ((obj.type === 'person' || obj.type === 'forklift' || obj.type === 'cart' || obj.type === 'animal' || obj.type === 'android' || obj.type === 'zombie_prop' || obj.type === 'boat') && obj.moving && fallT === 0) {
                    if (obj.type === 'person' || obj.type === 'animal' || obj.type === 'zombie_prop') {
                        z += Math.abs(Math.sin(obj.bouncePhase)) * 2.2;
                    }
                    rz = Math.atan2(obj.vy, obj.vx);
                }

                drawMesh(mesh, obj.x, obj.y, z, rx, ry, rz, scale, scale, scale, pCol, sCol, 0, 1);
                if (clipInsidePit) gl.disable(gl.STENCIL_TEST);
            },

            drawEffects(visibleObjects, particles, shockwaves, animTime) {
                gl.enable(gl.BLEND);
                gl.blendFunc(gl.SRC_ALPHA, gfxConfig.bloom ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
                gl.depthMask(false);

                // Road-projected headlight beams, streetlamp light pools & police strobes (clipped outside holes)
                gl.enable(gl.STENCIL_TEST);
                gl.stencilFunc(gl.NOTEQUAL, 1, 0xFF);
                const lampPoolCol = [1.0, 0.88, 0.48];
                for (let i = 0; i < visibleObjects.length; i++) {
                    const obj = visibleObjects[i];
                    if (obj.type === 'lamp') {
                        drawMesh(meshes.lightPool, obj.x, obj.y, (obj.zBase ?? 2.0) + 0.22, 0, 0, 0, obj.r * 2.4, obj.r * 2.4, 1, lampPoolCol, null, 1, gfxConfig.bloom ? 0.20 : 0.14);
                        continue;
                    }
                    if ((obj.type !== 'car' && obj.type !== 'bus') || !obj.moving) continue;
                    const s = obj.r;
                    drawMesh(meshes.headlightBeam, obj.x, obj.y, 0.45, 0, 0, obj.angle, s, s, 1, null, null, 1, gfxConfig.bloom ? 0.30 : 0.24);
                    if (obj.variant === 'police') {
                        const strobe = Math.floor(animTime * 11 + obj.id) % 2 === 0;
                        const glowCol = strobe ? [1.0, 0.18, 0.22] : [0.22, 0.55, 1.0];
                        drawMesh(meshes.unitBox, obj.x, obj.y, 0.35, 0, 0, obj.angle, s * 2.2, s * 2.2, 0.1, glowCol, null, 1, 0.16);
                    }
                }
                gl.disable(gl.STENCIL_TEST);

                // 3D Shockwaves
                for (let i = 0; i < shockwaves.length; i++) {
                    const sw = shockwaves[i];
                    const alpha = Math.max(0, sw.life / sw.maxLife) * 0.65;
                    const col = hexToRgb(sw.color);
                    drawMesh(meshes.shockwave, sw.x, sw.y, 2.4, 0, 0, 0, sw.radius, sw.radius, 1, col, null, 1, alpha);
                }

                // 3D Particles (smoke puffs, sparks, debris chunks)
                gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
                for (let i = 0; i < particles.length; i++) {
                    const p = particles[i];
                    const progress = 1 - p.life / p.maxLife;
                    const alpha = Math.max(0, p.life / p.maxLife) * (p.alpha || 0.72);
                    const sz = p.size + p.grow * progress;
                    const col = p.rgb || hexToRgb(p.color);
                    drawMesh(
                        meshes.unitBox,
                        p.x, p.y, p.z + 2.0,
                        progress * 3.0, progress * 2.2, progress * 4.0,
                        sz, sz, sz,
                        col, null, p.emissive ? 1 : 0, alpha
                    );
                }

                gl.depthMask(true);
                gl.disable(gl.BLEND);
            },
        };
    }

    window.HoleEngine3D = { create };
})();
